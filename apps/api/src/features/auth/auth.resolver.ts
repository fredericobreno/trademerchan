import { Args, Context, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  changePasswordSchema,
  LoginInputSchema,
  requestPasswordResetSchema,
  setPasswordSchema,
} from 'shared/schemas';
import {
  AnySession,
  Authenticated,
  Public,
} from '../../core/context/policy.js';
import type { GraphQLContext } from '../../core/graphql/graphql.module.js';
import { ZodPipe } from '../../core/graphql/zod.pipe.js';
import { MeService } from './me.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

@Resolver()
export class AuthResolver {
  constructor(
    private readonly sessions: SessionService,
    private readonly meService: MeService,
    private readonly passwords: PasswordService,
  ) {}

  @AnySession()
  @Query()
  me() {
    return this.meService.me();
  }

  @Public()
  @Mutation()
  login(
    @Args('input', new ZodPipe(LoginInputSchema()))
    input: { email: string; password: string },
    @Context() ctx: GraphQLContext,
  ) {
    return this.sessions.login(input.email, input.password, ctx.res);
  }

  @Public()
  @Mutation()
  refreshSession(@Context() ctx: GraphQLContext) {
    return this.sessions.refresh(ctx.req, ctx.res);
  }

  @Public()
  @Mutation()
  logout(@Context() ctx: GraphQLContext) {
    return this.sessions.logout(ctx.req, ctx.res);
  }

  @Authenticated()
  @Mutation()
  selectBranch(
    @Args('branchId') branchId: string | null,
    @Context() ctx: GraphQLContext,
  ) {
    return this.sessions.selectBranch(branchId ?? null, ctx.req, ctx.res);
  }

  @Public()
  @Query()
  passwordToken(@Args('token') token: string) {
    return this.passwords.status(token);
  }

  @Public()
  @Mutation()
  requestPasswordReset(
    @Args(new ZodPipe(requestPasswordResetSchema)) args: { email: string },
  ) {
    return this.passwords.requestReset(args.email);
  }

  @Public()
  @Mutation()
  setPassword(
    @Args('input', new ZodPipe(setPasswordSchema))
    input: { token: string; password: string },
  ) {
    return this.passwords.setPassword(input.token, input.password);
  }

  @Authenticated()
  @Mutation()
  changePassword(
    @Args('input', new ZodPipe(changePasswordSchema))
    input: { currentPassword: string; newPassword: string },
  ) {
    return this.passwords.change(input.currentPassword, input.newPassword);
  }
}
