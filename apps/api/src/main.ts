import { PrismaClient } from '@prisma/client';
import { AuthService } from './application/auth';
import { loadConfig } from './infrastructure/config';
import { PrismaUserRepository } from './infrastructure/prismaUserRepository';
import { argon2Hasher, cpfProtector, jwtTokens } from './infrastructure/security';
import { createApp } from './presentation/app';
import { authRoutes } from './presentation/authRoutes';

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
  return createApp({ '/auth': authRoutes(buildAuthService(prisma), tokens, config.cookieSecure) });
}
