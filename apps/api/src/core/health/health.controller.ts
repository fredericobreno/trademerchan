import {
  Controller,
  Get,
  Header,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

/**
 * Plain HTTP check for the proxy, the deploy script and uptime monitors.
 * No tenant, no auth: the tenancy middleware skips this route.
 */
@Controller()
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get('healthz')
  @Header('Cache-Control', 'no-store')
  async healthz() {
    try {
      await this.prisma.base.$queryRaw`SELECT 1`;
    } catch (error) {
      // Monitors alert on the 503; reporting each failed probe would flood
      // error tracking during an outage.
      this.logger.warn(`Database check failed: ${String(error)}`);
      throw new ServiceUnavailableException({ status: 'unavailable' });
    }
    return { status: 'ok' };
  }
}
