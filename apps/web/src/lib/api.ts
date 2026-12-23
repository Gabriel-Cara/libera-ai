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

export async function api<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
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
};

export function errorMessage(error: unknown): string {
  const known = error instanceof ApiError ? MESSAGES[error.code] : undefined;
  return known ?? 'Não foi possível concluir. Tente novamente em instantes.';
}
