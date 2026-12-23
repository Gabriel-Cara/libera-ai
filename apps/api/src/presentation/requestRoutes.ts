import { raw, RequestHandler, Router } from 'express';
import { z } from 'zod';
import type { PublicUser } from '../application/auth';
import { AppError } from '../application/errors';
import type { RequestService } from '../application/requests';
import { MAX_DOCUMENT_BYTES } from '../domain/document';
import { MODALITIES, Modality } from '../domain/modality';
import { requireRole } from './session';

const modality = z.enum(Object.keys(MODALITIES) as [Modality, ...Modality[]]);
const cents = z.number().int().positive().max(100_000_000_000);
const terms = { modality, amountCents: cents, months: z.number().int().positive().max(600) };

const simulationSchema = z.object({ ...terms, incomeCents: cents.optional() });
const requestSchema = z.object({ ...terms, incomeCents: cents, purpose: z.string().trim().min(3).max(200) });
const commentSchema = z.object({ text: z.string().trim().min(1).max(1000) });
const cancelSchema = z.object({ note: z.string().max(500).optional() });
const uploadSchema = z.object({
  type: z.enum(['IDENTIDADE', 'COMPROVANTE_RENDA']),
  name: z.string().trim().min(1).max(120),
});

// Um id que não é UUID não existe; sem isso o banco responderia com erro 500.
function id(value: unknown): string {
  const parsed = z.string().uuid().safeParse(value);
  if (!parsed.success) throw new AppError('NOT_FOUND');
  return parsed.data;
}

export function requestRoutes(service: RequestService, session: RequestHandler): Router {
  const router = Router();
  const client = [session, requireRole('CLIENTE')];
  const userId = (locals: Record<string, unknown>) => (locals.user as PublicUser).id;

  router.get('/modalities', session, (_request, response) => {
    response.json(MODALITIES);
  });

  router.post('/simulations', session, (request, response) => {
    response.json(service.simulate(simulationSchema.parse(request.body)));
  });

  router.post('/requests', ...client, async (request, response) => {
    const created = await service.create(userId(response.locals), requestSchema.parse(request.body));
    response.status(201).json(created);
  });

  router.get('/requests', ...client, async (_request, response) => {
    response.json(await service.list(userId(response.locals)));
  });

  router.get('/requests/:id', ...client, async (request, response) => {
    response.json(await service.detail(userId(response.locals), id(request.params.id)));
  });

  router.get('/requests/:id/history', ...client, async (request, response) => {
    response.json(await service.history(userId(response.locals), id(request.params.id)));
  });

  router.post('/requests/:id/comments', ...client, async (request, response) => {
    const { text } = commentSchema.parse(request.body);
    response.status(201).json(await service.comment(userId(response.locals), id(request.params.id), text));
  });

  router.post('/requests/:id/cancel', ...client, async (request, response) => {
    const { note } = cancelSchema.parse(request.body ?? {});
    response.json(await service.cancel(userId(response.locals), id(request.params.id), note));
  });

  // O arquivo vai cru no corpo; tipo e nome vão na URL.
  router.post(
    '/requests/:id/documents',
    ...client,
    raw({ type: () => true, limit: MAX_DOCUMENT_BYTES }),
    async (request, response) => {
      const { type, name } = uploadSchema.parse(request.query);
      if (!Buffer.isBuffer(request.body)) throw new AppError('UNSUPPORTED_FILE');
      const document = await service.attach(userId(response.locals), id(request.params.id), type, name, request.body);
      response.status(201).json(document);
    },
  );

  router.get('/requests/:id/documents/:documentId', ...client, async (request, response) => {
    const document = await service.download(
      userId(response.locals),
      id(request.params.id),
      id(request.params.documentId),
    );
    response.attachment(document.name);
    response.type(document.mime).set('X-Content-Type-Options', 'nosniff').send(document.content);
  });

  return router;
}
