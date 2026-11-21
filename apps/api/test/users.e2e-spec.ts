import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  createApp,
  errorCode,
  gqlClient,
  loginAs,
  SEED,
  seedDatabase,
  sessionIn,
} from './support/app.js';
import { ownerQuery } from './support/db.js';

const { branches, users } = SEED;

const CREATE = `mutation ($input: UserInput!) {
  createUser(input: $input) { id code name memberships { branchName role } canEditAccount }
}`;
const UPDATE = `mutation ($id: UUID!, $input: UserInput!) {
  updateUser(id: $id, input: $input) { name memberships { branchName role } }
}`;
const ACTIVE = `mutation ($id: UUID!, $a: Boolean!) { setUserActive(id: $id, active: $a) { active } }`;
const REMOVE = `mutation ($u: UUID!, $b: UUID!) { removeUserFromBranch(userId: $u, branchId: $b) { memberships { branchName } } }`;

describe('user management (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let ana: string;
  let bruno: string;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
    ana = (await loginAs(gql, 'ana@aurora.com.br')).token;
    bruno = (await loginAs(gql, 'bruno@aurora.com.br')).token;
  });

  afterAll(async () => {
    await app.close();
  });

  const fabio = {
    code: 6,
    name: 'Fábio Nunes',
    email: 'fabio@aurora.com.br',
    cpf: '86288366757',
  };

  describe('ADMIN in the company context', () => {
    it('lists every user with their branches', async () => {
      const res = await gql<{ users: { name: string; canManage: boolean }[] }>(
        '{ users { name canManage } }',
        { token: ana },
      );
      expect(res.data.users).toHaveLength(8);
      expect(
        res.data.users.find((u) => u.name === 'Hugo Prado')?.canManage,
      ).toBe(false);
    });

    it('creates a user in several branches who gets the first access e-mail', async () => {
      const res = await gql(CREATE, {
        token: ana,
        variables: {
          input: {
            code: 9,
            name: 'Iara Lopes',
            email: 'iara@aurora.com.br',
            cpf: '529.982.247-25',
            memberships: [
              { branchId: branches.centro, role: 'BACK_OFFICE' },
              { branchId: branches.norte, role: 'BRANCH_ADMIN' },
            ],
          },
        },
      });
      expect(res.errors).toBeUndefined();
      expect(res.data.createUser).toMatchObject({
        code: 9,
        memberships: [
          { branchName: 'Centro', role: 'BACK_OFFICE' },
          { branchName: 'Norte', role: 'BRANCH_ADMIN' },
        ],
      });
      const { rows } = await ownerQuery(
        "SELECT purpose FROM password_tokens pt JOIN users u ON u.id = pt.user_id WHERE u.email = 'iara@aurora.com.br'",
      );
      expect(rows).toEqual([{ purpose: 'FIRST_ACCESS' }]);
    });

    it('never assigns ADMIN, requires a branch and rejects a duplicated e-mail', async () => {
      const base = {
        code: 10,
        name: 'X',
        email: 'x@aurora.com.br',
        cpf: '529.982.247-25',
      };
      expect(
        errorCode(
          await gql(CREATE, {
            token: ana,
            variables: {
              input: {
                ...base,
                memberships: [{ branchId: branches.centro, role: 'ADMIN' }],
              },
            },
          }),
        ),
      ).toBe('VALIDATION_FAILED');
      expect(
        errorCode(
          await gql(CREATE, {
            token: ana,
            variables: { input: { ...base, memberships: [] } },
          }),
        ),
      ).toBe('VALIDATION_FAILED');
      expect(
        errorCode(
          await gql(CREATE, {
            token: ana,
            variables: {
              input: {
                ...base,
                email: 'CARLA@aurora.com.br',
                memberships: [{ branchId: branches.centro, role: 'OPERATOR' }],
              },
            },
          }),
        ),
      ).toBe('CONFLICT');
    });

    it('cannot touch ADMINs', async () => {
      expect(
        errorCode(
          await gql(ACTIVE, {
            token: ana,
            variables: { id: users.hugo, a: false },
          }),
        ),
      ).toBe('FORBIDDEN');
    });
  });

  describe('BRANCH_ADMIN in the own branch', () => {
    it('creates BACK_OFFICE and OPERATOR only, in the own branch', async () => {
      const input = {
        code: 11,
        name: 'Lucas Melo',
        email: 'lucas@aurora.com.br',
        cpf: '111.444.777-35',
        memberships: [{ branchId: branches.centro, role: 'OPERATOR' }],
      };
      const ok = await gql(CREATE, { token: bruno, variables: { input } });
      expect(ok.errors).toBeUndefined();
      const asBranchAdmin = await gql(CREATE, {
        token: bruno,
        variables: {
          input: {
            ...input,
            code: 12,
            email: 'm@aurora.com.br',
            memberships: [{ branchId: branches.centro, role: 'BRANCH_ADMIN' }],
          },
        },
      });
      expect(errorCode(asBranchAdmin)).toBe('FORBIDDEN');
      const elsewhere = await gql(CREATE, {
        token: bruno,
        variables: {
          input: {
            ...input,
            code: 12,
            email: 'n@aurora.com.br',
            memberships: [{ branchId: branches.norte, role: 'OPERATOR' }],
          },
        },
      });
      expect(errorCode(elsewhere)).toBe('VALIDATION_FAILED');
    });

    it('links an existing e-mail to the branch', async () => {
      const res = await gql(CREATE, {
        token: bruno,
        variables: {
          input: {
            code: 13,
            name: 'Ignored',
            email: 'iara@aurora.com.br',
            cpf: '529.982.247-25',
            memberships: [{ branchId: branches.centro, role: 'OPERATOR' }],
          },
        },
      });
      expect(errorCode(res)).toBe('CONFLICT');
      expect(res.errors?.[0]?.message).toBe(
        'Este usuário já está nesta filial.',
      );

      const diegoOnlyNorte = await ownerQuery(
        'DELETE FROM memberships WHERE user_id = $1 AND branch_id = $2',
        [users.diego, branches.centro],
      );
      expect(diegoOnlyNorte.rowCount).toBe(1);
      const linked = await gql<{
        createUser: { name: string; memberships: unknown[] };
      }>(CREATE, {
        token: bruno,
        variables: {
          input: {
            code: 14,
            name: 'Ignored',
            email: 'diego@aurora.com.br',
            cpf: '529.982.247-25',
            memberships: [{ branchId: branches.centro, role: 'OPERATOR' }],
          },
        },
      });
      expect(linked.errors).toBeUndefined();
      expect(linked.data.createUser.name).toBe('Diego Souza');
      expect(linked.data.createUser.memberships).toHaveLength(2);
    });

    it("cannot edit Fábio's account (BRANCH_ADMIN in Norte) but changes his role in Centro", async () => {
      const rename = await gql(UPDATE, {
        token: bruno,
        variables: {
          id: users.fabio,
          input: {
            ...fabio,
            name: 'Fábio N.',
            memberships: [{ branchId: branches.centro, role: 'OPERATOR' }],
          },
        },
      });
      expect(errorCode(rename)).toBe('FORBIDDEN');
      const role = await gql(UPDATE, {
        token: bruno,
        variables: {
          id: users.fabio,
          input: {
            ...fabio,
            memberships: [{ branchId: branches.centro, role: 'BACK_OFFICE' }],
          },
        },
      });
      expect(role.errors).toBeUndefined();
      expect(role.data).toMatchObject({
        updateUser: {
          memberships: [
            { branchName: 'Centro', role: 'BACK_OFFICE' },
            { branchName: 'Norte', role: 'BRANCH_ADMIN' },
          ],
        },
      });
      expect(
        errorCode(
          await gql(ACTIVE, {
            token: bruno,
            variables: { id: users.fabio, a: false },
          }),
        ),
      ).toBe('FORBIDDEN');
    });

    it('applies the role change on the next request of the user', async () => {
      const fabioSession = await sessionIn(
        gql,
        'fabio@aurora.com.br',
        branches.centro,
      );
      expect(
        (await gql('{ me { role } }', { token: fabioSession.token })).data,
      ).toEqual({
        me: { role: 'BACK_OFFICE' },
      });
      await gql(UPDATE, {
        token: bruno,
        variables: {
          id: users.fabio,
          input: {
            ...fabio,
            memberships: [{ branchId: branches.centro, role: 'OPERATOR' }],
          },
        },
      });
      expect(
        (await gql('{ me { role } }', { token: fabioSession.token })).data,
      ).toEqual({
        me: { role: 'OPERATOR' },
      });
    });

    it('deactivates and removes users below its role, in its branch only', async () => {
      expect(
        (
          await gql(ACTIVE, {
            token: bruno,
            variables: { id: users.eva, a: false },
          })
        ).data,
      ).toEqual({ setUserActive: { active: false } });
      await gql(ACTIVE, {
        token: bruno,
        variables: { id: users.eva, a: true },
      });
      expect(
        errorCode(
          await gql(REMOVE, {
            token: bruno,
            variables: { u: users.diego, b: branches.norte },
          }),
        ),
      ).toBe('FORBIDDEN');
      const removed = await gql(REMOVE, {
        token: bruno,
        variables: { u: users.eva, b: branches.centro },
      });
      expect(removed.data).toEqual({
        removeUserFromBranch: { memberships: [] },
      });
      const login = await gql(
        'mutation { login(input: { email: "eva@aurora.com.br", password: "Senha123" }) { accessToken } }',
      );
      expect(login.errors?.[0]?.message).toBe(
        'Você não tem acesso a nenhuma filial ativa.',
      );
    });

    it('is not available to BACK_OFFICE and OPERATOR', async () => {
      const carla = await loginAs(gql, 'carla@aurora.com.br');
      expect(
        errorCode(await gql('{ users { id } }', { token: carla.token })),
      ).toBe('FORBIDDEN');
    });
  });
});
