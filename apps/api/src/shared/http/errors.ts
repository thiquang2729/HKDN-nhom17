import type { ErrorRequestHandler } from 'express';
import { logger } from '../logger.js';

export class HttpError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  const known = error instanceof HttpError;
  const malformed = error instanceof SyntaxError && 'status' in error && error.status === 400;
  const status = known ? error.status : malformed ? 400 : 500;
  if (status === 500) logger.error({ err: error, requestId: res.locals.requestId }, 'Request failed');
  res.status(status).type('application/problem+json').json({
    title: known ? error.message : malformed ? 'Invalid JSON body' : 'Internal server error',
    status,
    code: known ? error.code : malformed ? 'INVALID_JSON' : 'INTERNAL_ERROR',
    requestId: res.locals.requestId,
  });
};
