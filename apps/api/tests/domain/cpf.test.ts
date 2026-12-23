import { isValidCpf, maskCpf, normalizeCpf } from '../../src/domain/cpf';

describe('CPF', () => {
  it.each(['52998224725', '529.982.247-25', '111.444.777-35'])('aceita %s', (cpf) => {
    expect(isValidCpf(cpf)).toBe(true);
  });

  it.each([
    '529.982.247-24',
    '529.982.247-15',
    '111.111.111-11',
    '000.000.000-00',
    '5299822472',
    '529982247250',
    '529a982b247c25',
    '',
  ])('recusa "%s"', (cpf) => {
    expect(isValidCpf(cpf)).toBe(false);
  });

  it('guarda somente os dígitos', () => {
    expect(normalizeCpf('529.982.247-25')).toBe('52998224725');
  });

  it('mascara os três primeiros e os dois últimos dígitos', () => {
    expect(maskCpf('52998224725')).toBe('***.982.247-**');
  });
});
