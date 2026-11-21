import { zCnpj, zName } from 'shared/schemas';
import { z } from 'zod';
import type { AppError } from './errors.js';
import { ZodPipe } from './zod.pipe.js';

const schema = z.object({ name: zName(), cnpj: zCnpj() });

describe('ZodPipe', () => {
  const pipe = new ZodPipe(schema);

  it('returns the parsed value with transforms applied', () => {
    expect(
      pipe.transform({ name: ' Aurora ', cnpj: '11.222.333/0001-81' }),
    ).toEqual({ name: 'Aurora', cnpj: '11222333000181' });
  });

  it('rejects with VALIDATION_FAILED and the field path', () => {
    try {
      pipe.transform({ name: 'Aurora', cnpj: '11.222.333/0001-80' });
      expect.unreachable();
    } catch (error) {
      const e = error as AppError;
      expect(e.extensions.code).toBe('VALIDATION_FAILED');
      expect(e.extensions.fields).toEqual([
        { path: 'cnpj', message: 'CNPJ inválido.' },
      ]);
    }
  });
});
