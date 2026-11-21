import { Logger } from '@nestjs/common';
import type { GraphQLFormattedError } from 'graphql';
import { currentContext } from '../context/request-context.js';
import { reportError } from '../observability/error-reporter.js';
import { ERROR_CODES } from './errors.js';

const logger = new Logger('GraphQL');

/** Codes produced by Apollo/graphql-js that are safe to show as they are. */
const PASSTHROUGH = new Set<string>([
  ...ERROR_CODES,
  'GRAPHQL_PARSE_FAILED',
  'GRAPHQL_VALIDATION_FAILED',
  'BAD_USER_INPUT',
  'BAD_REQUEST',
  'PERSISTED_QUERY_NOT_FOUND',
]);

export const formatError = (
  formatted: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError => {
  const code = String(formatted.extensions?.code ?? '');
  if (PASSTHROUGH.has(code)) {
    const { stacktrace: _stack, ...extensions } = formatted.extensions ?? {};
    return { ...formatted, extensions };
  }
  logger.error(
    formatted.message,
    error instanceof Error ? error.stack : undefined,
  );
  const ctx = currentContext();
  reportError(error, {
    tenant: ctx?.tenant?.subdomain ?? (ctx?.platform ? 'admin' : 'none'),
    operation: String(formatted.path?.[0] ?? 'unknown'),
  });
  return {
    message: 'Erro inesperado. Tente novamente.',
    path: formatted.path,
    extensions: { code: 'INTERNAL_SERVER_ERROR' },
  };
};
