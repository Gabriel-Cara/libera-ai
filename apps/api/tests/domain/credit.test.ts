import { exceedsIncomeLimit, isProposalExpired, assertCanApprove } from '../../src/domain/credit';
import { assertModalityTerms } from '../../src/domain/modality';

describe('limite de 30% da renda', () => {
  it('permite parcela de exatamente 30%', () => {
    expect(exceedsIncomeLimit(30_000, 100_000)).toBe(false);
  });

  it('sinaliza um centavo acima de 30%', () => {
    expect(exceedsIncomeLimit(30_001, 100_000)).toBe(true);
  });
});

describe('aprovação', () => {
  const valid = {
    requestedCents: 1_000_000,
    amountCents: 1_000_000,
    monthlyRateBps: 200,
    months: 12,
    incomeCents: 500_000,
    documents: ['IDENTIDADE', 'COMPROVANTE_RENDA'] as const,
  };

  it('devolve a parcela da proposta válida', () => {
    expect(assertCanApprove(valid)).toEqual({ installmentCents: 94_560 });
  });

  it('não aprova parcela acima de 30% da renda', () => {
    expect(() => assertCanApprove({ ...valid, incomeCents: 300_000 })).toThrow('INCOME_LIMIT_EXCEEDED');
  });

  it('não aprova valor maior que o solicitado', () => {
    expect(() => assertCanApprove({ ...valid, amountCents: 1_000_001 })).toThrow('AMOUNT_ABOVE_REQUESTED');
  });

  it.each([[['IDENTIDADE']], [['COMPROVANTE_RENDA']], [[]]] as const)(
    'não aprova só com os documentos %p',
    (documents) => {
      expect(() => assertCanApprove({ ...valid, documents })).toThrow('MISSING_DOCUMENTS');
    },
  );
});

describe('validade da proposta', () => {
  const approvedAt = new Date('2027-01-01T12:00:00Z');

  it('vale até completar 7 dias', () => {
    expect(isProposalExpired(approvedAt, new Date('2027-01-08T12:00:00Z'))).toBe(false);
  });

  it('expira depois de 7 dias', () => {
    expect(isProposalExpired(approvedAt, new Date('2027-01-08T12:00:00.001Z'))).toBe(true);
  });
});

describe('limites por modalidade', () => {
  it.each([
    ['PESSOAL', 50_000, 3],
    ['PESSOAL', 5_000_000, 48],
    ['CONSIGNADO', 10_000_000, 84],
    ['VEICULO', 500_000, 12],
  ] as const)('aceita %s de %p centavos em %px', (modality, amount, months) => {
    expect(() => assertModalityTerms(modality, amount, months)).not.toThrow();
  });

  it.each([
    ['PESSOAL', 49_999, 12],
    ['PESSOAL', 5_000_001, 12],
    ['CONSIGNADO', 100_000, 5],
    ['VEICULO', 1_000_000, 61],
  ] as const)('recusa %s de %p centavos em %px', (modality, amount, months) => {
    expect(() => assertModalityTerms(modality, amount, months)).toThrow('OUT_OF_MODALITY_LIMITS');
  });
});
