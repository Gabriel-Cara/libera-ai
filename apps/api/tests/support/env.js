// Valores exclusivos dos testes; o banco precisa terminar em _test porque é apagado a cada caso.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://libera:libera_local@localhost:5432/libera_test';
if (!new URL(process.env.DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('Os testes só rodam em um banco terminado em _test');
}
process.env.JWT_SECRET = 'segredo-apenas-para-testes-automatizados';
process.env.CPF_ENCRYPTION_KEY = Buffer.alloc(32, 1).toString('base64');
process.env.CPF_HASH_KEY = Buffer.alloc(32, 2).toString('base64');
