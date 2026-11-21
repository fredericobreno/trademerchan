import { Args, Query, Resolver } from '@nestjs/graphql';
import { Authenticated } from '../context/policy.js';
import { PrismaService } from '../database/prisma.service.js';
import { CODE_TABLES, type CodeEntity, nextCode } from './codes.js';

@Resolver()
export class CodesResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Authenticated()
  @Query()
  nextCode(@Args('entity') entity: CodeEntity) {
    return nextCode(this.prisma.db, CODE_TABLES[entity]);
  }
}
