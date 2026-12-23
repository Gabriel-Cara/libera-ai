import { PrismaClient } from '@prisma/client';
import { AuthService } from './application/auth';
import { RequestService } from './application/requests';
import { loadConfig } from './infrastructure/config';
import { PrismaRequestRepository } from './infrastructure/prismaRequestRepository';
import { PrismaUserRepository } from './infrastructure/prismaUserRepository';
import { argon2Hasher, cpfProtector, jwtTokens } from './infrastructure/security';
import { createApp } from './presentation/app';
import { authRoutes } from './presentation/authRoutes';
import { requestRoutes } from './presentation/requestRoutes';
import { authenticate } from './presentation/session';

/** Monta as dependências: é o único lugar que conhece todas as camadas. */
export function buildAuthService(prisma: PrismaClient) {
  const config = loadConfig();
  return new AuthService(
    new PrismaUserRepository(prisma),
    argon2Hasher,
    cpfProtector(config.cpfEncryptionKey, config.cpfHashKey),
  );
}

export function buildApp(prisma: PrismaClient) {
  const config = loadConfig();
  const tokens = jwtTokens(config.jwtSecret);
  const auth = buildAuthService(prisma);
  const requests = new RequestService(
    new PrismaRequestRepository(prisma),
    new PrismaUserRepository(prisma),
    cpfProtector(config.cpfEncryptionKey, config.cpfHashKey),
  );
  return createApp({
    '/auth': authRoutes(auth, tokens, config.cookieSecure),
    '/': requestRoutes(requests, authenticate(auth, tokens)),
  });
}
