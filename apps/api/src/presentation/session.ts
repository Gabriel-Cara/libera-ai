import type { RequestHandler } from 'express';
import type { AuthService, PublicUser } from '../application/auth';
import { AppError } from '../application/errors';
import type { TokenService } from '../application/ports';
import type { Role } from '../domain/status';

export const SESSION_COOKIE = 'libera_session';

/** Coloca o usuário da sessão em response.locals.user; o papel é sempre lido do banco. */
export function authenticate(auth: AuthService, tokens: TokenService): RequestHandler {
  return async (request, response, next) => {
    const userId = tokens.verify(request.cookies?.[SESSION_COOKIE] ?? '');
    if (!userId) throw new AppError('UNAUTHENTICATED');
    response.locals.user = await auth.findPublicUser(userId);
    next();
  };
}

export function requireRole(role: Role): RequestHandler {
  return (_request, response, next) => {
    if ((response.locals.user as PublicUser).role !== role) throw new AppError('FORBIDDEN');
    next();
  };
}
