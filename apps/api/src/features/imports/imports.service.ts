import { Injectable } from '@nestjs/common';
import {
  type BranchRole,
  IMPORT_ROLES,
  IMPORT_SHEETS,
  isValidCep,
  isValidCnpj,
  isValidCpf,
  onlyDigits,
  type SheetDef,
  UFS,
} from 'shared';
import { AuditService } from '../../core/audit/audit.service.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { PasswordService } from '../auth/password.service.js';
import { StockService } from '../stock/stock.service.js';
import {
  type ImportIssue,
  type ParsedWorkbook,
  parseWorkbook,
  type SheetRow,
} from './parse.js';

export type SheetSummary = { sheet: string; created: number; updated: number };

export type ImportResult =
  | { ok: true; summary: SheetSummary[] }
  | { ok: false; errors: ImportIssue[] };

const sheetDef = (key: SheetDef['key']) =>
  IMPORT_SHEETS.find((s) => s.key === key) as SheetDef;

const header = (key: SheetDef['key'], column: string) =>
  sheetDef(key).columns.find((c) => c.key === column)?.header ?? column;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * All-or-nothing spreadsheet import. Every row is validated first; any error
 * means nothing is written. Then sheets are upserted by code, in order, in
 * one transaction. Nothing is ever deleted.
 */
@Injectable()
export class ImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
    private readonly passwords: PasswordService,
    private readonly audit: AuditService,
  ) {}

  async run(buffer: Buffer): Promise<ImportResult> {
    const { rows, issues } = await parseWorkbook(buffer);
    if (!rows || issues.length > 0) return { ok: false, errors: issues };
    const validation = await this.validate(rows);
    if (validation.length > 0) return { ok: false, errors: validation };
    const summary = await this.write(rows);
    await this.audit.record({
      action: 'import.run',
      entityType: 'Import',
      summary: `Importou a planilha: ${summary.map((s) => `${s.sheet} ${s.created} novos/${s.updated} alterados`).join(', ')}`,
      after: summary,
    });
    return { ok: true, summary };
  }

  // ---------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------

  private async validate(rows: ParsedWorkbook): Promise<ImportIssue[]> {
    const issues: ImportIssue[] = [];
    const db = this.prisma.db;
    const add = (
      key: SheetDef['key'],
      r: SheetRow,
      column: string,
      message: string,
    ) =>
      issues.push({
        sheet: sheetDef(key).name,
        row: r.row,
        column: header(key, column),
        message,
      });

    // Basic shape of each cell.
    for (const sheet of IMPORT_SHEETS) {
      for (const r of rows[sheet.key]) {
        for (const c of sheet.columns) {
          const v = r.values[c.key] ?? '';
          if (c.required && v === '')
            add(sheet.key, r, c.key, 'Campo obrigatório.');
        }
        const v = r.values;
        const intCols = [
          'code',
          'group',
          'branch',
          'brand',
          'product',
          'quantity',
          'minimum',
        ];
        for (const k of intCols) {
          if (k in v && v[k] !== '' && !/^\d+$/.test(v[k] as string)) {
            add(sheet.key, r, k, 'Use um número inteiro sem sinal.');
          }
        }
        if (v.code === '0')
          add(sheet.key, r, 'code', 'O código precisa ser maior que 0.');
        if (v.cnpj && !isValidCnpj(v.cnpj))
          add(sheet.key, r, 'cnpj', 'CNPJ inválido.');
        if (v.cpf && !isValidCpf(v.cpf))
          add(sheet.key, r, 'cpf', 'CPF inválido.');
        if (v.zipCode && !isValidCep(v.zipCode))
          add(sheet.key, r, 'zipCode', 'CEP inválido.');
        if (v.state && !(UFS as readonly string[]).includes(v.state))
          add(sheet.key, r, 'state', 'UF inválida.');
        if (v.email && !EMAIL.test(v.email))
          add(sheet.key, r, 'email', 'E-mail inválido.');
        if (v.role && !(IMPORT_ROLES as readonly string[]).includes(v.role)) {
          add(
            sheet.key,
            r,
            'role',
            'Papel inválido: use BRANCH_ADMIN, BACK_OFFICE ou OPERATOR.',
          );
        }
      }
    }
    // Duplicated keys inside a sheet.
    const dup = (
      key: SheetDef['key'],
      keyOf: (r: SheetRow) => string,
      column: string,
      message: string,
    ) => {
      const seen = new Map<string, number>();
      for (const r of rows[key]) {
        const k = keyOf(r);
        if (seen.has(k))
          add(key, r, column, `${message} (linha ${seen.get(k)}).`);
        else seen.set(k, r.row);
      }
    };
    for (const key of [
      'groups',
      'branches',
      'brands',
      'products',
      'clients',
    ] as const) {
      dup(
        key,
        (r) => r.values.code as string,
        'code',
        'Código repetido na aba',
      );
    }
    dup(
      'stock',
      (r) => `${r.values.branch}|${r.values.product}`,
      'product',
      'Produto repetido para a filial',
    );
    dup(
      'users',
      (r) => `${r.values.code}|${r.values.branch}`,
      'branch',
      'Filial repetida para o usuário',
    );
    dup(
      'clients',
      (r) => onlyDigits(r.values.cnpj as string),
      'cnpj',
      'CNPJ repetido na aba',
    );

    // What already exists, by code.
    const [groups, branches, brands, products, clients, users] =
      await Promise.all([
        db.branchGroup.findMany({
          select: { id: true, code: true, deletedAt: true },
        }),
        db.branch.findMany({ select: { id: true, code: true } }),
        db.brand.findMany({ select: { id: true, code: true, branchId: true } }),
        db.product.findMany({
          select: { id: true, code: true, branchId: true },
        }),
        db.client.findMany({
          select: { code: true, branchId: true, cnpj: true },
        }),
        db.user.findMany({
          select: { code: true, email: true, isAdmin: true },
        }),
      ]);
    const branchCode = new Map(branches.map((b) => [b.id, b.code]));
    const has = (sheet: SheetDef['key'], code: string) =>
      rows[sheet].some((r) => r.values.code === code);

    for (const r of rows.groups) {
      if (groups.find((g) => String(g.code) === r.values.code)?.deletedAt) {
        add(
          'groups',
          r,
          'code',
          'Código de um grupo excluído: códigos não são reaproveitados.',
        );
      }
    }
    const groupExists = (code: string) =>
      has('groups', code) ||
      groups.some((g) => String(g.code) === code && !g.deletedAt);
    const branchExists = (code: string) =>
      has('branches', code) || branches.some((b) => String(b.code) === code);
    for (const r of rows.branches) {
      if (r.values.group && !groupExists(r.values.group))
        add('branches', r, 'group', 'Grupo não encontrado.');
    }

    // Brand and product scope: null = company, else branch code.
    const brandScope = new Map<string, string | null>();
    for (const b of brands)
      brandScope.set(
        String(b.code),
        b.branchId ? String(branchCode.get(b.branchId)) : null,
      );
    for (const r of rows.brands) {
      const scope = r.values.branch || null;
      if (scope && !branchExists(scope))
        add('brands', r, 'branch', 'Filial não encontrada.');
      if (
        brandScope.has(r.values.code as string) &&
        brandScope.get(r.values.code as string) !== scope
      ) {
        add(
          'brands',
          r,
          'branch',
          'A marca já existe em outro nível (empresa ou filial).',
        );
      }
      brandScope.set(r.values.code as string, scope);
    }
    const productScope = new Map<string, string | null>();
    for (const p of products)
      productScope.set(
        String(p.code),
        p.branchId ? String(branchCode.get(p.branchId)) : null,
      );
    for (const r of rows.products) {
      const scope = r.values.branch || null;
      if (scope && !branchExists(scope))
        add('products', r, 'branch', 'Filial não encontrada.');
      if (
        productScope.has(r.values.code as string) &&
        productScope.get(r.values.code as string) !== scope
      ) {
        add(
          'products',
          r,
          'branch',
          'O produto já existe em outro nível (empresa ou filial).',
        );
      }
      if (!brandScope.has(r.values.brand as string)) {
        add('products', r, 'brand', 'Marca não encontrada.');
      } else {
        const brand = brandScope.get(r.values.brand as string);
        if (brand !== null && brand !== scope) {
          add(
            'products',
            r,
            'brand',
            scope === null
              ? 'Produto da empresa só aceita marca da empresa.'
              : 'A marca precisa ser da empresa ou da mesma filial do produto.',
          );
        }
      }
      productScope.set(r.values.code as string, scope);
    }

    // Stock: product of the company or of the same branch; not below reserved.
    const reserved = await db.stockBalance.findMany({
      where: { reserved: { gt: 0 } },
      select: { branchId: true, productId: true, reserved: true },
    });
    for (const r of rows.stock) {
      const { branch, product, quantity } = r.values as Record<string, string>;
      if (!branchExists(branch as string))
        add('stock', r, 'branch', 'Filial não encontrada.');
      if (!productScope.has(product as string)) {
        add('stock', r, 'product', 'Produto não encontrado.');
        continue;
      }
      const scope = productScope.get(product as string);
      if (scope !== null && scope !== branch) {
        add(
          'stock',
          r,
          'product',
          'O produto precisa ser da empresa ou da mesma filial.',
        );
      }
      const b = branches.find((x) => String(x.code) === branch);
      const p = products.find((x) => String(x.code) === product);
      const held =
        reserved.find((x) => x.branchId === b?.id && x.productId === p?.id)
          ?.reserved ?? 0;
      if (Number(quantity) < held) {
        add(
          'stock',
          r,
          'quantity',
          `A quantidade não pode ficar abaixo do reservado por pedidos (${held}).`,
        );
      }
    }

    // Clients: branch fixed; CNPJ in one branch of the company.
    for (const r of rows.clients) {
      const { code, branch, cnpj } = r.values as Record<string, string>;
      if (!branchExists(branch as string))
        add('clients', r, 'branch', 'Filial não encontrada.');
      const existing = clients.find((c) => String(c.code) === code);
      if (existing && String(branchCode.get(existing.branchId)) !== branch) {
        add('clients', r, 'branch', 'O cliente não muda de filial.');
      }
      const other = clients.find(
        (c) => c.cnpj === onlyDigits(cnpj as string) && String(c.code) !== code,
      );
      if (other)
        add(
          'clients',
          r,
          'cnpj',
          `CNPJ já cadastrado no cliente ${other.code}.`,
        );
    }

    // Users: one row per branch, same account data in every row.
    const byCode = new Map<string, SheetRow[]>();
    for (const r of rows.users) {
      byCode.set(r.values.code as string, [
        ...(byCode.get(r.values.code as string) ?? []),
        r,
      ]);
      if (!branchExists(r.values.branch as string))
        add('users', r, 'branch', 'Filial não encontrada.');
    }
    for (const [code, list] of byCode) {
      const first = list[0] as SheetRow;
      for (const r of list.slice(1)) {
        for (const k of ['name', 'email', 'cpf']) {
          if (
            normalizeAccount(k, r.values[k]) !==
            normalizeAccount(k, first.values[k])
          ) {
            add(
              'users',
              r,
              k,
              `Diferente da linha ${first.row} do mesmo usuário.`,
            );
          }
        }
      }
      const existing = users.find((u) => String(u.code) === code);
      if (existing?.isAdmin)
        add(
          'users',
          first,
          'code',
          'Este código é de um ADMIN, que não é importado.',
        );
      const email = (first.values.email as string).toLowerCase();
      const owner = users.find(
        (u) => u.email === email && String(u.code) !== code,
      );
      if (owner)
        add(
          'users',
          first,
          'email',
          `E-mail já usado pelo usuário ${owner.code}.`,
        );
    }
    return issues.sort(
      (a, b) => a.sheet.localeCompare(b.sheet) || a.row - b.row,
    );
  }

  // ---------------------------------------------------------------------
  // Writing
  // ---------------------------------------------------------------------

  private async write(rows: ParsedWorkbook): Promise<SheetSummary[]> {
    const db = this.prisma.db;
    const summary: SheetSummary[] = [];
    const count = (key: SheetDef['key']) => {
      const s = { sheet: sheetDef(key).name, created: 0, updated: 0 };
      summary.push(s);
      return s;
    };
    const text = (v: string | undefined) => (v ? v : null);
    const address = (v: Record<string, string>) => ({
      zipCode: v.zipCode ? onlyDigits(v.zipCode) : null,
      street: text(v.street),
      number: text(v.number),
      complement: text(v.complement),
      district: text(v.district),
      city: text(v.city),
      state: text(v.state),
    });

    const groupIds = new Map(
      (await db.branchGroup.findMany()).map((g) => [String(g.code), g.id]),
    );
    let s = count('groups');
    for (const r of rows.groups) {
      const code = Number(r.values.code);
      const id = groupIds.get(String(code));
      if (id) {
        await db.branchGroup.update({
          where: { id },
          data: { name: r.values.name as string },
        });
        s.updated++;
      } else {
        const g = await db.branchGroup.create({
          data: { code, name: r.values.name as string },
        });
        groupIds.set(String(code), g.id);
        s.created++;
      }
    }

    const branchIds = new Map(
      (await db.branch.findMany()).map((b) => [String(b.code), b.id]),
    );
    s = count('branches');
    for (const r of rows.branches) {
      const v = r.values;
      const data = {
        name: v.name as string,
        groupId: v.group ? (groupIds.get(v.group) ?? null) : null,
        cnpj: v.cnpj ? onlyDigits(v.cnpj) : null,
        ...address(v),
      };
      const id = branchIds.get(v.code as string);
      if (id) {
        await db.branch.update({ where: { id }, data });
        s.updated++;
      } else {
        const b = await db.branch.create({
          data: { code: Number(v.code), ...data },
        });
        branchIds.set(v.code as string, b.id);
        s.created++;
      }
    }
    const branchOf = (code: string | undefined): string | null =>
      code ? (branchIds.get(code) ?? null) : null;

    const brandIds = new Map(
      (await db.brand.findMany()).map((b) => [String(b.code), b.id]),
    );
    s = count('brands');
    for (const r of rows.brands) {
      const v = r.values;
      const id = brandIds.get(v.code as string);
      if (id) {
        await db.brand.update({
          where: { id },
          data: { name: v.name as string },
        });
        s.updated++;
      } else {
        const b = await db.brand.create({
          data: {
            code: Number(v.code),
            name: v.name as string,
            branchId: branchOf(v.branch),
          },
        });
        brandIds.set(v.code as string, b.id);
        s.created++;
      }
    }

    const productIds = new Map(
      (await db.product.findMany()).map((p) => [String(p.code), p.id]),
    );
    s = count('products');
    for (const r of rows.products) {
      const v = r.values;
      const data = {
        name: v.name as string,
        brandId: brandIds.get(v.brand as string) as string,
        description: text(v.description),
        dimensions: text(v.dimensions),
      };
      const id = productIds.get(v.code as string);
      if (id) {
        await db.product.update({ where: { id }, data });
        s.updated++;
      } else {
        const p = await db.product.create({
          data: { code: Number(v.code), branchId: branchOf(v.branch), ...data },
        });
        productIds.set(v.code as string, p.id);
        s.created++;
      }
    }

    s = count('stock');
    for (const r of rows.stock) {
      const v = r.values;
      const branchId = branchOf(v.branch) as string;
      const productId = productIds.get(v.product as string) as string;
      const existed = await db.stockBalance.findUnique({
        where: { branchId_productId: { branchId, productId } },
      });
      await this.stock.setOnHand(
        branchId,
        productId,
        Number(v.quantity),
        'Importação da planilha',
      );
      if (v.location)
        await this.stock.setLocation(branchId, productId, v.location);
      if (v.minimum !== '' && v.minimum !== undefined) {
        await this.stock.setMinimum(branchId, productId, Number(v.minimum));
      }
      if (existed) s.updated++;
      else s.created++;
    }

    const clientIds = new Map(
      (await db.client.findMany()).map((c) => [String(c.code), c.id]),
    );
    s = count('clients');
    for (const r of rows.clients) {
      const v = r.values;
      const data = {
        cnpj: onlyDigits(v.cnpj as string),
        legalName: v.legalName as string,
        tradeName: text(v.tradeName),
        ...address(v),
        contactName: text(v.contactName),
        phone: text(v.phone),
        email: v.email ? (v.email as string).toLowerCase() : null,
      };
      const id = clientIds.get(v.code as string);
      if (id) {
        await db.client.update({ where: { id }, data });
        s.updated++;
      } else {
        await db.client.create({
          data: {
            code: Number(v.code),
            branchId: branchOf(v.branch) as string,
            ...data,
          },
        });
        s.created++;
      }
    }

    const userIds = new Map(
      (await db.user.findMany()).map((u) => [String(u.code), u.id]),
    );
    s = count('users');
    const newUsers: string[] = [];
    const grouped = new Map<string, SheetRow[]>();
    for (const r of rows.users)
      grouped.set(r.values.code as string, [
        ...(grouped.get(r.values.code as string) ?? []),
        r,
      ]);
    for (const [code, list] of grouped) {
      const v = (list[0] as SheetRow).values;
      const account = {
        name: v.name as string,
        email: (v.email as string).toLowerCase(),
        cpf: onlyDigits(v.cpf as string),
      };
      let id = userIds.get(code);
      if (id) {
        await db.user.update({ where: { id }, data: account });
        s.updated++;
      } else {
        const u = await db.user.create({
          data: { code: Number(code), ...account },
        });
        id = u.id;
        newUsers.push(u.id);
        s.created++;
      }
      for (const r of list) {
        const branchId = branchOf(r.values.branch) as string;
        const role = r.values.role as BranchRole;
        await db.membership.upsert({
          where: { userId_branchId: { userId: id, branchId } },
          create: { userId: id, branchId, role },
          update: { role },
        });
      }
    }
    // E-mails go out after commit (MailService).
    for (const id of newUsers) await this.passwords.issue(id, 'FIRST_ACCESS');
    return summary;
  }
}

const normalizeAccount = (key: string, value: string | undefined) => {
  const v = (value ?? '').trim();
  if (key === 'email') return v.toLowerCase();
  if (key === 'cpf') return onlyDigits(v);
  return v;
};

export type { ImportIssue };
