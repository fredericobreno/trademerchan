import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { clientSchema } from 'shared/schemas';
import type { z } from 'zod';
import { MinRole } from '../../core/context/policy.js';
import { ZodPipe } from '../../core/graphql/zod.pipe.js';
import { ClientsService } from './clients.service.js';

@Resolver('Client')
export class ClientsResolver {
  constructor(private readonly service: ClientsService) {}

  @MinRole('OPERATOR')
  @Query()
  clients(
    @Args('status') status?: 'ACTIVE' | 'INACTIVE' | 'ALL' | null,
    @Args('search') search?: string | null,
  ) {
    return this.service.list(status, search);
  }

  @MinRole('OPERATOR')
  @Query()
  client(@Args('id') id: string) {
    return this.service.get(id);
  }

  @MinRole('BRANCH_ADMIN')
  @Mutation()
  createClient(
    @Args('input', new ZodPipe(clientSchema)) input: z.output<
      typeof clientSchema
    >,
  ) {
    return this.service.create(input);
  }

  @MinRole('BRANCH_ADMIN')
  @Mutation()
  updateClient(
    @Args('id') id: string,
    @Args('input', new ZodPipe(clientSchema)) input: z.output<
      typeof clientSchema
    >,
  ) {
    return this.service.update(id, input);
  }

  @MinRole('BRANCH_ADMIN')
  @Mutation()
  setClientActive(@Args('id') id: string, @Args('active') active: boolean) {
    return this.service.setActive(id, active);
  }
}
