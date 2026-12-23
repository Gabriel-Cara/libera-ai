import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError, AppErrorCode } from '../application/errors';

const STATUS: Record<AppErrorCode, number> = {
  EMAIL_TAKEN: 409,
  CPF_TAKEN: 409,
  INVALID_CREDENTIALS: 401,
  UNAUTHENTICATED: 401,
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    // Só os nomes dos campos: os valores podem conter CPF ou senha.
    const fields = [...new Set(error.issues.map((issue) => issue.path.join('.')))];
    response.status(400).json({ error: 'INVALID_INPUT', fields });
  } else if (error instanceof AppError) {
    response.status(STATUS[error.code]).json({ error: error.code });
  } else if (error?.type === 'entity.parse.failed' || error?.type === 'entity.too.large') {
    response.status(error.status).json({ error: 'INVALID_INPUT' });
  } else {
    console.error(error instanceof Error ? error.stack : 'Erro desconhecido');
    response.status(500).json({ error: 'INTERNAL_ERROR' });
  }
};
