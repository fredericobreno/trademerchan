import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { StockModule } from '../stock/stock.module.js';
import { ImportsController } from './imports.controller.js';
import { ImportsService } from './imports.service.js';

@Module({
  imports: [AuthModule, StockModule],
  controllers: [ImportsController],
  providers: [ImportsService],
})
export class ImportsModule {}
