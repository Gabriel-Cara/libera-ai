import { maskCpf } from '../domain/cpf';
import { assertCanApprove, DocumentType, exceedsIncomeLimit, proposalExpiration } from '../domain/credit';
import { summarize } from '../domain/dashboard';
import { detectFileType, MAX_DOCUMENTS_PER_REQUEST } from '../domain/document';
import { DomainError } from '../domain/errors';
import { assertModalityTerms, Modality, MODALITIES } from '../domain/modality';
import { simulate } from '../domain/price';
import { Action, isFinal, Role, transition } from '../domain/status';
import { AppError } from './errors';
import type { CpfProtector, UserRepository } from './ports';
import type { ProposalRecord, RequestFilter, RequestRecord, RequestRepository, Risk } from './requestPorts';

export interface Actor {
  id: string;
  role: Role;
}

export interface SimulationInput {
  modality: Modality;
  amountCents: number;
  months: number;
  incomeCents?: number;
}

export interface CreateRequestInput extends SimulationInput {
  purpose: string;
  incomeCents: number;
}

export interface ProposalInput {
  amountCents: number;
  monthlyRateBps: number;
  months: number;
}

export class RequestService {
  constructor(
    private readonly requests: RequestRepository,
    private readonly users: UserRepository,
    private readonly cpfs: CpfProtector,
    private readonly now: () => Date = () => new Date(),
  ) {}

  simulate({ modality, amountCents, months, incomeCents }: SimulationInput) {
    assertModalityTerms(modality, amountCents, months);
    const { monthlyRateBps } = MODALITIES[modality];
    const result = simulate(amountCents, monthlyRateBps, months);
    return {
      monthlyRateBps,
      ...result,
      exceedsIncomeLimit: incomeCents ? exceedsIncomeLimit(result.installmentCents, incomeCents) : false,
    };
  }

  async create(actor: Actor, input: CreateRequestInput) {
    // Parcela e alerta são sempre recalculados aqui; nada disso vem do navegador.
    const simulation = this.simulate(input);
    const created = await this.requests.create({
      clientId: actor.id,
      ...input,
      monthlyRateBps: simulation.monthlyRateBps,
      installmentCents: simulation.installmentCents,
      incomeAlert: simulation.exceedsIncomeLimit,
    });
    return this.view(created);
  }

  /** O cliente vê as próprias; o analista vê todas, sem a renda (LGPD: não é preciso na fila). */
  async list(actor: Actor, filter: RequestFilter = {}) {
    await this.expireOverdue();
    if (actor.role === 'CLIENTE') {
      return (await this.requests.list({ clientId: actor.id })).map((request) => this.view(request));
    }
    return (await this.requests.list(filter)).map((request) => {
      const { incomeCents, ...queueItem } = this.view(request);
      return queueItem;
    });
  }

  async detail(actor: Actor, id: string) {
    const request = await this.visibleRequest(actor, id);
    const [documents, comments, history] = await Promise.all([
      this.requests.documents(id),
      this.requests.comments(id),
      this.requests.history(id),
    ]);
    return { ...this.view(request), documents, comments, history };
  }

  async history(actor: Actor, id: string) {
    await this.visibleRequest(actor, id);
    return this.requests.history(id);
  }

  async comment(actor: Actor, id: string, text: string) {
    await this.openRequest(actor, id);
    return this.requests.addComment(id, actor.id, text);
  }

  async attach(actor: Actor, id: string, type: DocumentType, name: string, content: Buffer) {
    await this.openRequest(actor, id);
    const mime = detectFileType(content);
    if (!mime) throw new AppError('UNSUPPORTED_FILE');
    if ((await this.requests.documents(id)).length >= MAX_DOCUMENTS_PER_REQUEST) {
      throw new AppError('TOO_MANY_DOCUMENTS');
    }
    return this.requests.addDocument(id, { type, name, mime, content });
  }

  async download(actor: Actor, id: string, documentId: string) {
    await this.visibleRequest(actor, id);
    const document = await this.requests.findDocument(id, documentId);
    if (!document) throw new AppError('NOT_FOUND');
    return document;
  }

  async classify(actor: Actor, id: string, risk: Risk) {
    await this.openRequest(actor, id);
    await this.requests.update(id, { risk });
    return this.detail(actor, id);
  }

  async assign(actor: Actor, id: string, assigneeId: string) {
    await this.openRequest(actor, id);
    const assignee = await this.users.findById(assigneeId);
    if (assignee?.role !== 'ANALISTA') throw new AppError('INVALID_ASSIGNEE');
    await this.requests.update(id, { assigneeId });
    return this.detail(actor, id);
  }

  async analysts() {
    return (await this.users.listByRole('ANALISTA')).map(({ id, name }) => ({ id, name }));
  }

  async dashboard() {
    return summarize(await this.requests.dashboardItems());
  }

  /** Transições sem dados além da observação. */
  async act(actor: Actor, id: string, action: Exclude<Action, 'approve' | 'expire'>, note?: string) {
    const request = await this.visibleRequest(actor, id);
    const assigneeId = action === 'start-analysis' && !request.assigneeId ? actor.id : undefined;
    return this.change(actor, request, action, note, { assigneeId });
  }

  async approve(actor: Actor, id: string, input: ProposalInput, note?: string) {
    const request = await this.visibleRequest(actor, id);
    // A transição é conferida primeiro: fora de análise, o resto nem faz sentido.
    transition(request.status, 'approve', actor.role, note);
    if (input.months > MODALITIES[request.modality].maxMonths) throw new DomainError('OUT_OF_MODALITY_LIMITS');

    const { installmentCents } = assertCanApprove({
      requestedCents: request.amountCents,
      ...input,
      incomeCents: request.incomeCents,
      documents: (await this.requests.documents(id)).map((document) => document.type),
    });
    const createdAt = this.now();
    const proposal = { ...input, installmentCents, createdAt, expiresAt: proposalExpiration(createdAt) };
    return this.change(actor, request, 'approve', note, { proposal });
  }

  // Sem agendador: as vencidas são canceladas antes de qualquer leitura ou ação.
  private async expireOverdue() {
    const overdue = await this.requests.findExpired(this.now());
    if (overdue.length === 0) return;

    const system = await this.users.systemUser();
    const note = 'Proposta não aceita em 7 dias';
    for (const request of overdue) {
      // Se outra chamada chegou primeiro, changeStatus devolve false e não há o que fazer.
      await this.requests.changeStatus({
        requestId: request.id,
        version: request.version,
        from: request.status,
        to: transition(request.status, 'expire', 'SISTEMA', note),
        actorId: system.id,
        note,
      });
    }
  }

  private async change(
    actor: Actor,
    request: RequestRecord,
    action: Action,
    note: string | undefined,
    extra: { proposal?: ProposalRecord; assigneeId?: string },
  ) {
    const to = transition(request.status, action, actor.role, note);
    const changed = await this.requests.changeStatus({
      requestId: request.id,
      version: request.version,
      from: request.status,
      to,
      actorId: actor.id,
      note: note?.trim() || null,
      ...extra,
    });
    if (!changed) throw new AppError('CONFLICT');
    return this.detail(actor, request.id);
  }

  // O CPF cifrado nunca sai daqui: só a versão mascarada.
  private view({ clientCpfEncrypted, ...request }: RequestRecord) {
    const clientCpf = clientCpfEncrypted ? maskCpf(this.cpfs.decrypt(clientCpfEncrypted)) : null;
    return { ...request, clientCpf };
  }

  // Para o cliente, solicitação de outra pessoa responde como inexistente.
  private async visibleRequest(actor: Actor, id: string): Promise<RequestRecord> {
    await this.expireOverdue();
    const request = await this.requests.findById(id);
    if (!request || (actor.role !== 'ANALISTA' && request.clientId !== actor.id)) throw new AppError('NOT_FOUND');
    return request;
  }

  private async openRequest(actor: Actor, id: string) {
    const request = await this.visibleRequest(actor, id);
    if (isFinal(request.status)) throw new AppError('REQUEST_CLOSED');
    return request;
  }
}
