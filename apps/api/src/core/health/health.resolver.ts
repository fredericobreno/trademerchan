import { Query, Resolver } from '@nestjs/graphql';
import { Public } from '../context/policy.js';

@Resolver()
export class HealthResolver {
  @Public()
  @Query()
  health() {
    return 'ok';
  }
}
