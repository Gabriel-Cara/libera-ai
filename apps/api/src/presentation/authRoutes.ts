import { Request, Response, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { AuthService } from '../application/auth';
import { AppError } from '../application/errors';
import type { TokenService } from '../application/ports';
import { isValidCpf } from '../domain/cpf';
import { SESSION_SECONDS } from '../infrastructure/security';

const SESSION_COOKIE = 'libera_session';

const email = z.string().trim().email().max(254);
const registerSchema = z.object({
  name: z.string().trim().min(3).max(120),
  email,
  cpf: z.string().refine(isValidCpf),
  password: z.string().min(8).max(128),
});
const loginSchema = z.object({ email, password: z.string().min(1).max(128) });

export function authRoutes(auth: AuthService, tokens: TokenService, cookieSecure: boolean): Router {
  const router = Router();
  const cookie = { httpOnly: true, sameSite: 'strict', secure: cookieSecure, path: '/' } as const;

  // Conta só as falhas, por e-mail: atrás de dois proxies o IP do cliente não é confiável.
  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (request) => String(request.body?.email ?? '').trim().toLowerCase(),
    message: { error: 'TOO_MANY_ATTEMPTS' },
  });

  const startSession = (response: Response, userId: string) =>
    response.cookie(SESSION_COOKIE, tokens.sign(userId), { ...cookie, maxAge: SESSION_SECONDS * 1000 });

  const currentUserId = (request: Request) => {
    const userId = tokens.verify(request.cookies?.[SESSION_COOKIE] ?? '');
    if (!userId) throw new AppError('UNAUTHENTICATED');
    return userId;
  };

  router.post('/register', async (request, response) => {
    const user = await auth.register(registerSchema.parse(request.body));
    startSession(response, user.id).status(201).json(user);
  });

  router.post('/login', loginLimit, async (request, response) => {
    const credentials = loginSchema.parse(request.body);
    const user = await auth.login(credentials.email, credentials.password);
    startSession(response, user.id).json(user);
  });

  router.post('/logout', (_request, response) => {
    response.clearCookie(SESSION_COOKIE, cookie).status(204).end();
  });

  router.get('/me', async (request, response) => {
    response.json(await auth.findPublicUser(currentUserId(request)));
  });

  return router;
}
