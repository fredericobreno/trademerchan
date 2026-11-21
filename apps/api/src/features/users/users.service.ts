import { Injectable } from '@nestjs/common';
import type { BranchRole, Role } from 'shared';
import { AuditService } from '../../core/audit/audit.service.js';
import { withUniqueCode } from '../../core/crud/codes.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import {
  conflict,
  forbidden,
  notFound,
  validationFailed,
} from '../../core/graphql/errors.js';
import { currentUser } from '../auth/access.service.js';
import { PasswordService } from '../auth/password.service.js';
import { SessionService } from '../auth/session.service.js';
import { canAssign, canEditAccount, canManageIn } from './user-rules.js';

type MembershipInput = { branchId: string; role: BranchRole };
type UserInput = {
  code: number;
  name: string;
  email: string;
  cpf: string;
  memberships: MembershipInput[];
};

const INCLUDE = {
  memberships: {
    include: { branch: { select: { name: true, code: true } } },
    orderBy: { branch: { code: 'asc' as const } },
  },
};

type UserRow = {
  id: string;
  code: number;
  name: string;
  email: string;
  cpf: string;
  active: boolean;
  isAdmin: boolean;
  memberships: { branchId: string; role: string; branch: { name: string } }[];
};

/**
 * ADMIN (company context) and BRANCH_ADMIN (own branch) manage users below
 * their role. ADMINs themselves are managed by the SUPER_ADMIN.
 */
@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
  ) {}

  private scope() {
    const actor = currentUser();
    const role = actor.role as Role;
    return { actor, role, branchId: actor.branchId };
  }

  toGraph(user: UserRow) {
    const { role, branchId } = this.scope();
    const target = {
      isAdmin: user.isAdmin,
      memberships: user.memberships.map((m) => ({
        branchId: m.branchId,
        role: m.role as Role,
      })),
    };
    return {
      id: user.id,
      code: user.code,
      name: user.name,
      email: user.email,
      cpf: user.cpf,
      active: user.active,
      isAdmin: user.isAdmin,
      memberships: user.memberships.map((m) => ({
        branchId: m.branchId,
        branchName: m.branch.name,
        role: m.role,
      })),
      canEditAccount: canEditAccount(role, target),
      canManage: canManageIn(role, target, branchId),
    };
  }

  async list(search?: string | null) {
    const { branchId } = this.scope();
    const term = search?.trim();
    const users = await this.prisma.db.user.findMany({
      where: {
        ...(branchId ? { memberships: { some: { branchId } } } : {}),
        ...(term
          ? {
              OR: [
                { name: { contains: term, mode: 'insensitive' } },
                { email: { contains: term, mode: 'insensitive' } },
                ...(/^\d+$/.test(term) ? [{ code: Number(term) }] : []),
              ],
            }
          : {}),
      },
      include: INCLUDE,
      orderBy: { code: 'asc' },
    });
    return users.map((u) => this.toGraph(u));
  }

  private async load(id: string) {
    const user = await this.prisma.db.user.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!user) throw notFound('Usuário não encontrado.');
    return user;
  }

  private target(user: UserRow) {
    return {
      isAdmin: user.isAdmin,
      memberships: user.memberships.map((m) => ({
        branchId: m.branchId,
        role: m.role as Role,
      })),
    };
  }

  private assertAssignable(role: Role, memberships: MembershipInput[]) {
    for (const m of memberships) {
      if (!canAssign(role, m.role)) {
        throw forbidden('Você só atribui papéis abaixo do seu.');
      }
    }
  }

  private async assertBranches(memberships: MembershipInput[]) {
    if (memberships.length === 0) return;
    const ids = memberships.map((m) => m.branchId);
    const found = await this.prisma.db.branch.count({
      where: { id: { in: ids }, active: true },
    });
    if (found !== ids.length) {
      throw validationFailed([
        { path: 'memberships', message: 'Escolha filiais ativas.' },
      ]);
    }
  }

  /** In a branch, the only membership that matters is the one of this branch. */
  private branchMembership(branchId: string, input: UserInput) {
    const here = input.memberships.find((m) => m.branchId === branchId);
    if (!here || input.memberships.length !== 1) {
      throw validationFailed([
        { path: 'memberships', message: 'Escolha o papel nesta filial.' },
      ]);
    }
    return here;
  }

  async create(input: UserInput) {
    const { role, branchId } = this.scope();
    const memberships = branchId
      ? [this.branchMembership(branchId, input)]
      : input.memberships;
    if (memberships.length === 0) {
      throw validationFailed([
        {
          path: 'memberships',
          message: 'Inclua o usuário em pelo menos 1 filial.',
        },
      ]);
    }
    this.assertAssignable(role, memberships);
    await this.assertBranches(memberships);

    const existing = await this.prisma.db.user.findFirst({
      where: { email: input.email },
      include: INCLUDE,
    });
    if (existing) {
      // BRANCH_ADMIN: an existing e-mail links that user to the branch.
      if (!branchId) {
        throw conflict('Já existe um usuário com este e-mail na empresa.', {
          field: 'email',
        });
      }
      if (existing.isAdmin) throw forbidden('Este e-mail é de um ADMIN.');
      if (existing.memberships.some((m) => m.branchId === branchId)) {
        throw conflict('Este usuário já está nesta filial.', {
          field: 'email',
        });
      }
      const m = memberships[0] as MembershipInput;
      await this.prisma.db.membership.create({
        data: { userId: existing.id, branchId: m.branchId, role: m.role },
      });
      await this.audit.record({
        action: 'user.link',
        entityType: 'User',
        entityId: existing.id,
        summary: `Vinculou ${existing.name} à filial como ${m.role}`,
      });
      return this.toGraph(await this.load(existing.id));
    }

    const user = await withUniqueCode(() =>
      this.prisma.db.user.create({
        data: {
          code: input.code,
          name: input.name,
          email: input.email,
          cpf: input.cpf,
          memberships: {
            create: memberships.map((m) => ({
              branchId: m.branchId,
              role: m.role,
            })),
          },
        },
      }),
    );
    await this.passwords.issue(user.id, 'FIRST_ACCESS');
    await this.audit.record({
      action: 'user.create',
      entityType: 'User',
      entityId: user.id,
      summary: `Criou o usuário ${user.code} — ${user.name}`,
      after: { ...input, memberships },
    });
    return this.toGraph(await this.load(user.id));
  }

  async update(id: string, input: UserInput) {
    const { role, branchId } = this.scope();
    const before = await this.load(id);
    const target = this.target(before);
    if (!canManageIn(role, target, branchId)) throw forbidden();
    if (before.code !== input.code) {
      throw validationFailed([
        { path: 'code', message: 'O código não muda depois de criado.' },
      ]);
    }

    const accountChanged =
      before.name !== input.name ||
      before.email !== input.email ||
      before.cpf !== input.cpf;
    if (accountChanged) {
      if (!canEditAccount(role, target)) {
        throw forbidden(
          'Nome, e-mail e CPF só podem ser alterados se o usuário tiver papel abaixo do seu em todas as filiais.',
        );
      }
      const other = await this.prisma.db.user.findFirst({
        where: { email: input.email, id: { not: id } },
        select: { id: true },
      });
      if (other) {
        throw conflict('Já existe um usuário com este e-mail na empresa.', {
          field: 'email',
        });
      }
      await this.prisma.db.user.update({
        where: { id },
        data: { name: input.name, email: input.email, cpf: input.cpf },
      });
    }

    if (branchId) {
      const here = this.branchMembership(branchId, input);
      this.assertAssignable(role, [here]);
      await this.prisma.db.membership.update({
        where: { userId_branchId: { userId: id, branchId } },
        data: { role: here.role },
      });
    } else {
      this.assertAssignable(role, input.memberships);
      await this.assertBranches(input.memberships);
      const keep = input.memberships.map((m) => m.branchId);
      await this.prisma.db.membership.deleteMany({
        where: { userId: id, branchId: { notIn: keep } },
      });
      for (const m of input.memberships) {
        await this.prisma.db.membership.upsert({
          where: { userId_branchId: { userId: id, branchId: m.branchId } },
          create: { userId: id, branchId: m.branchId, role: m.role },
          update: { role: m.role },
        });
      }
    }
    const after = await this.load(id);
    await this.audit.record({
      action: 'user.update',
      entityType: 'User',
      entityId: id,
      summary: `Alterou o usuário ${after.code} — ${after.name}`,
      before: this.snapshot(before),
      after: this.snapshot(after),
    });
    return this.toGraph(after);
  }

  async removeFromBranch(userId: string, targetBranchId: string) {
    const { role, branchId } = this.scope();
    if (branchId && branchId !== targetBranchId) throw forbidden();
    const user = await this.load(userId);
    if (!canManageIn(role, this.target(user), targetBranchId))
      throw forbidden();
    const deleted = await this.prisma.db.membership.deleteMany({
      where: { userId, branchId: targetBranchId },
    });
    if (deleted.count === 0) throw notFound('O usuário não está nesta filial.');
    // Sessions parked on that branch end now.
    await this.prisma.db.refreshToken.updateMany({
      where: { userId, branchId: targetBranchId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.record({
      action: 'user.unlink',
      entityType: 'User',
      entityId: userId,
      branchId: targetBranchId,
      summary: `Removeu ${user.name} da filial`,
    });
    return this.toGraph(await this.load(userId));
  }

  async setActive(id: string, active: boolean) {
    const { role } = this.scope();
    const user = await this.load(id);
    if (!canEditAccount(role, this.target(user))) {
      throw forbidden(
        'Só dá para desativar quem tem papel abaixo do seu em todas as filiais.',
      );
    }
    const { branchId } = this.scope();
    if (branchId && !user.memberships.some((m) => m.branchId === branchId)) {
      throw forbidden();
    }
    await this.prisma.db.user.update({
      where: { id },
      data: { active, deactivatedAt: active ? null : new Date() },
    });
    if (!active) await this.sessions.revokeUserSessions([id]);
    await this.audit.record({
      action: active ? 'user.reactivate' : 'user.deactivate',
      entityType: 'User',
      entityId: id,
      summary: `${active ? 'Reativou' : 'Desativou'} o usuário ${user.code} — ${user.name}`,
    });
    return this.toGraph(await this.load(id));
  }

  private snapshot(user: UserRow) {
    return {
      name: user.name,
      email: user.email,
      cpf: user.cpf,
      memberships: user.memberships.map((m) => ({
        branch: m.branch.name,
        role: m.role,
      })),
    };
  }
}
