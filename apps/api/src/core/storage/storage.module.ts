import { Global, Module } from '@nestjs/common';
import { StorageResolver } from './storage.resolver.js';
import { StorageService } from './storage.service.js';

@Global()
@Module({
  providers: [StorageService, StorageResolver],
  exports: [StorageService],
})
export class StorageModule {}
