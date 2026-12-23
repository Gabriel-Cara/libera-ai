const FORMAT = /^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/;

export function normalizeCpf(value: string): string {
  return value.replace(/\D/g, '');
}

function checkDigit(digits: string): number {
  const sum = [...digits].reduce((total, digit, index) => total + Number(digit) * (digits.length + 1 - index), 0);
  const remainder = (sum * 10) % 11;
  return remainder === 10 ? 0 : remainder;
}

export function isValidCpf(value: string): boolean {
  if (!FORMAT.test(value)) return false;

  const cpf = normalizeCpf(value);
  // Sequências repetidas passam no cálculo, mas não são CPFs válidos.
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  return checkDigit(cpf.slice(0, 9)) === Number(cpf[9]) && checkDigit(cpf.slice(0, 10)) === Number(cpf[10]);
}

export function maskCpf(value: string): string {
  const cpf = normalizeCpf(value);
  return `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;
}
