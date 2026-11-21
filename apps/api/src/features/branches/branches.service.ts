import { Injectable } from '@nestjs/common';
import { AuditService } from '../../core/audit/audit.service.js';
import { withUniqueCode } from '../../core/crud/codes.js';
import { activeFilter } from '../../core/crud/pagination.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { notFound, validationFailed } from '../../core/graphql/errors.js';

type GroupInput = { code: number; name: string };

type BranchInput = {
  code: number;
  name: string;
  cnpj: string | null;
  zipCode: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  district: string | null;
  city: string | null;
  state: string | null;
  groupId: string | null;
};

const codeChanged = () =>
  validationFailed([
    { path: 'code', message: 'O código não muda depois de criado.' },
  ]);

@Injectable()
export class BranchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ---------- groups ----------

  groups() {
    return this.prisma.db.branchGroup.findMany({
      where: { deletedAt: null },
      orderBy: { code: 'asc' },
    });
  }

  branchesOfGroup(groupId: string) {
    return this.prisma.db.branch.findMany({
      where: { groupId },
      orderBy: { code: 'asc' },
    });
  }

  private async group(id: string) {
    const group = await this.prisma.db.branchGroup.findFirst({
      where: { id, deletedAt: null },
    });
    if (!group) throw notFound('Grupo não encontrado.');
    return group;
  }

  async createGroup(input: GroupInput) {
    const group = await withUniqueCode(() =>
      this.prisma.db.branchGroup.create({ data: input }),
    );
    await this.audit.record({
      action: 'branchGroup.create',
      entityType: 'BranchGroup',
      entityId: group.id,
      summary: `Criou o grupo ${group.code} — ${group.name}`,
      after: input,
    });
    return group;
  }

  async updateGroup(id: string, input: GroupInput) {
    const before = await this.group(id);
    if (before.code !== input.code) throw codeChanged();
    const group = await this.prisma.db.branchGroup.update({
      where: { id },
      data: { name: input.name },
    });
    await this.audit.record({
      action: 'branchGroup.update',
      entityType: 'BranchGroup',
      entityId: id,
      summary: `Alterou o grupo ${group.code} — ${group.name}`,
      before: { name: before.name },
      after: { name: group.name },
    });
    return group;
  }

  async deleteGroup(id: string) {
    const group = await this.group(id);
    await this.prisma.db.branch.updateMany({
      where: { groupId: id },
      data: { groupId: null },
    });
    await this.prisma.db.branchGroup.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit.record({
      action: 'branchGroup.delete',
      entityType: 'BranchGroup',
      entityId: id,
      summary: `Excluiu o grupo ${group.code} — ${group.name}`,
    });
    return true;
  }

  // ---------- branches ----------

  branches(status?: 'ACTIVE' | 'INACTIVE' | 'ALL' | null) {
    return this.prisma.db.branch.findMany({
      where: { active: activeFilter(status ?? 'ALL') },
      orderBy: { code: 'asc' },
      include: { group: true },
    });
  }

  private async branch(id: string) {
    const branch = await this.prisma.db.branch.findUnique({ where: { id } });
    if (!branch) throw notFound('Filial não encontrada.');
    return branch;
  }

  private async assertGroup(groupId: string | null) {
    if (groupId) await this.group(groupId);
  }

  async createBranch(input: BranchInput) {
    await this.assertGroup(input.groupId);
    const branch = await withUniqueCode(() =>
      this.prisma.db.branch.create({ data: input, include: { group: true } }),
    );
    await this.audit.record({
      action: 'branch.create',
      entityType: 'Branch',
      entityId: branch.id,
      branchId: branch.id,
      summary: `Criou a filial ${branch.code} — ${branch.name}`,
      after: input,
    });
    return branch;
  }

  async updateBranch(id: string, input: BranchInput) {
    const before = await this.branch(id);
    if (before.code !== input.code) throw codeChanged();
    await this.assertGroup(input.groupId);
    const { code: _code, ...data } = input;
    const branch = await this.prisma.db.branch.update({
      where: { id },
      data,
      include: { group: true },
    });
    await this.audit.record({
      action: 'branch.update',
      entityType: 'Branch',
      entityId: id,
      branchId: id,
      summary: `Alterou a filial ${branch.code} — ${branch.name}`,
      before,
      after: data,
    });
    return branch;
  }

  async setActive(id: string, active: boolean) {
    await this.branch(id);
    const branch = await this.prisma.db.branch.update({
      where: { id },
      data: { active, deactivatedAt: active ? null : new Date() },
      include: { group: true },
    });
    if (!active) {
      // Sessions parked on this branch end; ADMINs log in again.
      await this.prisma.db.refreshToken.updateMany({
        where: { branchId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await this.audit.record({
      action: active ? 'branch.reactivate' : 'branch.deactivate',
      entityType: 'Branch',
      entityId: id,
      branchId: id,
      summary: `${active ? 'Reativou' : 'Desativou'} a filial ${branch.code} — ${branch.name}`,
    });
    return branch;
  }
}
