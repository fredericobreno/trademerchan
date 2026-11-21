import { GraphQLError, GraphQLScalarType, Kind } from 'graphql';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const parseUuid = (value: unknown) => {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new GraphQLError('UUID inválido.', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }
  return value.toLowerCase();
};

export const UUIDScalar = new GraphQLScalarType({
  name: 'UUID',
  serialize: (value) => String(value),
  parseValue: parseUuid,
  parseLiteral: (ast) =>
    parseUuid(ast.kind === Kind.STRING ? ast.value : undefined),
});

const parseDate = (value: unknown) => {
  const date = typeof value === 'string' ? new Date(value) : undefined;
  if (!date || Number.isNaN(date.getTime())) {
    throw new GraphQLError('Data inválida.', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }
  return date;
};

export const DateTimeScalar = new GraphQLScalarType({
  name: 'DateTime',
  serialize: (value) =>
    value instanceof Date ? value.toISOString() : String(value),
  parseValue: parseDate,
  parseLiteral: (ast) =>
    parseDate(ast.kind === Kind.STRING ? ast.value : undefined),
});
