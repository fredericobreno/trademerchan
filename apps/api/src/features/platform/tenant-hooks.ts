import { Injectable } from '@nestjs/common';

type TenantCreatedHook = (tenantId: string) => Promise<void>;

/**
 * Lets other features prepare a new tenant (e.g. default exit reasons). Hooks
 * run inside the creation transaction, acting in the new tenant.
 */
@Injectable()
export class TenantHooks {
  private readonly created: TenantCreatedHook[] = [];

  onCreated(hook: TenantCreatedHook) {
    this.created.push(hook);
  }

  async runCreated(tenantId: string) {
    for (const hook of this.created) await hook(tenantId);
  }
}
