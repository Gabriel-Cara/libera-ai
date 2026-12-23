import { DomainError } from './errors';
import { calculateInstallment } from './price';

export type DocumentType = 'IDENTIDADE' | 'COMPROVANTE_RENDA';

const REQUIRED_DOCUMENTS: readonly DocumentType[] = ['IDENTIDADE', 'COMPROVANTE_RENDA'];
const MAX_INCOME_PERCENT = 30;
const PROPOSAL_VALIDITY_MS = 7 * 24 * 60 * 60 * 1000;

export interface ApprovalInput {
  requestedCents: number;
  amountCents: number;
  monthlyRateBps: number;
  months: number;
  incomeCents: number;
  documents: readonly DocumentType[];
}

// Comparação com inteiros para não depender de ponto flutuante.
export function exceedsIncomeLimit(installmentCents: number, incomeCents: number): boolean {
  return installmentCents * 100 > incomeCents * MAX_INCOME_PERCENT;
}

export function assertCanApprove(input: ApprovalInput): { installmentCents: number } {
  if (!REQUIRED_DOCUMENTS.every((type) => input.documents.includes(type))) {
    throw new DomainError('MISSING_DOCUMENTS');
  }
  if (input.amountCents > input.requestedCents) throw new DomainError('AMOUNT_ABOVE_REQUESTED');

  const installmentCents = calculateInstallment(input.amountCents, input.monthlyRateBps, input.months);
  if (exceedsIncomeLimit(installmentCents, input.incomeCents)) throw new DomainError('INCOME_LIMIT_EXCEEDED');

  return { installmentCents };
}

export function proposalExpiration(approvedAt: Date): Date {
  return new Date(approvedAt.getTime() + PROPOSAL_VALIDITY_MS);
}

export function isProposalExpired(approvedAt: Date, now: Date): boolean {
  return now.getTime() - approvedAt.getTime() > PROPOSAL_VALIDITY_MS;
}
