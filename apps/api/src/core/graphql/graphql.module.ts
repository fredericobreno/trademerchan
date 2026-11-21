import { join } from 'node:path';
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { GraphQLModule as NestGraphQLModule } from '@nestjs/graphql';
import type { Request, Response } from 'express';
import { schemaDir } from 'shared/server';
import { onConnect, type WsAuth } from '../realtime/realtime.js';
import { formatError } from './format-error.js';
import { GraphQLErrorFilter } from './graphql-error.filter.js';
import { DateTimeScalar, UUIDScalar } from './scalars.js';

export type GraphQLContext = { req: Request; res: Response; ws?: WsAuth };

type ContextInput = {
  req?: Request;
  res?: Response;
  extra?: { auth?: WsAuth };
};

@Module({
  imports: [
    NestGraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      typePaths: [join(schemaDir, '**/*.graphql')],
      resolvers: { UUID: UUIDScalar, DateTime: DateTimeScalar },
      // HTTP requests carry req/res; WebSocket operations, the socket auth.
      context: ({ req, res, extra }: ContextInput) =>
        req ? { req, res } : { ws: extra?.auth },
      subscriptions: { 'graphql-ws': { path: '/graphql', onConnect } },
      formatError,
      playground: false,
      graphiql: process.env.NODE_ENV !== 'production',
      includeStacktraceInErrorResponses: false,
    }),
  ],
  providers: [{ provide: APP_FILTER, useClass: GraphQLErrorFilter }],
})
export class GraphQLModule {}
