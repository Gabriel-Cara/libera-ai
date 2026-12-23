import { STATUSES } from '../domain/status';

type Schema = Record<string, unknown>;

const text = { type: 'string' };
const uuid = { type: 'string', format: 'uuid' };
const cents = { type: 'integer', minimum: 1, description: 'Valor em centavos' };
const months = { type: 'integer', minimum: 1 };
const modality = { type: 'string', enum: ['PESSOAL', 'CONSIGNADO', 'VEICULO'] };
const risk = { type: 'string', enum: ['BAIXO', 'MEDIO', 'ALTO'] };
const rate = { type: 'integer', minimum: 0, maximum: 2000, description: 'Juros ao mês em pontos-base (200 = 2%)' };

const object = (properties: Schema, required = Object.keys(properties)) => ({ type: 'object', properties, required });
const json = (schema: Schema) => ({ required: true, content: { 'application/json': { schema } } });
const query = (name: string, schema: Schema, required = false) => ({ name, in: 'query', required, schema });

const ERRORS: Record<number, string> = {
  400: 'Dados inválidos',
  401: 'Sem sessão ou credenciais incorretas',
  403: 'Perfil sem permissão',
  404: 'Não encontrado (inclusive solicitação de outro cliente)',
  409: 'Conflito: duplicidade ou transição não permitida',
  413: 'Arquivo maior que 2 MB',
  415: 'Tipo de arquivo não aceito',
  422: 'Regra de negócio não atendida',
  429: 'Muitas tentativas',
};

interface Options {
  body?: Schema;
  parameters?: Schema[];
  status?: number;
  errors?: number[];
  public?: boolean;
}

function operation(tag: string, summary: string, options: Options = {}) {
  const { body, parameters, status = 200, errors = [] } = options;
  return {
    tags: [tag],
    summary,
    ...(options.public ? { security: [] } : {}),
    ...(parameters ? { parameters } : {}),
    ...(body ? { requestBody: body } : {}),
    responses: {
      [status]: { description: 'Sucesso' },
      ...Object.fromEntries(errors.map((code) => [code, { description: ERRORS[code] }])),
    },
  };
}

const byId = [{ name: 'id', in: 'path', required: true, schema: uuid }];
const note = object({ note: text }, []);
const requiredNote = object({ note: text });
const terms = { modality, amountCents: cents, months, incomeCents: cents };

const transition = (tag: string, summary: string, body?: Schema) =>
  operation(tag, summary, { parameters: byId, ...(body ? { body: json(body) } : {}), errors: [401, 403, 404, 409, 422] });

export const openApi = {
  openapi: '3.0.3',
  info: {
    title: 'Libera Aí API',
    version: '1.0.0',
    description:
      'Solicitação e análise de crédito. Faça login em POST /auth/login: a sessão fica em um cookie ' +
      'e as demais chamadas desta página passam a ser autenticadas. Valores sempre em centavos.',
  },
  components: { securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'libera_session' } } },
  security: [{ session: [] }],
  paths: {
    '/health': { get: operation('Sistema', 'Verifica se a API está no ar', { public: true }) },
    '/auth/register': {
      post: operation('Autenticação', 'Cadastra um cliente e inicia a sessão', {
        public: true,
        status: 201,
        body: json(object({ name: text, email: text, cpf: text, password: { type: 'string', minLength: 8 } })),
        errors: [400, 409],
      }),
    },
    '/auth/login': {
      post: operation('Autenticação', 'Inicia a sessão', {
        public: true,
        body: json(object({ email: text, password: text })),
        errors: [400, 401, 429],
      }),
    },
    '/auth/logout': { post: operation('Autenticação', 'Encerra a sessão', { public: true, status: 204 }) },
    '/auth/me': { get: operation('Autenticação', 'Usuário da sessão', { errors: [401] }) },
    '/modalities': { get: operation('Simulação', 'Modalidades, taxas e limites', { errors: [401] }) },
    '/simulations': {
      post: operation('Simulação', 'Calcula parcela (tabela Price) e custo total', {
        body: json(object(terms, ['modality', 'amountCents', 'months'])),
        errors: [400, 401, 422],
      }),
    },
    '/requests': {
      post: operation('Solicitações', 'Cria uma solicitação (cliente)', {
        status: 201,
        body: json(object({ ...terms, purpose: text })),
        errors: [400, 401, 403, 422],
      }),
      get: operation('Solicitações', 'Cliente: as próprias. Analista: todas, com filtros', {
        parameters: [
          query('modality', modality),
          query('status', { type: 'string', enum: [...STATUSES] }),
          query('risk', { type: 'string', enum: [...risk.enum, 'NAO_CLASSIFICADO'] }),
          query('minCents', { type: 'integer' }),
          query('maxCents', { type: 'integer' }),
        ],
        errors: [400, 401],
      }),
    },
    '/requests/{id}': {
      get: operation('Solicitações', 'Detalhe com anexos, comentários e histórico', {
        parameters: byId,
        errors: [401, 404],
      }),
    },
    '/requests/{id}/history': {
      get: operation('Solicitações', 'Histórico de status', { parameters: byId, errors: [401, 404] }),
    },
    '/requests/{id}/comments': {
      post: operation('Solicitações', 'Comenta a solicitação', {
        parameters: byId,
        status: 201,
        body: json(object({ text })),
        errors: [400, 401, 404, 409],
      }),
    },
    '/requests/{id}/documents': {
      post: operation('Anexos', 'Envia um comprovante; o arquivo vai cru no corpo (cliente)', {
        status: 201,
        parameters: [
          ...byId,
          query('type', { type: 'string', enum: ['IDENTIDADE', 'COMPROVANTE_RENDA'] }, true),
          query('name', text, true),
        ],
        body: { required: true, content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } } },
        errors: [400, 401, 403, 404, 409, 413, 415, 422],
      }),
    },
    '/requests/{id}/documents/{documentId}': {
      get: operation('Anexos', 'Baixa um comprovante', {
        parameters: [...byId, { name: 'documentId', in: 'path', required: true, schema: uuid }],
        errors: [401, 404],
      }),
    },
    '/requests/{id}/start-analysis': { post: transition('Análise', 'Solicitada → Em análise (analista)') },
    '/requests/{id}/request-documents': {
      post: transition('Análise', 'Em análise → Pendente de documentação (analista)', note),
    },
    '/requests/{id}/resume': { post: transition('Análise', 'Pendente → Em análise (cliente)', note) },
    '/requests/{id}/approve': {
      post: transition(
        'Análise',
        'Aprova com proposta válida por 7 dias (analista)',
        object({ amountCents: cents, monthlyRateBps: rate, months, note: text }, ['amountCents', 'monthlyRateBps', 'months']),
      ),
    },
    '/requests/{id}/reject': { post: transition('Análise', 'Reprova; motivo obrigatório (analista)', requiredNote) },
    '/requests/{id}/risk': {
      patch: operation('Análise', 'Classifica o risco (analista)', {
        parameters: byId,
        body: json(object({ risk })),
        errors: [400, 401, 403, 404, 409],
      }),
    },
    '/requests/{id}/assignee': {
      patch: operation('Análise', 'Define o analista responsável', {
        parameters: byId,
        body: json(object({ assigneeId: uuid })),
        errors: [400, 401, 403, 404, 409, 422],
      }),
    },
    '/requests/{id}/accept': { post: transition('Contratação', 'Aceita a proposta (cliente)') },
    '/requests/{id}/decline': {
      post: transition('Contratação', 'Recusa a proposta; motivo obrigatório (cliente)', requiredNote),
    },
    '/requests/{id}/cancel': {
      post: transition('Contratação', 'Cancela antes de contratar; motivo obrigatório (cliente)', requiredNote),
    },
    '/analysts': { get: operation('Análise', 'Analistas disponíveis', { errors: [401, 403] }) },
    '/dashboard': { get: operation('Indicadores', 'Volumes, taxa de aprovação e tempo de análise', { errors: [401, 403] }) },
  },
};
