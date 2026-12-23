import { DomainError } from './errors';

export const MODALITIES = {
  PESSOAL: { monthlyRateBps: 200, minCents: 50_000, maxCents: 5_000_000, minMonths: 3, maxMonths: 48 },
  CONSIGNADO: { monthlyRateBps: 150, minCents: 50_000, maxCents: 10_000_000, minMonths: 6, maxMonths: 84 },
  VEICULO: { monthlyRateBps: 180, minCents: 500_000, maxCents: 15_000_000, minMonths: 12, maxMonths: 60 },
} as const;

export type Modality = keyof typeof MODALITIES;

export function assertModalityTerms(modality: Modality, amountCents: number, months: number): void {
  const { minCents, maxCents, minMonths, maxMonths } = MODALITIES[modality];
  if (amountCents < minCents || amountCents > maxCents || months < minMonths || months > maxMonths) {
    throw new DomainError('OUT_OF_MODALITY_LIMITS');
  }
}
