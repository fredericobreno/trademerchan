import { GraphQLError } from 'graphql';
import { formatError } from './format-error.js';

const reported = vi.hoisted(() => [] as unknown[]);

vi.mock('../observability/error-reporter.js', () => ({
  reportError: (error: unknown) => reported.push(error),
}));

describe('formatError', () => {
  beforeEach(() => {
    reported.length = 0;
  });

  it('hides unexpected errors from clients and reports them', () => {
    const error = new Error('db exploded');
    const out = formatError(
      { message: 'db exploded', extensions: { code: 'X' } },
      error,
    );
    expect(out).toMatchObject({
      message: 'Erro inesperado. Tente novamente.',
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    });
    expect(reported).toEqual([error]);
  });

  it('passes expected errors through without reporting', () => {
    const out = formatError(
      {
        message: 'Sem permissão',
        extensions: { code: 'FORBIDDEN', stacktrace: ['x'] },
      },
      new GraphQLError('Sem permissão'),
    );
    expect(out).toEqual({
      message: 'Sem permissão',
      extensions: { code: 'FORBIDDEN' },
    });
    expect(reported).toEqual([]);
  });
});
