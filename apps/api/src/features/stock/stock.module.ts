import { Module, type OnModuleInit } from '@nestjs/common';
import { PlatformModule } from '../platform/platform.module.js';
import { TenantHooks } from '../platform/tenant-hooks.js';
import { StockResolver } from './stock.resolver.js';
import { StockService } from './stock.service.js';
import { StockOperationsService } from './stock-operations.service.js';
import { StockQueriesService } from './stock-queries.service.js';

@Module({
  imports: [PlatformModule],
  providers: [
    StockService,
    StockQueriesService,
    StockOperationsService,
    StockResolver,
  ],
  exports: [StockService, StockQueriesService, StockOperationsService],
})
export class StockModule implements OnModuleInit {
  constructor(
    private readonly hooks: TenantHooks,
    private readonly ops: StockOperationsService,
  ) {}

  /** A new company starts with the default exit reasons. */
  onModuleInit() {
    this.hooks.onCreated(() => this.ops.createDefaultReasons());
  }
}
