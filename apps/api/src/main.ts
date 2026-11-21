import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { initErrorReporting } from './core/observability/error-reporter.js';

const bootstrap = async () => {
  initErrorReporting({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV ?? 'development',
    release: process.env.APP_RELEASE,
  });
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
};

await bootstrap();
