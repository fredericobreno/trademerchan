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

describe('branches and groups (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let admin: string;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
    admin = (await loginAs(gql, 'ana@aurora.com.br')).token;
  });

  afterAll(async () => {
    await app.close();
  });

  const asAdmin = <T = Record<string, unknown>>(
    query: string,
    variables?: Record<string, unknown>,
  ) => gql<T>(query, { token: admin, variables });

  describe('groups', () => {
    it('suggests the next code and rejects a used code', async () => {
      const next = await asAdmin('{ nextCode(entity: BRANCH_GROUP) }');
      expect(next.data).toEqual({ nextCode: 3 });
      const dup = await asAdmin(
        'mutation { createBranchGroup(input: { code: 1, name: "Dup" }) { id } }',
      );
      expect(errorCode(dup)).toBe('CONFLICT');
      expect(dup.errors?.[0]?.message).toBe('Código já está em uso.');
    });

    it('deletes a group leaving its branches without group, and never reuses the code', async () => {
      const res = await asAdmin<{ createBranchGroup: { id: string } }>(
        'mutation { createBranchGroup(input: { code: 3, name: "Litoral" }) { id } }',
      );
      const id = res.data.createBranchGroup.id;
      await asAdmin(
        `mutation ($id: UUID!) { updateBranch(id: $id, input: { code: 2, name: "Norte", groupId: "${id}" }) { id } }`,
        { id: SEED.branches.norte },
      );
      expect(
        (
          await asAdmin(
            'mutation ($id: UUID!) { deleteBranchGroup(id: $id) }',
            { id },
          )
        ).data,
      ).toEqual({ deleteBranchGroup: true });
      const { rows } = await ownerQuery(
        'SELECT group_id FROM branches WHERE id = $1',
        [SEED.branches.norte],
      );
      expect(rows[0]?.group_id).toBeNull();
      const groups = await asAdmin<{ branchGroups: { code: number }[] }>(
        '{ branchGroups { code } }',
      );
      expect(groups.data.branchGroups.map((g) => g.code)).toEqual([1, 2]);
      const reuse = await asAdmin(
        'mutation { createBranchGroup(input: { code: 3, name: "De novo" }) { id } }',
      );
      expect(errorCode(reuse)).toBe('CONFLICT');
      expect(
        (await asAdmin('{ nextCode(entity: BRANCH_GROUP) }')).data,
      ).toEqual({
        nextCode: 4,
      });
    });

    it('is forbidden below ADMIN and in a branch context', async () => {
      const bruno = await loginAs(gql, 'bruno@aurora.com.br');
      expect(
        errorCode(await gql('{ branchGroups { id } }', { token: bruno.token })),
      ).toBe('FORBIDDEN');
      const inBranch = await sessionIn(
        gql,
        'ana@aurora.com.br',
        SEED.branches.centro,
      );
      expect(
        errorCode(
          await gql('{ branchGroups { id } }', { token: inBranch.token }),
        ),
      ).toBe('FORBIDDEN');
    });
  });

  describe('branches', () => {
    const CREATE = `mutation ($input: BranchInput!) {
      createBranch(input: $input) { id code name cnpj zipCode state group { name } active }
    }`;

    it('creates a branch with address, optional CNPJ and group', async () => {
      const res = await asAdmin(CREATE, {
        input: {
          code: 5,
          name: 'Crato',
          cnpj: '',
          zipCode: '63100-000',
          street: 'Rua Dr. João Pessoa',
          number: '10',
          city: 'Crato',
          state: 'CE',
          groupId: SEED.groups.interior,
        },
      });
      expect(res.errors).toBeUndefined();
      expect(res.data.createBranch).toMatchObject({
        code: 5,
        cnpj: null,
        zipCode: '63100000',
        state: 'CE',
        group: { name: 'Interior' },
        active: true,
      });
    });

    it('validates CNPJ, CEP and UF', async () => {
      const res = await asAdmin(CREATE, {
        input: {
          code: 6,
          name: 'X',
          cnpj: '11.222.333/0001-80',
          zipCode: '123',
          state: 'XX',
        },
      });
      expect(errorCode(res)).toBe('VALIDATION_FAILED');
      const fields = (
        (res.errors?.[0]?.extensions.fields ?? []) as { path: string }[]
      ).map((f) => f.path);
      expect(fields).toEqual(
        expect.arrayContaining(['cnpj', 'zipCode', 'state']),
      );
    });

    it('keeps the code fixed after creation', async () => {
      const res = await asAdmin(
        `mutation ($id: UUID!) { updateBranch(id: $id, input: { code: 99, name: "Centro" }) { id } }`,
        { id: SEED.branches.centro },
      );
      expect(errorCode(res)).toBe('VALIDATION_FAILED');
    });

    it('blocks the operators of a deactivated branch on their next request', async () => {
      const eva = await loginAs(gql, 'eva@aurora.com.br');
      const off = await asAdmin(
        'mutation ($id: UUID!) { setBranchActive(id: $id, active: false) { active } }',
        { id: SEED.branches.centro },
      );
      expect(off.data).toEqual({ setBranchActive: { active: false } });
      expect(errorCode(await gql('{ me { id } }', { token: eva.token }))).toBe(
        'UNAUTHENTICATED',
      );
      // The ADMIN still enters it.
      const ana = await sessionIn(
        gql,
        'ana@aurora.com.br',
        SEED.branches.centro,
      );
      expect(
        (await gql('{ me { branchId } }', { token: ana.token })).errors,
      ).toBeUndefined();
      await asAdmin(
        'mutation ($id: UUID!) { setBranchActive(id: $id, active: true) { active } }',
        {
          id: SEED.branches.centro,
        },
      );
    });

    it('lists by status and audits every change', async () => {
      const inactive = await asAdmin<{ branches: { name: string }[] }>(
        '{ branches(status: INACTIVE) { name } }',
      );
      expect(inactive.data.branches.map((b) => b.name)).toEqual(['Juazeiro']);
      const { rows } = await ownerQuery<{ action: string }>(
        "SELECT action FROM audit_log WHERE entity_type = 'Branch' ORDER BY created_at",
      );
      expect(rows.map((r) => r.action)).toEqual(
        expect.arrayContaining([
          'branch.create',
          'branch.deactivate',
          'branch.reactivate',
        ]),
      );
    });
  });
});
