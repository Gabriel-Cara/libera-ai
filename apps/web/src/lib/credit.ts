export const MODALITY_LABELS = {
  PESSOAL: 'Empréstimo pessoal',
  CONSIGNADO: 'Crédito consignado',
  VEICULO: 'Financiamento de veículo',
} as const;

export const STATUS_LABELS = {
  SOLICITADA: 'Solicitada',
  EM_ANALISE: 'Em análise',
  PENDENTE_DOCUMENTACAO: 'Pendente de documentação',
  APROVADA: 'Aprovada',
  REPROVADA: 'Reprovada',
  CONTRATADA: 'Contratada',
  CANCELADA: 'Cancelada',
} as const;

export const RISK_LABELS = { BAIXO: 'Baixo', MEDIO: 'Médio', ALTO: 'Alto' } as const;

export type Risk = keyof typeof RISK_LABELS;

export const DOCUMENT_LABELS = { IDENTIDADE: 'Documento de identidade', COMPROVANTE_RENDA: 'Comprovante de renda' } as const;

export type Modality = keyof typeof MODALITY_LABELS;
export type Status = keyof typeof STATUS_LABELS;
export type DocumentType = keyof typeof DOCUMENT_LABELS;

export interface ModalityTerms {
  monthlyRateBps: number;
  minCents: number;
  maxCents: number;
  minMonths: number;
  maxMonths: number;
}

export interface Simulation {
  monthlyRateBps: number;
  installmentCents: number;
  totalCents: number;
  exceedsIncomeLimit: boolean;
}

export interface Proposal {
  amountCents: number;
  monthlyRateBps: number;
  months: number;
  installmentCents: number;
  expiresAt: string;
}

export interface CreditRequest {
  id: string;
  modality: Modality;
  amountCents: number;
  months: number;
  purpose: string;
  /** Ausente na fila do analista. */
  incomeCents: number;
  monthlyRateBps: number;
  installmentCents: number;
  incomeAlert: boolean;
  risk: Risk | null;
  assigneeId: string | null;
  assigneeName: string | null;
  clientName: string;
  clientCpf: string | null;
  proposal: Proposal | null;
  status: Status;
  createdAt: string;
}

export interface RequestDetail extends CreditRequest {
  documents: { id: string; type: DocumentType; name: string; size: number }[];
  comments: { id: string; text: string; authorName: string; createdAt: string }[];
  history: { from: Status | null; to: Status; actorName: string; note: string | null; createdAt: string }[];
}

export const money = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const percent = (bps: number) => `${(bps / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.`;

export const dateTime = (value: string) =>
  new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export const isOpen = (status: Status) => !['REPROVADA', 'CONTRATADA', 'CANCELADA'].includes(status);
