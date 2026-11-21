import { Module } from '@nestjs/common';
import { ConfigModule } from './core/config/config.module.js';
import { PrismaModule } from './core/database/prisma.module.js';
import { GraphQLModule } from './core/graphql/graphql.module.js';
import { HealthModule } from './core/health/health.module.js';

@Module({
  imports: [ConfigModule, PrismaModule, GraphQLModule, HealthModule],
})
export class AppModule {}
