import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { requestId } from './core/request-id.middleware.js';

const bootstrap = async () => {
  const app = await NestFactory.create(AppModule);
  app.use(requestId);
  await app.listen(process.env.PORT ?? 3000);
};

await bootstrap();
