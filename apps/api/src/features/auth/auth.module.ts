import {
  type MiddlewareConsumer,
  Module,
  type OnModuleInit,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import cookieParser from 'cookie-parser';
import {
  AUTH_POLICY,
  type AuthPolicy,
  DEFAULT_POLICY,
} from '../../core/context/policy.js';
import { TransactionInterceptor } from '../../core/context/transaction.interceptor.js';
import type { GraphQLContext } from '../../core/graphql/graphql.module.js';
import { realtimeAuth } from '../../core/realtime/realtime.js';
import { AccessService } from './access.service.js';
import { AuthResolver } from './auth.resolver.js';
import { MeService } from './me.service.js';
import { PasswordService } from './password.service.js';
import { RealtimeAuthService } from './realtime-auth.service.js';
import { SessionService } from './session.service.js';

@Module({
  providers: [
    AccessService,
    SessionService,
    MeService,
    PasswordService,
    RealtimeAuthService,
    AuthResolver,
  ],
  exports: [AccessService, SessionService, PasswordService],
})
export class AuthModule implements OnModuleInit {
  constructor(
    private readonly interceptor: TransactionInterceptor,
    private readonly access: AccessService,
    private readonly reflector: Reflector,
    private readonly realtime: RealtimeAuthService,
  ) {}

  configure(consumer: MiddlewareConsumer) {
    consumer.apply(cookieParser()).forRoutes('*path');
  }

  /** Authenticates and authorizes every resolver inside its transaction. */
  onModuleInit() {
    realtimeAuth.authenticate = this.realtime.authenticate;
    this.interceptor.register(async (context) => {
      const policy =
        this.reflector.getAllAndOverride<AuthPolicy>(AUTH_POLICY, [
          context.getHandler(),
          context.getClass(),
        ]) ?? DEFAULT_POLICY;
      const { req } =
        GqlExecutionContext.create(context).getContext<GraphQLContext>();
      const header = req.headers.authorization;
      const bearer = header?.startsWith('Bearer ')
        ? header.slice(7)
        : undefined;
      await this.access.authenticate(bearer, policy);
    });
  }
}
