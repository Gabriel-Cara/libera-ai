export type DomainErrorCode =
  | 'INVALID_AMOUNT'
  | 'INCOME_LIMIT_EXCEEDED'
  | 'AMOUNT_ABOVE_REQUESTED'
  | 'MISSING_DOCUMENTS'
  | 'OUT_OF_MODALITY_LIMITS'
  | 'INVALID_TRANSITION'
  | 'FORBIDDEN_ROLE'
  | 'NOTE_REQUIRED';

export class DomainError extends Error {
  constructor(readonly code: DomainErrorCode) {
    super(code);
    this.name = 'DomainError';
  }
}
