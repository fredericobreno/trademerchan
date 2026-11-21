import { Args, Query, Resolver } from '@nestjs/graphql';
import { CompanyAdmin } from '../../core/context/policy.js';
import { type AuditFilter, AuditLogService } from './audit-log.service.js';

@Resolver()
export class AuditLogResolver {
  constructor(private readonly service: AuditLogService) {}

  @CompanyAdmin()
  @Query()
  auditLog(
    @Args('filter') filter?: AuditFilter | null,
    @Args('first') first?: number | null,
    @Args('after') after?: string | null,
  ) {
    return this.service.list(filter ?? {}, first, after);
  }

  @CompanyAdmin()
  @Query()
  auditEntityTypes() {
    return this.service.entityTypes();
  }
}
