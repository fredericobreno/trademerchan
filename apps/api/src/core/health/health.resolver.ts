import { Query, Resolver } from '@nestjs/graphql';

@Resolver()
export class HealthResolver {
  @Query()
  health() {
    return 'ok';
  }
}
