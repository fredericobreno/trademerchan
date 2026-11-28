import {
  Global,
  type MiddlewareConsumer,
  Module,
  RequestMethod,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TransactionInterceptor } from '../context/transaction.interceptor.js';
import { requestId } from '../request-id.middleware.js';
import { TenancyMiddleware } from '../tenancy/tenancy.middleware.js';
import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [
    PrismaService,
    TransactionInterceptor,
    { provide: APP_INTERCEPTOR, useExisting: TransactionInterceptor },
  ],
  exports: [PrismaService, TransactionInterceptor],
})
export class PrismaModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(requestId).forRoutes('*path');
    // The health check answers on any host, known tenant or not.
    consumer
      .apply(TenancyMiddleware)
      .exclude({ path: 'healthz', method: RequestMethod.GET })
      .forRoutes('*path');
  }
}
