import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError, AppErrorCode } from '../application/errors';
import { DomainError, DomainErrorCode } from '../domain/errors';

const STATUS: Record<AppErrorCode, number> = {
  EMAIL_TAKEN: 409,
  CPF_TAKEN: 409,
  INVALID_CREDENTIALS: 401,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  REQUEST_CLOSED: 409,
  UNSUPPORTED_FILE: 415,
  TOO_MANY_DOCUMENTS: 422,
  INVALID_ASSIGNEE: 422,
};

const DOMAIN_STATUS: Record<DomainErrorCode, number> = {
  INVALID_AMOUNT: 400,
  FORBIDDEN_ROLE: 403,
  INVALID_TRANSITION: 409,
  INCOME_LIMIT_EXCEEDED: 422,
  AMOUNT_ABOVE_REQUESTED: 422,
  MISSING_DOCUMENTS: 422,
  OUT_OF_MODALITY_LIMITS: 422,
  NOTE_REQUIRED: 422,
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    // Só os nomes dos campos: os valores podem conter CPF ou senha.
    const fields = [...new Set(error.issues.map((issue) => issue.path.join('.')))];
    response.status(400).json({ error: 'INVALID_INPUT', fields });
  } else if (error instanceof AppError) {
    response.status(STATUS[error.code]).json({ error: error.code });
  } else if (error instanceof DomainError) {
    response.status(DOMAIN_STATUS[error.code]).json({ error: error.code });
  } else if (error?.type === 'entity.too.large') {
    response.status(413).json({ error: 'FILE_TOO_LARGE' });
  } else if (error?.type === 'entity.parse.failed') {
    response.status(400).json({ error: 'INVALID_INPUT' });
  } else {
    console.error(error instanceof Error ? error.stack : 'Erro desconhecido');
    response.status(500).json({ error: 'INTERNAL_ERROR' });
  }
};
