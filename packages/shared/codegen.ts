import type { CodegenConfig } from '@graphql-codegen/cli';

const schema = 'src/**/*.graphql';

const config: CodegenConfig = {
  schema,
  emitLegacyCommonJSImports: false,
  ignoreNoDocuments: true,
  generates: {
    'src/generated/types.ts': {
      plugins: ['typescript'],
      config: {
        enumsAsTypes: true,
        useTypeImports: true,
        scalars: {
          UUID: 'string',
          DateTime: { input: 'Date', output: 'Date | string' },
        },
      },
    },
    'src/generated/zod.ts': {
      plugins: ['graphql-codegen-typescript-validation-schema'],
      config: {
        schema: 'zodv4',
        importFrom: './types.js',
        useTypeImports: true,
        enumsAsTypes: true,
        scalarSchemas: {
          UUID: 'z.uuid()',
          DateTime: 'z.coerce.date()',
        },
      },
    },
    'src/generated/web.ts': {
      documents: ['../../apps/web/src/features/**/graphql/*.graphql'],
      plugins: ['typescript', 'typescript-operations', 'typed-document-node'],
      config: {
        enumsAsTypes: true,
        useTypeImports: true,
        avoidOptionals: { field: true, inputValue: false },
        scalars: { UUID: 'string', DateTime: 'string' },
      },
    },
  },
};

export default config;
