export type AppErrorCode = 'EMAIL_TAKEN' | 'CPF_TAKEN' | 'INVALID_CREDENTIALS' | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'REQUEST_CLOSED'
  | 'UNSUPPORTED_FILE'
  | 'TOO_MANY_DOCUMENTS';

export class AppError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = 'AppError';
  }
}
