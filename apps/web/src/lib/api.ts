export interface User {
  id: string;
  name: string;
  email: string;
  role: 'CLIENTE' | 'ANALISTA';
  cpf: string | null;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fields: string[] = [],
  ) {
    super(code);
  }
}

type SlowListener = (slow: boolean) => void;
let slowListener: SlowListener = () => {};
let pendingSlow = 0;

/** A API gratuita hiberna; quem assina é avisado quando uma resposta demora. */
export function onSlowResponse(listener: SlowListener) {
  slowListener = listener;
}

async function send(url: string, init: RequestInit) {
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    pendingSlow += 1;
    slowListener(true);
  }, 4000);
  try {
    return await fetch(url, init);
  } finally {
    clearTimeout(timer);
    if (slow) {
      pendingSlow -= 1;
      slowListener(pendingSlow > 0);
    }
  }
}

export async function api<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  const response = await send(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return parse<T>(response);
}

/** Envia um arquivo como corpo da requisição. */
export async function upload<T>(path: string, file: File): Promise<T> {
  const response = await send(`/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });
  return parse<T>(response);
}

async function parse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, data.error ?? 'INTERNAL_ERROR', data.fields);
  return data as T;
}

const MESSAGES: Record<string, string> = {
  EMAIL_TAKEN: 'Este e-mail já está cadastrado.',
  CPF_TAKEN: 'Este CPF já está cadastrado.',
  INVALID_CREDENTIALS: 'E-mail ou senha incorretos.',
  TOO_MANY_ATTEMPTS: 'Muitas tentativas. Aguarde alguns minutos.',
  INVALID_INPUT: 'Confira os campos destacados.',
  OUT_OF_MODALITY_LIMITS: 'Valor ou prazo fora dos limites desta modalidade.',
  NOTE_REQUIRED: 'Informe o motivo.',
  UNSUPPORTED_FILE: 'Envie um arquivo PDF, JPG ou PNG.',
  FILE_TOO_LARGE: 'O arquivo passa de 2 MB.',
  TOO_MANY_DOCUMENTS: 'Limite de anexos atingido.',
  REQUEST_CLOSED: 'Esta solicitação já foi encerrada.',
  CONFLICT: 'A solicitação mudou. Recarregue a página.',
  INVALID_TRANSITION: 'Esta ação não é permitida no status atual.',
  INCOME_LIMIT_EXCEEDED: 'A parcela passa de 30% da renda. Ajuste valor, taxa ou prazo.',
  AMOUNT_ABOVE_REQUESTED: 'O valor proposto é maior que o solicitado.',
  MISSING_DOCUMENTS: 'Faltam o documento de identidade e o comprovante de renda.',
};

export function errorMessage(error: unknown): string {
  const known = error instanceof ApiError ? MESSAGES[error.code] : undefined;
  return known ?? 'Não foi possível concluir. Tente novamente em instantes.';
}
