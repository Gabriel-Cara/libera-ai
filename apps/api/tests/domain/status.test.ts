import { ACTIONS, Action, Role, STATUSES, Status, transition } from '../../src/domain/status';

const allowed: [Status, Action, Role, Status][] = [
  ['SOLICITADA', 'start-analysis', 'ANALISTA', 'EM_ANALISE'],
  ['EM_ANALISE', 'request-documents', 'ANALISTA', 'PENDENTE_DOCUMENTACAO'],
  ['PENDENTE_DOCUMENTACAO', 'resume', 'CLIENTE', 'EM_ANALISE'],
  ['EM_ANALISE', 'approve', 'ANALISTA', 'APROVADA'],
  ['EM_ANALISE', 'reject', 'ANALISTA', 'REPROVADA'],
  ['APROVADA', 'accept', 'CLIENTE', 'CONTRATADA'],
  ['APROVADA', 'decline', 'CLIENTE', 'CANCELADA'],
  ['APROVADA', 'expire', 'SISTEMA', 'CANCELADA'],
  ['SOLICITADA', 'cancel', 'CLIENTE', 'CANCELADA'],
  ['EM_ANALISE', 'cancel', 'CLIENTE', 'CANCELADA'],
  ['PENDENTE_DOCUMENTACAO', 'cancel', 'CLIENTE', 'CANCELADA'],
  ['APROVADA', 'cancel', 'CLIENTE', 'CANCELADA'],
];

describe('transições de status', () => {
  it.each(allowed)('%s --%s (%s)--> %s', (from, action, role, to) => {
    expect(transition(from, action, role, 'motivo')).toBe(to);
  });

  const forbidden = STATUSES.flatMap((from) =>
    ACTIONS.filter((action) => !allowed.some(([f, a]) => f === from && a === action)).map(
      (action) => [from, action] as const,
    ),
  );

  it.each(forbidden)('recusa %s --%s--> para qualquer papel', (from, action) => {
    for (const role of ['CLIENTE', 'ANALISTA', 'SISTEMA'] as const) {
      expect(() => transition(from, action, role, 'motivo')).toThrow(/INVALID_TRANSITION|FORBIDDEN_ROLE/);
    }
  });

  it.each(allowed)('em %s, só o papel certo executa %s', (from, action, role) => {
    for (const other of (['CLIENTE', 'ANALISTA', 'SISTEMA'] as const).filter((r) => r !== role)) {
      expect(() => transition(from, action, other, 'motivo')).toThrow('FORBIDDEN_ROLE');
    }
  });

  it.each(['reject', 'cancel', 'decline', 'expire'] as const)('%s exige observação', (action) => {
    const [from, , role] = allowed.find(([, a]) => a === action)!;

    expect(() => transition(from, action, role)).toThrow('NOTE_REQUIRED');
    expect(() => transition(from, action, role, '   ')).toThrow('NOTE_REQUIRED');
  });

  it('não exige observação para aprovar', () => {
    expect(transition('EM_ANALISE', 'approve', 'ANALISTA')).toBe('APROVADA');
  });
});
