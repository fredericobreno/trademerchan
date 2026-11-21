import { Injectable } from '@nestjs/common';
import { AuditService } from '../../core/audit/audit.service.js';
import { requireContext } from '../../core/context/request-context.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { notFound } from '../../core/graphql/errors.js';
import {
  StorageService,
  type UploadKind,
} from '../../core/storage/storage.service.js';

export const PLATFORM_BRANDING = {
  appName: 'Plataforma',
  primaryColor: '#171717',
  secondaryColor: '#525252',
};

type BrandingInput = {
  appName: string;
  primaryColor: string;
  secondaryColor: string;
  logoKey?: string | null;
  faviconKey?: string | null;
  pwaIconKey?: string | null;
};

@Injectable()
export class BrandingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  async current() {
    const { tenantId, platform } = requireContext();
    if (platform || !tenantId) {
      return {
        ...PLATFORM_BRANDING,
        logoUrl: null,
        faviconUrl: null,
        pwaIconUrl: null,
        logoKey: null,
        faviconKey: null,
        pwaIconKey: null,
        suspended: false,
      };
    }
    const t = await this.prisma.base.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!t) throw notFound('Empresa não encontrada.');
    return this.toBranding(t);
  }

  private toBranding(t: {
    appName: string | null;
    tradeName: string;
    primaryColor: string;
    secondaryColor: string;
    logoKey: string | null;
    faviconKey: string | null;
    pwaIconKey: string | null;
    status: string;
  }) {
    return {
      appName: t.appName ?? t.tradeName,
      primaryColor: t.primaryColor,
      secondaryColor: t.secondaryColor,
      logoUrl: this.storage.url(t.logoKey),
      faviconUrl: this.storage.url(t.faviconKey),
      pwaIconUrl: this.storage.url(t.pwaIconKey),
      logoKey: t.logoKey,
      faviconKey: t.faviconKey,
      pwaIconKey: t.pwaIconKey,
      suspended: t.status === 'SUSPENDED',
    };
  }

  async update(input: BrandingInput) {
    const { tenantId } = requireContext();
    if (!tenantId) throw notFound();
    const keys: [keyof BrandingInput, UploadKind][] = [
      ['logoKey', 'TENANT_LOGO'],
      ['faviconKey', 'TENANT_FAVICON'],
      ['pwaIconKey', 'TENANT_PWA_ICON'],
    ];
    for (const [field, kind] of keys) {
      const key = input[field];
      if (key) this.storage.assertOwnKey(tenantId, kind, key);
    }
    const before = await this.prisma.base.tenant.findUniqueOrThrow({
      where: { id: tenantId },
    });
    const data = {
      appName: input.appName,
      primaryColor: input.primaryColor,
      secondaryColor: input.secondaryColor,
      logoKey: input.logoKey ?? null,
      faviconKey: input.faviconKey ?? null,
      pwaIconKey: input.pwaIconKey ?? null,
    };
    const updated = await this.prisma.db.tenant.update({
      where: { id: tenantId },
      data,
    });
    await this.audit.record({
      action: 'branding.update',
      entityType: 'Tenant',
      entityId: tenantId,
      summary: 'Alterou o white-label',
      before: {
        appName: before.appName,
        primaryColor: before.primaryColor,
        secondaryColor: before.secondaryColor,
        logoKey: before.logoKey,
        faviconKey: before.faviconKey,
        pwaIconKey: before.pwaIconKey,
      },
      after: data,
    });
    return this.toBranding(updated);
  }

  /** Web app manifest of the tenant (name, icons, colors). */
  async manifest() {
    const b = await this.current();
    const icon = b.pwaIconUrl ?? b.logoUrl;
    return {
      name: b.appName,
      short_name: b.appName.slice(0, 12),
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#ffffff',
      theme_color: b.primaryColor,
      lang: 'pt-BR',
      icons: icon
        ? [
            { src: icon, sizes: '192x192', purpose: 'any' },
            { src: icon, sizes: '512x512', purpose: 'any' },
          ]
        : [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
    };
  }
}
