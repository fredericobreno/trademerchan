import { Injectable } from '@nestjs/common';
import { type Role, roleAtLeast } from 'shared';
import { AuditService } from '../../core/audit/audit.service.js';
import { requireContext } from '../../core/context/request-context.js';
import { withUniqueCode } from '../../core/crud/codes.js';
import { activeFilter } from '../../core/crud/pagination.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import {
  forbidden,
  notFound,
  validationFailed,
} from '../../core/graphql/errors.js';
import { StorageService } from '../../core/storage/storage.service.js';
import { currentUser } from '../auth/access.service.js';

type Status = 'ACTIVE' | 'INACTIVE' | 'ALL' | null | undefined;
type BrandInput = { code: number; name: string; imageKey: string | null };
type ProductInput = {
  code: number;
  name: string;
  brandId: string;
  description: string | null;
  dimensions: string | null;
  imageKey: string | null;
};
type Scoped = { branchId: string | null };

const codeFixed = () =>
  validationFailed([
    { path: 'code', message: 'O código não muda depois de criado.' },
  ]);

/**
 * Brands and products live at company level (branchId null, managed by the
 * ADMIN in the company context) or branch level (managed by BRANCH_ADMIN and
 * above in that branch).
 */
@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  private context() {
    const actor = currentUser();
    return { branchId: actor.branchId, role: actor.role as Role | null };
  }

  /** The scope where the actor can create and edit items. */
  private manageScope() {
    const { branchId, role } = this.context();
    if (branchId === null) {
      if (!role || !roleAtLeast(role, 'ADMIN')) throw forbidden();
      return null;
    }
    if (!role || !roleAtLeast(role, 'BRANCH_ADMIN')) throw forbidden();
    return branchId;
  }

  private editable(item: Scoped) {
    const { branchId, role } = this.context();
    if (!role) return false;
    if (branchId === null)
      return item.branchId === null && roleAtLeast(role, 'ADMIN');
    return item.branchId === branchId && roleAtLeast(role, 'BRANCH_ADMIN');
  }

  private visibleWhere() {
    const { branchId } = this.context();
    return branchId === null
      ? { branchId: null }
      : { OR: [{ branchId: null }, { branchId }] };
  }

  private brandGraph(b: {
    id: string;
    code: number;
    name: string;
    imageKey: string | null;
    branchId: string | null;
    branch?: { name: string } | null;
    active: boolean;
  }) {
    return {
      ...b,
      imageUrl: this.storage.url(b.imageKey),
      branchName: b.branch?.name ?? null,
      editable: this.editable(b),
    };
  }

  private productGraph(
    p: Parameters<CatalogService['brandGraph']>[0] & {
      description: string | null;
      dimensions: string | null;
      brandId: string;
      brand: Parameters<CatalogService['brandGraph']>[0];
    },
  ) {
    return {
      ...this.brandGraph(p),
      description: p.description,
      dimensions: p.dimensions,
      brandId: p.brandId,
      brand: this.brandGraph(p.brand),
    };
  }

  private assertImage(
    imageKey: string | null,
    kind: 'BRAND_IMAGE' | 'PRODUCT_IMAGE',
  ) {
    if (imageKey) this.storage.assertOwnKey(currentTenant(), kind, imageKey);
  }

  // ---------- brands ----------

  async brands(status: Status) {
    const rows = await this.prisma.db.brand.findMany({
      where: { ...this.visibleWhere(), active: activeFilter(status ?? 'ALL') },
      include: { branch: { select: { name: true } } },
      orderBy: { code: 'asc' },
    });
    return rows.map((b) => this.brandGraph(b));
  }

  private async brand(id: string) {
    const brand = await this.prisma.db.brand.findUnique({
      where: { id },
      include: { branch: { select: { name: true } } },
    });
    if (!brand) throw notFound('Marca não encontrada.');
    return brand;
  }

  async createBrand(input: BrandInput) {
    const branchId = this.manageScope();
    this.assertImage(input.imageKey, 'BRAND_IMAGE');
    const brand = await withUniqueCode(() =>
      this.prisma.db.brand.create({
        data: { ...input, branchId },
        include: { branch: { select: { name: true } } },
      }),
    );
    await this.audit.record({
      action: 'brand.create',
      entityType: 'Brand',
      entityId: brand.id,
      summary: `Criou a marca ${brand.code} — ${brand.name}`,
      after: input,
    });
    return this.brandGraph(brand);
  }

  async updateBrand(id: string, input: BrandInput) {
    const before = await this.brand(id);
    if (!this.editable(before)) throw forbidden();
    if (before.code !== input.code) throw codeFixed();
    this.assertImage(input.imageKey, 'BRAND_IMAGE');
    const brand = await this.prisma.db.brand.update({
      where: { id },
      data: { name: input.name, imageKey: input.imageKey },
      include: { branch: { select: { name: true } } },
    });
    await this.audit.record({
      action: 'brand.update',
      entityType: 'Brand',
      entityId: id,
      summary: `Alterou a marca ${brand.code} — ${brand.name}`,
      before: { name: before.name, imageKey: before.imageKey },
      after: { name: brand.name, imageKey: brand.imageKey },
    });
    return this.brandGraph(brand);
  }

  async setBrandActive(id: string, active: boolean) {
    const before = await this.brand(id);
    if (!this.editable(before)) throw forbidden();
    const brand = await this.prisma.db.brand.update({
      where: { id },
      data: { active, deactivatedAt: active ? null : new Date() },
      include: { branch: { select: { name: true } } },
    });
    // Products of the brand must sync to devices again (offline catalog).
    await this.prisma.db.product.updateMany({
      where: { brandId: id },
      data: { updatedAt: new Date() },
    });
    await this.audit.record({
      action: active ? 'brand.reactivate' : 'brand.deactivate',
      entityType: 'Brand',
      entityId: id,
      summary: `${active ? 'Reativou' : 'Desativou'} a marca ${brand.code} — ${brand.name}`,
    });
    return this.brandGraph(brand);
  }

  // ---------- products ----------

  async products(
    status: Status,
    search?: string | null,
    brandId?: string | null,
  ) {
    const term = search?.trim();
    const rows = await this.prisma.db.product.findMany({
      where: {
        AND: [
          this.visibleWhere(),
          { active: activeFilter(status ?? 'ALL') },
          brandId ? { brandId } : {},
          term
            ? {
                OR: [
                  { name: { contains: term, mode: 'insensitive' } },
                  ...(/^\d+$/.test(term) ? [{ code: Number(term) }] : []),
                ],
              }
            : {},
        ],
      },
      include: {
        branch: { select: { name: true } },
        brand: { include: { branch: { select: { name: true } } } },
      },
      orderBy: { code: 'asc' },
    });
    return rows.map((p) => this.productGraph(p));
  }

  private async product(id: string) {
    const product = await this.prisma.db.product.findUnique({
      where: { id },
      include: {
        branch: { select: { name: true } },
        brand: { include: { branch: { select: { name: true } } } },
      },
    });
    if (!product) throw notFound('Produto não encontrado.');
    return product;
  }

  /** Company products use company brands; branch products, company or own-branch brands. */
  private async assertBrand(brandId: string, productBranchId: string | null) {
    const brand = await this.prisma.db.brand.findUnique({
      where: { id: brandId },
    });
    const ok =
      brand?.active &&
      (brand.branchId === null || brand.branchId === productBranchId);
    if (!ok) {
      throw validationFailed([
        {
          path: 'brandId',
          message:
            productBranchId === null
              ? 'Produto da empresa só usa marca ativa da empresa.'
              : 'Use uma marca ativa da empresa ou desta filial.',
        },
      ]);
    }
  }

  async createProduct(input: ProductInput) {
    const branchId = this.manageScope();
    await this.assertBrand(input.brandId, branchId);
    this.assertImage(input.imageKey, 'PRODUCT_IMAGE');
    const created = await withUniqueCode(() =>
      this.prisma.db.product.create({ data: { ...input, branchId } }),
    );
    await this.audit.record({
      action: 'product.create',
      entityType: 'Product',
      entityId: created.id,
      summary: `Criou o produto ${created.code} — ${created.name}`,
      after: input,
    });
    return this.productGraph(await this.product(created.id));
  }

  async updateProduct(id: string, input: ProductInput) {
    const before = await this.product(id);
    if (!this.editable(before)) throw forbidden();
    if (before.code !== input.code) throw codeFixed();
    if (input.brandId !== before.brandId) {
      await this.assertBrand(input.brandId, before.branchId);
    }
    this.assertImage(input.imageKey, 'PRODUCT_IMAGE');
    const { code: _code, ...data } = input;
    await this.prisma.db.product.update({ where: { id }, data });
    await this.audit.record({
      action: 'product.update',
      entityType: 'Product',
      entityId: id,
      summary: `Alterou o produto ${before.code} — ${input.name}`,
      before: {
        name: before.name,
        brandId: before.brandId,
        description: before.description,
        dimensions: before.dimensions,
        imageKey: before.imageKey,
      },
      after: data,
    });
    return this.productGraph(await this.product(id));
  }

  async setProductActive(id: string, active: boolean) {
    const before = await this.product(id);
    if (!this.editable(before)) throw forbidden();
    await this.prisma.db.product.update({
      where: { id },
      data: { active, deactivatedAt: active ? null : new Date() },
    });
    await this.audit.record({
      action: active ? 'product.reactivate' : 'product.deactivate',
      entityType: 'Product',
      entityId: id,
      summary: `${active ? 'Reativou' : 'Desativou'} o produto ${before.code} — ${before.name}`,
    });
    return this.productGraph(await this.product(id));
  }
}

const currentTenant = () => {
  const { tenantId } = requireContext();
  if (!tenantId) throw forbidden();
  return tenantId;
};
