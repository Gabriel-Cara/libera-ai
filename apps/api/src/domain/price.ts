import Decimal from 'decimal.js';
import { DomainError } from './errors';

// Valores em centavos e taxa mensal em pontos-base (200 = 2% a.m.).
export function calculateInstallment(principalCents: number, monthlyRateBps: number, months: number): number {
  const valid =
    Number.isSafeInteger(principalCents) && principalCents > 0 &&
    Number.isSafeInteger(monthlyRateBps) && monthlyRateBps >= 0 &&
    Number.isSafeInteger(months) && months > 0;
  if (!valid) throw new DomainError('INVALID_AMOUNT');

  const principal = new Decimal(principalCents);
  const rate = new Decimal(monthlyRateBps).div(10_000);

  // PMT = PV × i / (1 − (1 + i)^−n); sem juros a fórmula dividiria por zero.
  const installment = rate.isZero()
    ? principal.div(months)
    : principal.times(rate).div(new Decimal(1).minus(rate.plus(1).pow(-months)));

  return installment.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

export function simulate(principalCents: number, monthlyRateBps: number, months: number) {
  const installmentCents = calculateInstallment(principalCents, monthlyRateBps, months);
  return { installmentCents, totalCents: installmentCents * months };
}
