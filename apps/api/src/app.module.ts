import { Module } from '@nestjs/common';
import { AuditModule } from './core/audit/audit.module.js';
import { ConfigModule } from './core/config/config.module.js';
import { PrismaModule } from './core/database/prisma.module.js';
import { GraphQLModule } from './core/graphql/graphql.module.js';
import { HealthModule } from './core/health/health.module.js';
import { MailModule } from './core/mail/mail.module.js';
import { PushModule } from './core/push/push.module.js';
import { StorageModule } from './core/storage/storage.module.js';
import { AuditFeatureModule } from './features/audit/audit.module.js';
import { AuthModule } from './features/auth/auth.module.js';
import { BranchesModule } from './features/branches/branches.module.js';
import { BrandingModule } from './features/branding/branding.module.js';
import { CatalogModule } from './features/catalog/catalog.module.js';
import { ClientsModule } from './features/clients/clients.module.js';
import { ImportsModule } from './features/imports/imports.module.js';
import { NotificationsModule } from './features/notifications/notifications.module.js';
import { OrdersModule } from './features/orders/orders.module.js';
import { PlatformModule } from './features/platform/platform.module.js';
import { StockModule } from './features/stock/stock.module.js';
import { SyncModule } from './features/sync/sync.module.js';
import { UsersModule } from './features/users/users.module.js';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuditModule,
    GraphQLModule,
    HealthModule,
    StorageModule,
    MailModule,
    PushModule,
    AuthModule,
    PlatformModule,
    BrandingModule,
    BranchesModule,
    UsersModule,
    NotificationsModule,
    CatalogModule,
    ClientsModule,
    StockModule,
    OrdersModule,
    SyncModule,
    ImportsModule,
    AuditFeatureModule,
  ],
})
export class AppModule {}
