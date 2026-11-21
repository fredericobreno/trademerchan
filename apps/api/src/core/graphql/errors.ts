import { GraphQLError } from 'graphql';

export const ERROR_CODES = [
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'VALIDATION_FAILED',
  'BUSINESS_RULE',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export type FieldError = { path: string; message: string };

export class AppError extends GraphQLError {
  constructor(
    code: ErrorCode,
    message: string,
    extra: Record<string, unknown> = {},
  ) {
    super(message, { extensions: { code, ...extra } });
  }
}

export const unauthenticated = (
  message = 'Sessão expirada. Entre novamente.',
) => new AppError('UNAUTHENTICATED', message);

export const forbidden = (message = 'Você não tem permissão para esta ação.') =>
  new AppError('FORBIDDEN', message);

export const notFound = (message = 'Registro não encontrado.') =>
  new AppError('NOT_FOUND', message);

export const conflict = (message: string, extra?: Record<string, unknown>) =>
  new AppError('CONFLICT', message, extra);

export const businessRule = (
  message: string,
  extra?: Record<string, unknown>,
) => new AppError('BUSINESS_RULE', message, extra);

export const validationFailed = (fields: FieldError[]) =>
  new AppError('VALIDATION_FAILED', fields[0]?.message ?? 'Dados inválidos.', {
    fields,
  });
