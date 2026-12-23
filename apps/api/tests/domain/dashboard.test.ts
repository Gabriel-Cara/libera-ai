import { DashboardItem, summarize } from '../../src/domain/dashboard';

const day = (n: number) => new Date(Date.UTC(2027, 0, n));
const item = (extra: Partial<DashboardItem>): DashboardItem => ({
  modality: 'PESSOAL',
  requestedCents: 100_000,
  approvedCents: null,
  createdAt: day(1),
  decidedAt: null,
  ...extra,
});

describe('indicadores', () => {
  it('soma volumes e calcula a taxa sobre as decididas', () => {
    const result = summarize([
      item({ approvedCents: 80_000, decidedAt: day(3) }),
      item({ decidedAt: day(5) }),
      item({ modality: 'VEICULO', requestedCents: 500_000 }),
    ]);

    expect(result.total).toEqual({
      requests: 3,
      requestedCents: 700_000,
      approved: 1,
      approvedCents: 80_000,
      approvalRate: 0.5,
      averageAnalysisHours: 72,
    });
    expect(result.byModality.VEICULO).toMatchObject({ requests: 1, requestedCents: 500_000, approved: 0 });
    expect(result.byModality.CONSIGNADO.requests).toBe(0);
  });

  it('sem decisões, taxa e tempo ficam vazios em vez de zero', () => {
    const { total } = summarize([item({})]);

    expect(total.approvalRate).toBeNull();
    expect(total.averageAnalysisHours).toBeNull();
  });
});
