import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { userSchema } from 'shared/schemas';
import type { z } from 'zod';
import { Authenticated } from '../../core/context/policy.js';
import { forbidden } from '../../core/graphql/errors.js';
import { ZodPipe } from '../../core/graphql/zod.pipe.js';
import { currentUser } from '../auth/access.service.js';
import { UsersService } from './users.service.js';

/** ADMIN in the company context, or BRANCH_ADMIN and above in a branch. */
const assertManager = () => {
  const actor = currentUser();
  const role = actor.role;
  const ok = actor.branchId
    ? role === 'BRANCH_ADMIN' || role === 'ADMIN' || role === 'SUPER_ADMIN'
    : role === 'ADMIN' || role === 'SUPER_ADMIN';
  if (!ok) throw forbidden();
};

@Resolver('User')
export class UsersResolver {
  constructor(private readonly service: UsersService) {}

  @Authenticated()
  @Query()
  users(@Args('search') search?: string | null) {
    assertManager();
    return this.service.list(search);
  }

  @Authenticated()
  @Mutation()
  createUser(
    @Args('input', new ZodPipe(userSchema)) input: z.output<typeof userSchema>,
  ) {
    assertManager();
    return this.service.create(input);
  }

  @Authenticated()
  @Mutation()
  updateUser(
    @Args('id') id: string,
    @Args('input', new ZodPipe(userSchema)) input: z.output<typeof userSchema>,
  ) {
    assertManager();
    return this.service.update(id, input);
  }

  @Authenticated()
  @Mutation()
  removeUserFromBranch(
    @Args('userId') userId: string,
    @Args('branchId') branchId: string,
  ) {
    assertManager();
    return this.service.removeFromBranch(userId, branchId);
  }

  @Authenticated()
  @Mutation()
  setUserActive(@Args('id') id: string, @Args('active') active: boolean) {
    assertManager();
    return this.service.setActive(id, active);
  }
}
