import { Module } from '@nestjs/common';
import { BrandingResolver } from './branding.resolver.js';
import { BrandingService } from './branding.service.js';
import { ManifestController } from './manifest.controller.js';

@Module({
  controllers: [ManifestController],
  providers: [BrandingService, BrandingResolver],
  exports: [BrandingService],
})
export class BrandingModule {}
