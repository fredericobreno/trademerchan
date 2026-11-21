import { Args, Query, Resolver } from '@nestjs/graphql';
import { MinRole } from '../../core/context/policy.js';
import { SyncService } from './sync.service.js';

@Resolver()
export class SyncResolver {
  constructor(private readonly sync: SyncService) {}

  @MinRole('OPERATOR')
  @Query()
  branchSnapshot(@Args('since') since?: Date | null) {
    return this.sync.snapshot(since);
  }
}
