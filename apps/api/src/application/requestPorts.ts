import type { DocumentType } from '../domain/credit';
import type { Modality } from '../domain/modality';
import type { Status } from '../domain/status';

export type Risk = 'BAIXO' | 'MEDIO' | 'ALTO';

export interface NewRequest {
  clientId: string;
  modality: Modality;
  amountCents: number;
  months: number;
  purpose: string;
  incomeCents: number;
  monthlyRateBps: number;
  installmentCents: number;
  incomeAlert: boolean;
}

export interface RequestRecord extends NewRequest {
  id: string;
  status: Status;
  risk: Risk | null;
  version: number;
  createdAt: Date;
}

export interface HistoryEntry {
  from: Status | null;
  to: Status;
  actorName: string;
  note: string | null;
  createdAt: Date;
}

export interface CommentEntry {
  id: string;
  text: string;
  authorName: string;
  createdAt: Date;
}

export interface DocumentInfo {
  id: string;
  type: DocumentType;
  name: string;
  mime: string;
  size: number;
  createdAt: Date;
}

export interface StatusChange {
  requestId: string;
  version: number;
  from: Status;
  to: Status;
  actorId: string;
  note: string | null;
}

export interface RequestRepository {
  /** Grava a solicitação e o primeiro registro do histórico na mesma transação. */
  create(request: NewRequest): Promise<RequestRecord>;
  listByClient(clientId: string): Promise<RequestRecord[]>;
  findById(id: string): Promise<RequestRecord | null>;
  /** Muda o status e grava o histórico juntos. Devolve false se a versão já mudou. */
  changeStatus(change: StatusChange): Promise<boolean>;
  history(requestId: string): Promise<HistoryEntry[]>;
  comments(requestId: string): Promise<CommentEntry[]>;
  addComment(requestId: string, authorId: string, text: string): Promise<CommentEntry>;
  documents(requestId: string): Promise<DocumentInfo[]>;
  addDocument(
    requestId: string,
    document: { type: DocumentType; name: string; mime: string; content: Buffer },
  ): Promise<DocumentInfo>;
  findDocument(requestId: string, documentId: string): Promise<(DocumentInfo & { content: Buffer }) | null>;
}
