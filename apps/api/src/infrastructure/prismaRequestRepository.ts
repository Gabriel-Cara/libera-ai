import type { CreditRequest, PrismaClient } from '@prisma/client';
import type { NewRequest, RequestRecord, RequestRepository, StatusChange } from '../application/requestPorts';
import type { DocumentType } from '../domain/credit';

const DOCUMENT_INFO = { id: true, type: true, name: true, mime: true, size: true, createdAt: true } as const;

// O banco usa BIGINT; os valores cabem com folga no inteiro seguro do JavaScript.
function toRecord(row: CreditRequest): RequestRecord {
  return {
    ...row,
    amountCents: Number(row.amountCents),
    incomeCents: Number(row.incomeCents),
    installmentCents: Number(row.installmentCents),
  };
}

export class PrismaRequestRepository implements RequestRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(request: NewRequest) {
    const row = await this.prisma.creditRequest.create({
      data: { ...request, history: { create: { to: 'SOLICITADA', actorId: request.clientId } } },
    });
    return toRecord(row);
  }

  async listByClient(clientId: string) {
    const rows = await this.prisma.creditRequest.findMany({ where: { clientId }, orderBy: { createdAt: 'desc' } });
    return rows.map(toRecord);
  }

  async findById(id: string) {
    const row = await this.prisma.creditRequest.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  changeStatus({ requestId, version, from, to, actorId, note }: StatusChange) {
    return this.prisma.$transaction(async (tx) => {
      // A versão na condição impede que duas decisões simultâneas sejam aplicadas.
      const { count } = await tx.creditRequest.updateMany({
        where: { id: requestId, version, status: from },
        data: { status: to, version: { increment: 1 } },
      });
      if (count === 0) return false;
      await tx.statusHistory.create({ data: { requestId, from, to, actorId, note } });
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
