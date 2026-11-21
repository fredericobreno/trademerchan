import type { PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { validationFailed } from './errors.js';

/** Validates a resolver argument with a Zod schema (generated or refined). */
export class ZodPipe<T extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw validationFailed(
        result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      );
    }
    return result.data;
  }
}
