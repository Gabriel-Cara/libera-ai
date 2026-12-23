export type AppErrorCode = 'EMAIL_TAKEN' | 'CPF_TAKEN' | 'INVALID_CREDENTIALS' | 'UNAUTHENTICATED';

export class AppError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = 'AppError';
  }
}
