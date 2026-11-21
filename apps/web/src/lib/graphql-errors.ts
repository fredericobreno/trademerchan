import { CombinedGraphQLErrors } from '@apollo/client';

export type FieldErrors = Record<string, string>;

const first = (error: unknown) =>
  CombinedGraphQLErrors.is(error) ? error.errors[0] : undefined;

export const errorCode = (error: unknown) =>
  String(first(error)?.extensions?.code ?? '');

export const errorMessage = (error: unknown) =>
  first(error)?.message ??
  (error instanceof Error ? error.message : 'Erro inesperado.');

/** Field messages of a VALIDATION_FAILED (or field CONFLICT) error. */
export const fieldErrors = (error: unknown): FieldErrors => {
  const ext = first(error)?.extensions;
  if (!ext) return {};
  if (ext.code === 'CONFLICT' && typeof ext.field === 'string') {
    return { [ext.field]: first(error)?.message ?? '' };
  }
  if (ext.code !== 'VALIDATION_FAILED' || !Array.isArray(ext.fields)) return {};
  return Object.fromEntries(
    (ext.fields as { path: string; message: string }[]).map((f) => [
      f.path,
      f.message,
    ]),
  );
};
