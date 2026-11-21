import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module.js';
import { OrderFlowService } from './order-flow.service.js';
import { OrderSupport } from './order-support.service.js';
import { OrdersResolver } from './orders.resolver.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [StockModule],
  providers: [OrderSupport, OrdersService, OrderFlowService, OrdersResolver],
  exports: [OrdersService, OrderFlowService],
})
export class OrdersModule {}
