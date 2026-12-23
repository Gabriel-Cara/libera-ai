import { hash, verify } from '@node-rs/argon2';
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { CpfProtector, PasswordHasher, TokenService } from '../application/ports';

export const SESSION_SECONDS = 8 * 60 * 60;

// Argon2id com os parâmetros padrão da biblioteca.
export const argon2Hasher: PasswordHasher = {
  hash: (password) => hash(password),
  verify: (stored, password) => verify(stored, password),
};

export function cpfProtector(encryptionKey: Buffer, hashKey: Buffer): CpfProtector {
  return {
    // AES-256-GCM: guarda iv, tag de autenticidade e texto cifrado.
    encrypt(cpf) {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', encryptionKey, iv);
      const data = Buffer.concat([cipher.update(cpf, 'utf8'), cipher.final()]);
      return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64')).join('.');
    },
    decrypt(payload) {
      const [iv, tag, data] = payload.split('.').map((part) => Buffer.from(part, 'base64'));
      const decipher = createDecipheriv('aes-256-gcm', encryptionKey, iv, { authTagLength: 16 });
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    },
    fingerprint: (cpf) => createHmac('sha256', hashKey).update(cpf).digest('hex'),
  };
}

export function jwtTokens(secret: string): TokenService {
  return {
    sign: (userId) => jwt.sign({}, secret, { subject: userId, expiresIn: SESSION_SECONDS }),
    verify(token) {
      try {
        const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
        return typeof payload === 'object' ? (payload.sub ?? null) : null;
      } catch {
        return null;
      }
    },
  };
}
