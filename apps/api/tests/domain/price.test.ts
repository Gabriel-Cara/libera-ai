import { calculateInstallment, simulate } from '../../src/domain/price';

describe('Tabela Price', () => {
  it('calcula o exemplo do enunciado: R$ 10.000, 2% a.m., 12x = R$ 945,60', () => {
    expect(calculateInstallment(1_000_000, 200, 12)).toBe(94_560);
  });

  it('em uma parcela cobra o valor mais um mês de juros', () => {
    expect(calculateInstallment(100_000, 150, 1)).toBe(101_500);
  });

  it('sem juros divide o valor, arredondando meio centavo para cima', () => {
    expect(calculateInstallment(101, 0, 2)).toBe(51);
  });

  it('informa o custo total como parcela vezes prazo', () => {
    expect(simulate(1_000_000, 200, 12)).toEqual({
      installmentCents: 94_560,
      totalCents: 1_134_720,
    });
  });

  it.each([
    [0, 200, 12],
    [-100, 200, 12],
    [1000.5, 200, 12],
    [1000, -1, 12],
    [1000, 200, 0],
    [1000, 200, 1.5],
  ])('recusa valor=%p taxa=%p prazo=%p', (principal, rate, months) => {
    expect(() => calculateInstallment(principal, rate, months)).toThrow('INVALID_AMOUNT');
  });
});
