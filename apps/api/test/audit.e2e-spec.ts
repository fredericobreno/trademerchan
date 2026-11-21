import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  createApp,
  errorCode,
  gqlClient,
  loginAs,
  SEED,
  seedDatabase,
} from './support/app.js';

/**
 * How each mutation leaves a trace. A new mutation fails this test until it
 * is classified, so nothing ships without deciding about its audit.
 */
const AUDIT: Record<string, 'audit_log' | 'ledger' | 'none'> = {
  // Session: no business change.
  login: 'none',
  refreshSession: 'none',
  logout: 'none',
  selectBranch: 'none',
  requestPasswordReset: 'none',
  setPassword: 'audit_log',
  changePassword: 'audit_log',
  createUploadUrl: 'none',
  // Device and reading state.
  markNotificationRead: 'none',
  markAllNotificationsRead: 'none',
  subscribePush: 'none',
  unsubscribePush: 'none',
  // Platform.
  createTenant: 'audit_log',
  updateTenant: 'audit_log',
  suspendTenant: 'audit_log',
  reactivateTenant: 'audit_log',
  deleteTenant: 'audit_log',
  createTenantAdmin: 'audit_log',
  updateTenantAdmin: 'audit_log',
  setTenantAdminActive: 'audit_log',
  openTenant: 'none',
  exchangeAccessCode: 'audit_log',
  updateBranding: 'audit_log',
  // Registries.
  createBranchGroup: 'audit_log',
  updateBranchGroup: 'audit_log',
  deleteBranchGroup: 'audit_log',
  createBranch: 'audit_log',
  updateBranch: 'audit_log',
  setBranchActive: 'audit_log',
  createUser: 'audit_log',
  updateUser: 'audit_log',
  removeUserFromBranch: 'audit_log',
  setUserActive: 'audit_log',
  createBrand: 'audit_log',
  updateBrand: 'audit_log',
  setBrandActive: 'audit_log',
  createProduct: 'audit_log',
  updateProduct: 'audit_log',
  setProductActive: 'audit_log',
  createClient: 'audit_log',
  updateClient: 'audit_log',
  setClientActive: 'audit_log',
  // Stock.
  createExitReason: 'audit_log',
  renameExitReason: 'audit_log',
  setExitReasonActive: 'audit_log',
  stockEntry: 'ledger',
  stockExit: 'ledger',
  setStockLocation: 'audit_log',
  setStockMinimum: 'audit_log',
  transferStock: 'audit_log',
  // Orders (stock moves also go to the ledger).
  createOrder: 'audit_log',
  updateOrder: 'audit_log',
  cancelOrder: 'audit_log',
  approveOrder: 'audit_log',
  rejectOrder: 'audit_log',
  advanceOrder: 'audit_log',
  returnOrder: 'audit_log',
  undoOrderStatus: 'audit_log',
};

describe('audit (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('classifies every mutation of the schema', async () => {
    const res = await gql<{
      __schema: { mutationType: { fields: { name: string }[] } };
    }>('{ __schema { mutationType { fields { name } } } }');
    const names = res.data.__schema.mutationType.fields
      .map((f) => f.name)
      .sort();
    expect(names.filter((n) => !(n in AUDIT))).toEqual([]);
  });

  it('lists who did what, newest first, with filters', async () => {
    const ana = await loginAs(gql, 'ana@aurora.com.br');
    await gql(
      'mutation { createBranchGroup(input: { code: 9, name: "Sertão" }) { id } }',
      {
        token: ana.token,
      },
    );
    await gql(
      'mutation ($c: String!, $n: String!) { changePassword(input: { currentPassword: $c, newPassword: $n }) }',
      { token: ana.token, variables: { c: 'Senha123', n: 'NovaSenha1' } },
    );
    const res = await gql<{
      auditLog: {
        nodes: { action: string; actorName: string; after: string | null }[];
      };
    }>('{ auditLog(first: 5) { nodes { action actorName after } } }', {
      token: ana.token,
    });
    expect(res.data.auditLog.nodes.slice(0, 2).map((n) => n.action)).toEqual([
      'user.passwordChange',
      'branchGroup.create',
    ]);
    expect(JSON.parse(res.data.auditLog.nodes[1]?.after ?? '{}')).toEqual({
      code: 9,
      name: 'Sertão',
    });
    const filtered = await gql<{
      auditLog: { nodes: { entityType: string }[] };
    }>(
      '{ auditLog(filter: { entityType: "BranchGroup", search: "Sertão" }) { nodes { entityType } } }',
      { token: ana.token },
    );
    expect(filtered.data.auditLog.nodes).toEqual([
      { entityType: 'BranchGroup' },
    ]);
  });

  it('is only for the ADMIN in the company context', async () => {
    const bruno = await loginAs(gql, 'bruno@aurora.com.br');
    expect(
      errorCode(
        await gql('{ auditLog { nodes { id } } }', { token: bruno.token }),
      ),
    ).toBe('FORBIDDEN');
    expect(SEED.tenants.aurora).toBeDefined();
  });
});
