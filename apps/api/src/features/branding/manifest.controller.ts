import { Controller, Get, Header } from '@nestjs/common';
import { BrandingService } from './branding.service.js';

/** PWA manifest, served on the tenant subdomain (proxied by the web). */
@Controller()
export class ManifestController {
  constructor(private readonly branding: BrandingService) {}

  @Get('manifest.webmanifest')
  @Header('Content-Type', 'application/manifest+json')
  @Header('Cache-Control', 'no-cache')
  manifest() {
    return this.branding.manifest();
  }
}
