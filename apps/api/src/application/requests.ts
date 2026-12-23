import { DocumentType, exceedsIncomeLimit } from '../domain/credit';
import { detectFileType, MAX_DOCUMENTS_PER_REQUEST } from '../domain/document';
import { assertModalityTerms, Modality, MODALITIES } from '../domain/modality';
import { simulate } from '../domain/price';
import { isFinal, transition } from '../domain/status';
import { AppError } from './errors';
import type { RequestRecord, RequestRepository } from './requestPorts';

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

export class RequestService {
  constructor(private readonly requests: RequestRepository) {}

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

  create(clientId: string, input: CreateRequestInput) {
    // Parcela e alerta são sempre recalculados aqui; nada disso vem do navegador.
    const simulation = this.simulate(input);
    return this.requests.create({
      clientId,
      ...input,
      monthlyRateBps: simulation.monthlyRateBps,
      installmentCents: simulation.installmentCents,
      incomeAlert: simulation.exceedsIncomeLimit,
    });
  }

  list(clientId: string) {
    return this.requests.listByClient(clientId);
  }

  async detail(clientId: string, id: string) {
    const request = await this.ownRequest(clientId, id);
    const [documents, comments, history] = await Promise.all([
      this.requests.documents(id),
      this.requests.comments(id),
      this.requests.history(id),
    ]);
    return { ...request, documents, comments, history };
  }

  async history(clientId: string, id: string) {
    await this.ownRequest(clientId, id);
    return this.requests.history(id);
  }

  async comment(clientId: string, id: string, text: string) {
    await this.openRequest(clientId, id);
    return this.requests.addComment(id, clientId, text);
  }

  async attach(clientId: string, id: string, type: DocumentType, name: string, content: Buffer) {
    await this.openRequest(clientId, id);
    const mime = detectFileType(content);
    if (!mime) throw new AppError('UNSUPPORTED_FILE');
    if ((await this.requests.documents(id)).length >= MAX_DOCUMENTS_PER_REQUEST) {
      throw new AppError('TOO_MANY_DOCUMENTS');
    }
    return this.requests.addDocument(id, { type, name, mime, content });
  }

  async download(clientId: string, id: string, documentId: string) {
    await this.ownRequest(clientId, id);
    const document = await this.requests.findDocument(id, documentId);
    if (!document) throw new AppError('NOT_FOUND');
    return document;
  }

  async cancel(clientId: string, id: string, note?: string) {
    const request = await this.ownRequest(clientId, id);
    const to = transition(request.status, 'cancel', 'CLIENTE', note);
    const changed = await this.requests.changeStatus({
      requestId: id,
      version: request.version,
      from: request.status,
      to,
      actorId: clientId,
      note: note?.trim() ?? null,
    });
    if (!changed) throw new AppError('CONFLICT');
    return this.ownRequest(clientId, id);
  }

  // Solicitação de outra pessoa responde como inexistente, para não revelar que existe.
  private async ownRequest(clientId: string, id: string): Promise<RequestRecord> {
    const request = await this.requests.findById(id);
    if (!request || request.clientId !== clientId) throw new AppError('NOT_FOUND');
    return request;
  }

  private async openRequest(clientId: string, id: string) {
    const request = await this.ownRequest(clientId, id);
    if (isFinal(request.status)) throw new AppError('REQUEST_CLOSED');
    return request;
  }
}
