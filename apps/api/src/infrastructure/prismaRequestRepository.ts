import type { Prisma, PrismaClient } from '@prisma/client';
import type { NewRequest, RequestFilter, RequestRecord, RequestRepository, Risk, StatusChange } from '../application/requestPorts';
import type { DocumentType } from '../domain/credit';

const DOCUMENT_INFO = { id: true, type: true, name: true, mime: true, size: true, createdAt: true } as const;

const RELATIONS = {
  client: { select: { name: true, cpfEncrypted: true } },
  assignee: { select: { name: true } },
  proposal: true,
} as const;

// O banco usa BIGINT; os valores cabem com folga no inteiro seguro do JavaScript.
function toRecord(row: Prisma.CreditRequestGetPayload<{ include: typeof RELATIONS }>): RequestRecord {
  const { client, assignee, proposal, ...request } = row;
  return {
    ...request,
    amountCents: Number(request.amountCents),
    incomeCents: Number(request.incomeCents),
    installmentCents: Number(request.installmentCents),
    clientName: client.name,
    clientCpfEncrypted: client.cpfEncrypted,
    assigneeName: assignee?.name ?? null,
    proposal: proposal && {
      amountCents: Number(proposal.amountCents),
      monthlyRateBps: proposal.monthlyRateBps,
      months: proposal.months,
      installmentCents: Number(proposal.installmentCents),
      createdAt: proposal.createdAt,
      expiresAt: proposal.expiresAt,
    },
  };
}

export class PrismaRequestRepository implements RequestRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(request: NewRequest) {
    const row = await this.prisma.creditRequest.create({
      data: { ...request, history: { create: { to: 'SOLICITADA', actorId: request.clientId } } },
      include: RELATIONS,
    });
    return toRecord(row);
  }

  async list({ minCents, maxCents, ...equals }: RequestFilter) {
    // No Prisma, campo undefined não filtra e null filtra os vazios.
    const rows = await this.prisma.creditRequest.findMany({
      where: { ...equals, amountCents: { gte: minCents, lte: maxCents } },
      orderBy: { createdAt: 'desc' },
      include: RELATIONS,
    });
    return rows.map(toRecord);
  }

  async findExpired(now: Date) {
    const rows = await this.prisma.creditRequest.findMany({
      where: { status: 'APROVADA', proposal: { expiresAt: { lt: now } } },
      include: RELATIONS,
    });
    return rows.map(toRecord);
  }

  async dashboardItems() {
    const rows = await this.prisma.creditRequest.findMany({
      select: {
        modality: true,
        amountCents: true,
        createdAt: true,
        proposal: { select: { amountCents: true } },
        history: { where: { to: { in: ['APROVADA', 'REPROVADA'] } }, select: { createdAt: true } },
      },
    });
    return rows.map(({ modality, amountCents, createdAt, proposal, history }) => ({
      modality,
      requestedCents: Number(amountCents),
      approvedCents: proposal ? Number(proposal.amountCents) : null,
      createdAt,
      decidedAt: history[0]?.createdAt ?? null,
    }));
  }

  async update(id: string, data: { risk?: Risk; assigneeId?: string }) {
    await this.prisma.creditRequest.update({ where: { id }, data });
  }

  async findById(id: string) {
    const row = await this.prisma.creditRequest.findUnique({ where: { id }, include: RELATIONS });
    return row ? toRecord(row) : null;
  }

  changeStatus({ requestId, version, from, to, actorId, note, proposal, assigneeId }: StatusChange) {
    return this.prisma.$transaction(async (tx) => {
      // A versão na condição impede que duas decisões simultâneas sejam aplicadas.
      const { count } = await tx.creditRequest.updateMany({
        where: { id: requestId, version, status: from },
        data: { status: to, version: { increment: 1 }, assigneeId },
      });
      if (count === 0) return false;
      await tx.statusHistory.create({ data: { requestId, from, to, actorId, note } });
      if (proposal) await tx.proposal.create({ data: { requestId, ...proposal } });
      return true;
    });
  }

  async history(requestId: string) {
    const rows = await this.prisma.statusHistory.findMany({
      where: { requestId },
      orderBy: { id: 'asc' },
      include: { actor: { select: { name: true } } },
    });
    return rows.map(({ from, to, note, createdAt, actor }) => ({ from, to, note, createdAt, actorName: actor.name }));
  }

  async comments(requestId: string) {
    const rows = await this.prisma.comment.findMany({
      where: { requestId },
      orderBy: { createdAt: 'asc' },
      include: { author: { select: { name: true } } },
    });
    return rows.map(({ id, text, createdAt, author }) => ({ id, text, createdAt, authorName: author.name }));
  }

  async addComment(requestId: string, authorId: string, text: string) {
    const { id, createdAt, author } = await this.prisma.comment.create({
      data: { requestId, authorId, text },
      include: { author: { select: { name: true } } },
    });
    return { id, text, createdAt, authorName: author.name };
  }

  documents(requestId: string) {
    return this.prisma.document.findMany({ where: { requestId }, orderBy: { createdAt: 'asc' }, select: DOCUMENT_INFO });
  }

  addDocument(requestId: string, document: { type: DocumentType; name: string; mime: string; content: Buffer }) {
    return this.prisma.document.create({
      data: { requestId, ...document, content: new Uint8Array(document.content), size: document.content.length },
      select: DOCUMENT_INFO,
    });
  }

  async findDocument(requestId: string, documentId: string) {
    const row = await this.prisma.document.findFirst({
      where: { id: documentId, requestId },
      select: { ...DOCUMENT_INFO, content: true },
    });
    return row ? { ...row, content: Buffer.from(row.content) } : null;
  }
}
