import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const logger = new Logger('HTTP');

export const requestId = (req: Request, res: Response, next: NextFunction) => {
  const id = req.header('x-request-id') ?? randomUUID();
  res.setHeader('x-request-id', id);
  const startedAt = Date.now();
  res.on('finish', () => {
    logger.log(
      `${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - startedAt}ms [${id}]`,
    );
  });
  next();
};
