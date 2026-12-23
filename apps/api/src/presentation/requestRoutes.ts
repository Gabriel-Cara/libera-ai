import { raw, RequestHandler, Router } from 'express';
import { z } from 'zod';
import { AppError } from '../application/errors';
import type { Actor, RequestService } from '../application/requests';
import { MAX_DOCUMENT_BYTES } from '../domain/document';
import { MODALITIES, Modality } from '../domain/modality';
import { STATUSES } from '../domain/status';
import { requireRole } from './session';

const modality = z.enum(Object.keys(MODALITIES) as [Modality, ...Modality[]]);
const cents = z.number().int().positive().max(100_000_000_000);
const terms = { modality, amountCents: cents, months: z.number().int().positive().max(600) };

const simulationSchema = z.object({ ...terms, incomeCents: cents.optional() });
const requestSchema = z.object({ ...terms, incomeCents: cents, purpose: z.string().trim().min(3).max(200) });
const commentSchema = z.object({ text: z.string().trim().min(1).max(1000) });
const noteSchema = z.object({ note: z.string().max(500).optional() });
const risk = z.enum(['BAIXO', 'MEDIO', 'ALTO']);
const riskSchema = z.object({ risk });
const assigneeSchema = z.object({ assigneeId: z.string().uuid() });
const proposalSchema = noteSchema.extend({
  amountCents: cents,
  monthlyRateBps: z.number().int().min(0).max(2000),
  months: z.number().int().positive().max(600),
});
const queryCents = z.coerce.number().int().min(0).optional();
const filterSchema = z.object({
  modality: modality.optional(),
  status: z.enum(STATUSES).optional(),
  risk: z
    .union([risk, z.literal('NAO_CLASSIFICADO')])
    .optional()
    .transform((value) => (value === 'NAO_CLASSIFICADO' ? null : value)),
  minCents: queryCents,
  maxCents: queryCents,
});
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
  const analyst = [session, requireRole('ANALISTA')];
  const actor = (locals: Record<string, unknown>) => locals.user as Actor;

  router.get('/modalities', session, (_request, response) => {
    response.json(MODALITIES);
  });

  router.post('/simulations', session, (request, response) => {
    response.json(service.simulate(simulationSchema.parse(request.body)));
  });

  router.post('/requests', ...client, async (request, response) => {
    const created = await service.create(actor(response.locals), requestSchema.parse(request.body));
    response.status(201).json(created);
  });

  router.get('/requests', session, async (request, response) => {
    response.json(await service.list(actor(response.locals), filterSchema.parse(request.query)));
  });

  router.get('/requests/:id', session, async (request, response) => {
    response.json(await service.detail(actor(response.locals), id(request.params.id)));
  });

  router.get('/requests/:id/history', session, async (request, response) => {
    response.json(await service.history(actor(response.locals), id(request.params.id)));
  });

  router.post('/requests/:id/comments', session, async (request, response) => {
    const { text } = commentSchema.parse(request.body);
    response.status(201).json(await service.comment(actor(response.locals), id(request.params.id), text));
  });

  // Uma rota por ação; o domínio decide se a transição e o papel são permitidos.
  const transitionRoute = (action: 'accept' | 'decline' | 'cancel' | 'resume' | 'start-analysis' | 'request-documents' | 'reject', guard: RequestHandler[]) =>
    router.post(`/requests/:id/${action}`, ...guard, async (request, response) => {
      const { note } = noteSchema.parse(request.body ?? {});
      response.json(await service.act(actor(response.locals), id(request.params.id), action, note));
    });

  transitionRoute('accept', client);
  transitionRoute('decline', client);
  transitionRoute('cancel', client);
  transitionRoute('resume', client);
  transitionRoute('start-analysis', analyst);
  transitionRoute('request-documents', analyst);
  transitionRoute('reject', analyst);

  router.post('/requests/:id/approve', ...analyst, async (request, response) => {
    const { note, ...proposal } = proposalSchema.parse(request.body);
    response.json(await service.approve(actor(response.locals), id(request.params.id), proposal, note));
  });

  router.patch('/requests/:id/risk', ...analyst, async (request, response) => {
    const body = riskSchema.parse(request.body);
    response.json(await service.classify(actor(response.locals), id(request.params.id), body.risk));
  });

  router.patch('/requests/:id/assignee', ...analyst, async (request, response) => {
    const { assigneeId } = assigneeSchema.parse(request.body);
    response.json(await service.assign(actor(response.locals), id(request.params.id), assigneeId));
  });

  router.get('/dashboard', ...analyst, async (_request, response) => {
    response.json(await service.dashboard());
  });

  router.get('/analysts', ...analyst, async (_request, response) => {
    response.json(await service.analysts());
  });

  // O arquivo vai cru no corpo; tipo e nome vão na URL.
  router.post(
    '/requests/:id/documents',
    ...client,
    raw({ type: () => true, limit: MAX_DOCUMENT_BYTES }),
    async (request, response) => {
      const { type, name } = uploadSchema.parse(request.query);
      if (!Buffer.isBuffer(request.body)) throw new AppError('UNSUPPORTED_FILE');
      const document = await service.attach(actor(response.locals), id(request.params.id), type, name, request.body);
      response.status(201).json(document);
    },
  );

  router.get('/requests/:id/documents/:documentId', session, async (request, response) => {
    const document = await service.download(
      actor(response.locals),
      id(request.params.id),
      id(request.params.documentId),
    );
    response.attachment(document.name);
    response.type(document.mime).set('X-Content-Type-Options', 'nosniff').send(document.content);
  });

  return router;
}
