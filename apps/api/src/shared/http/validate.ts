import type { z } from 'zod';
import { HttpError } from './errors.js';

// Controllers validate input before passing a typed DTO to application services.
export function parseDto<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) throw new HttpError(422, 'VALIDATION_ERROR', 'Invalid request data');
  return result.data;
}
