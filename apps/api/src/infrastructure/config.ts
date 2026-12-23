function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  return value;
}

function key(name: string): Buffer {
  const value = Buffer.from(required(name), 'base64');
  if (value.length !== 32) throw new Error(`${name} precisa ter 32 bytes em base64`);
  return value;
}

export function loadConfig() {
  return {
    jwtSecret: required('JWT_SECRET'),
    cpfEncryptionKey: key('CPF_ENCRYPTION_KEY'),
    cpfHashKey: key('CPF_HASH_KEY'),
    cookieSecure: process.env.COOKIE_SECURE !== 'false' && process.env.NODE_ENV === 'production',
  };
}
