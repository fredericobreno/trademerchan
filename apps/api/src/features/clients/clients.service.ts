import { Injectable } from '@nestjs/common';
import { type Role, roleAtLeast } from 'shared';
import { AuditService } from '../../core/audit/audit.service.js';
import { isUniqueViolation, withUniqueCode } from '../../core/crud/codes.js';
import { activeFilter } from '../../core/crud/pagination.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import {
  conflict,
  forbidden,
  notFound,
  validationFailed,
} from '../../core/graphql/errors.js';
import { currentBranchId, currentUser } from '../auth/access.service.js';

export type ClientInput = {
  code: number;
  cnpj: string;
  legalName: string;
  tradeName: string | null;
  zipCode: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  district: string | null;
  city: string | null;
  state: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
};

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private assertManager() {
    const role = currentUser().role as Role | null;
    if (!role || !roleAtLeast(role, 'BRANCH_ADMIN')) {
      throw forbidden('Só o admin da filial cadastra clientes.');
    }
  }

  list(status?: 'ACTIVE' | 'INACTIVE' | 'ALL' | null, search?: string | null) {
    const branchId = currentBranchId();
    const term = search?.trim();
    const digits = term?.replace(/\D/g, '');
    return this.prisma.db.client.findMany({
      where: {
        branchId,
        active: activeFilter(status ?? 'ALL'),
        ...(term
          ? {
              OR: [
                { legalName: { contains: term, mode: 'insensitive' } },
                { tradeName: { contains: term, mode: 'insensitive' } },
                ...(digits ? [{ cnpj: { contains: digits } }] : []),
                ...(/^\d+$/.test(term) ? [{ code: Number(term) }] : []),
              ],
            }
          : {}),
      },
      orderBy: { code: 'asc' },
    });
  }

  async get(id: string) {
    const client = await this.prisma.db.client.findFirst({
      where: { id, branchId: currentBranchId() },
    });
    if (!client) throw notFound('Cliente não encontrado.');
    return client;
  }

  /** CNPJ is unique in the company: name the branch that already has it. */
  private async assertCnpjFree(cnpj: string, exceptId?: string) {
    const other = await this.prisma.db.client.findFirst({
      where: { cnpj, ...(exceptId ? { id: { not: exceptId } } : {}) },
      include: { branch: { select: { name: true } } },
    });
    if (other) {
      throw conflict(`Este CNPJ já é cliente da filial ${other.branch.name}.`, {
        field: 'cnpj',
      });
    }
  }

  async create(input: ClientInput) {
    this.assertManager();
    const branchId = currentBranchId();
    await this.assertCnpjFree(input.cnpj);
    const client = await withUniqueCode(async () => {
      try {
        return await this.prisma.db.client.create({
          data: { ...input, branchId },
        });
      } catch (error) {
        if (isUniqueViolation(error, 'cnpj')) {
          throw conflict('Este CNPJ já é cliente de outra filial.', {
            field: 'cnpj',
          });
        }
        throw error;
      }
    });
    await this.audit.record({
      action: 'client.create',
      entityType: 'Client',
      entityId: client.id,
      summary: `Criou o cliente ${client.code} — ${client.legalName}`,
      after: input,
    });
    return client;
  }

  async update(id: string, input: ClientInput) {
    this.assertManager();
    const before = await this.get(id);
    if (before.code !== input.code) {
      throw validationFailed([
        { path: 'code', message: 'O código não muda depois de criado.' },
      ]);
    }
    if (before.cnpj !== input.cnpj) await this.assertCnpjFree(input.cnpj, id);
    const { code: _code, ...data } = input;
    const client = await this.prisma.db.client.update({ where: { id }, data });
    await this.audit.record({
      action: 'client.update',
      entityType: 'Client',
      entityId: id,
      summary: `Alterou o cliente ${client.code} — ${client.legalName}`,
      before,
      after: data,
    });
    return client;
  }

  async setActive(id: string, active: boolean) {
    this.assertManager();
    const before = await this.get(id);
    const client = await this.prisma.db.client.update({
      where: { id },
      data: { active, deactivatedAt: active ? null : new Date() },
    });
    await this.audit.record({
      action: active ? 'client.reactivate' : 'client.deactivate',
      entityType: 'Client',
      entityId: id,
      summary: `${active ? 'Reativou' : 'Desativou'} o cliente ${before.code} — ${before.legalName}`,
    });
    return client;
  }
}
