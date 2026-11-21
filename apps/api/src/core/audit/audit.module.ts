import { Global, Module } from '@nestjs/common';
import { CodesResolver } from '../crud/codes.resolver.js';
import { AuditService } from './audit.service.js';

@Global()
@Module({
  providers: [AuditService, CodesResolver],
  exports: [AuditService],
})
export class AuditModule {}
