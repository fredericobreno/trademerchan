import {
  Args,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { branchGroupSchema, branchSchema } from 'shared/schemas';
import type { z } from 'zod';
import { CompanyAdmin } from '../../core/context/policy.js';
import { ZodPipe } from '../../core/graphql/zod.pipe.js';
import { BranchesService } from './branches.service.js';

@Resolver('BranchGroup')
export class BranchGroupsResolver {
  constructor(private readonly service: BranchesService) {}

  @CompanyAdmin()
  @Query()
  branchGroups() {
    return this.service.groups();
  }

  @ResolveField()
  branches(@Parent() group: { id: string }) {
    return this.service.branchesOfGroup(group.id);
  }

  @CompanyAdmin()
  @Mutation()
  createBranchGroup(
    @Args('input', new ZodPipe(branchGroupSchema))
    input: z.output<typeof branchGroupSchema>,
  ) {
    return this.service.createGroup(input);
  }

  @CompanyAdmin()
  @Mutation()
  updateBranchGroup(
    @Args('id') id: string,
    @Args('input', new ZodPipe(branchGroupSchema))
    input: z.output<typeof branchGroupSchema>,
  ) {
    return this.service.updateGroup(id, input);
  }

  @CompanyAdmin()
  @Mutation()
  deleteBranchGroup(@Args('id') id: string) {
    return this.service.deleteGroup(id);
  }
}

@Resolver('Branch')
export class BranchesResolver {
  constructor(private readonly service: BranchesService) {}

  @CompanyAdmin()
  @Query()
  branches(@Args('status') status?: 'ACTIVE' | 'INACTIVE' | 'ALL' | null) {
    return this.service.branches(status);
  }

  @CompanyAdmin()
  @Mutation()
  createBranch(
    @Args('input', new ZodPipe(branchSchema))
    input: z.output<typeof branchSchema>,
  ) {
    return this.service.createBranch(input);
  }

  @CompanyAdmin()
  @Mutation()
  updateBranch(
    @Args('id') id: string,
    @Args('input', new ZodPipe(branchSchema))
    input: z.output<typeof branchSchema>,
  ) {
    return this.service.updateBranch(id, input);
  }

  @CompanyAdmin()
  @Mutation()
  setBranchActive(@Args('id') id: string, @Args('active') active: boolean) {
    return this.service.setActive(id, active);
  }
}
