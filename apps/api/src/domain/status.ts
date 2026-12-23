import { DomainError } from './errors';

export const STATUSES = [
  'SOLICITADA',
  'EM_ANALISE',
  'PENDENTE_DOCUMENTACAO',
  'APROVADA',
  'REPROVADA',
  'CONTRATADA',
  'CANCELADA',
] as const;

export const ACTIONS = [
  'start-analysis',
  'request-documents',
  'resume',
  'approve',
  'reject',
  'accept',
  'decline',
  'cancel',
  'expire',
] as const;

export type Status = (typeof STATUSES)[number];
export type Action = (typeof ACTIONS)[number];
export type Role = 'CLIENTE' | 'ANALISTA' | 'SISTEMA';

interface Rule {
  from: readonly Status[];
  to: Status;
  role: Role;
  noteRequired?: boolean;
}

// Única fonte das transições permitidas.
const RULES: Record<Action, Rule> = {
  'start-analysis': { from: ['SOLICITADA'], to: 'EM_ANALISE', role: 'ANALISTA' },
  'request-documents': { from: ['EM_ANALISE'], to: 'PENDENTE_DOCUMENTACAO', role: 'ANALISTA' },
  resume: { from: ['PENDENTE_DOCUMENTACAO'], to: 'EM_ANALISE', role: 'CLIENTE' },
  approve: { from: ['EM_ANALISE'], to: 'APROVADA', role: 'ANALISTA' },
  reject: { from: ['EM_ANALISE'], to: 'REPROVADA', role: 'ANALISTA', noteRequired: true },
  accept: { from: ['APROVADA'], to: 'CONTRATADA', role: 'CLIENTE' },
  decline: { from: ['APROVADA'], to: 'CANCELADA', role: 'CLIENTE', noteRequired: true },
  cancel: {
    from: ['SOLICITADA', 'EM_ANALISE', 'PENDENTE_DOCUMENTACAO', 'APROVADA'],
    to: 'CANCELADA',
    role: 'CLIENTE',
    noteRequired: true,
  },
  expire: { from: ['APROVADA'], to: 'CANCELADA', role: 'SISTEMA', noteRequired: true },
};

export function transition(current: Status, action: Action, role: Role, note?: string): Status {
  const rule = RULES[action];

  if (!rule.from.includes(current)) throw new DomainError('INVALID_TRANSITION');
  if (rule.role !== role) throw new DomainError('FORBIDDEN_ROLE');
  if (rule.noteRequired && !note?.trim()) throw new DomainError('NOTE_REQUIRED');

  return rule.to;
}

const FINAL_STATUSES: readonly Status[] = ['REPROVADA', 'CONTRATADA', 'CANCELADA'];

export function isFinal(status: Status): boolean {
  return FINAL_STATUSES.includes(status);
}
