import { Module } from '@nestjs/common';
import { BranchesResolver, BranchGroupsResolver } from './branches.resolver.js';
import { BranchesService } from './branches.service.js';

@Module({
  providers: [BranchesService, BranchGroupsResolver, BranchesResolver],
  exports: [BranchesService],
})
export class BranchesModule {}
