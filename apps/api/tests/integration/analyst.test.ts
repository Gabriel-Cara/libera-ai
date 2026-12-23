import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { buildApp, buildAuthService } from '../../src/main';
import { resetDatabase } from '../support/db';

const prisma = new PrismaClient();
let server: ReturnType<typeof buildApp>;

const password = 'senha-de-teste-123';
const pedido = { modality: 'PESSOAL', amountCents: 1_000_000, months: 12, purpose: 'Reforma', incomeCents: 500_000 };
const proposta = { amountCents: 1_000_000, monthlyRateBps: 200, months: 12 };
const PDF = Buffer.from('%PDF-1.4\nteste');

async function signIn(name: string, email: string, cpf: string, role: 'CLIENTE' | 'ANALISTA') {
  const user = await buildAuthService(prisma).register({ name, email, cpf, password }, role);
  const agent = request.agent(server);
  await agent.post('/auth/login').send({ email, password }).expect(200);
  return { agent, id: user.id };
}
const client = () => signIn('Maria Cliente', 'maria@example.com', '52998224725', 'CLIENTE');
const analyst = () => signIn('Ana Analista', 'ana@example.com', '11144477735', 'ANALISTA');

type Agent = ReturnType<typeof request.agent>;

async function createRequest(agent: Agent, extra: Partial<typeof pedido> = {}) {
  const response = await agent.post('/requests').send({ ...pedido, ...extra }).expect(201);
  return response.body.id as string;
}
const attachBoth = async (agent: Agent, id: string) => {
  for (const type of ['IDENTIDADE', 'COMPROVANTE_RENDA']) {
    await agent
      .post(`/requests/${id}/documents?type=${type}&name=a.pdf`)
      .set('Content-Type', 'application/pdf')
      .send(PDF)
      .expect(201);
  }
};

beforeEach(async () => {
  await resetDatabase(prisma);
  server = buildApp(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('fila do analista', () => {
  it('lista todas com CPF mascarado e sem a renda', async () => {
    const maria = await client();
    await createRequest(maria.agent);
    const ana = await analyst();

    const list = await ana.agent.get('/requests');

    expect(list.status).toBe(200);
    expect(list.body).toEqual([
      expect.objectContaining({ clientName: 'Maria Cliente', clientCpf: '***.982.247-**', assigneeName: null }),
    ]);
    expect(list.body[0]).not.toHaveProperty('incomeCents');
    expect(JSON.stringify(list.body)).not.toContain('52998224725');
  });

  it('mostra a renda completa no detalhe, com CPF ainda mascarado', async () => {
    const maria = await client();
    const id = await createRequest(maria.agent);
    const ana = await analyst();

    const detail = await ana.agent.get(`/requests/${id}`);

    expect(detail.body).toMatchObject({ incomeCents: 500_000, clientCpf: '***.982.247-**' });
    expect(JSON.stringify(detail.body)).not.toContain('cpfEncrypted');
  });

  it('filtra por modalidade, status, risco e faixa de valor', async () => {
    const maria = await client();
    const pessoal = await createRequest(maria.agent);
    const veiculo = await createRequest(maria.agent, { modality: 'VEICULO', amountCents: 2_000_000 });
    const ana = await analyst();
    await ana.agent.patch(`/requests/${veiculo}/risk`).send({ risk: 'ALTO' }).expect(200);
    await ana.agent.post(`/requests/${veiculo}/start-analysis`).expect(200);
    const ids = async (query: string) => (await ana.agent.get(`/requests?${query}`)).body.map((r: { id: string }) => r.id);

    expect(await ids('modality=VEICULO')).toEqual([veiculo]);
    expect(await ids('status=SOLICITADA')).toEqual([pessoal]);
    expect(await ids('risk=ALTO')).toEqual([veiculo]);
    expect(await ids('risk=NAO_CLASSIFICADO')).toEqual([pessoal]);
    expect(await ids('minCents=1500000')).toEqual([veiculo]);
    expect(await ids('maxCents=1500000')).toEqual([pessoal]);
  });

  it('o cliente não classifica risco, não decide e não vê a lista de analistas', async () => {
    const maria = await client();
    const id = await createRequest(maria.agent);

    expect((await maria.agent.patch(`/requests/${id}/risk`).send({ risk: 'BAIXO' })).status).toBe(403);
    expect((await maria.agent.post(`/requests/${id}/start-analysis`)).status).toBe(403);
    expect((await maria.agent.post(`/requests/${id}/approve`).send(proposta)).status).toBe(403);
    expect((await maria.agent.get('/analysts')).status).toBe(403);
  });

  it('só atribui a quem é analista', async () => {
    const maria = await client();
    const id = await createRequest(maria.agent);
    const ana = await analyst();

    expect((await ana.agent.patch(`/requests/${id}/assignee`).send({ assigneeId: maria.id })).status).toBe(422);
    const assigned = await ana.agent.patch(`/requests/${id}/assignee`).send({ assigneeId: ana.id });
    expect(assigned.body.assigneeName).toBe('Ana Analista');
  });
});

describe('análise', () => {
  it('assume a análise, pede documentos e o cliente responde', async () => {
    const maria = await client();
    const id = await createRequest(maria.agent);
    const ana = await analyst();

    const started = await ana.agent.post(`/requests/${id}/start-analysis`);
    expect(started.body).toMatchObject({ status: 'EM_ANALISE', assigneeName: 'Ana Analista' });

    const pending = await ana.agent.post(`/requests/${id}/request-documents`).send({ note: 'Envie o holerite' });
    expect(pending.body.status).toBe('PENDENTE_DOCUMENTACAO');

    const resumed = await maria.agent.post(`/requests/${id}/resume`).send({ note: 'Enviado' });
    expect(resumed.body.status).toBe('EM_ANALISE');
    expect(resumed.body.history.map((h: { to: string }) => h.to)).toEqual([
      'SOLICITADA',
      'EM_ANALISE',
      'PENDENTE_DOCUMENTACAO',
      'EM_ANALISE',
    ]);
  });

  it('não decide antes de iniciar a análise', async () => {
    const maria = await client();
    const id = await createRequest(maria.agent);
    const ana = await analyst();

    expect((await ana.agent.post(`/requests/${id}/reject`).send({ note: 'x' })).status).toBe(409);
  });

  it('reprova somente com motivo', async () => {
    const maria = await client();
    const id = await createRequest(maria.agent);
    const ana = await analyst();
    await ana.agent.post(`/requests/${id}/start-analysis`);

    expect((await ana.agent.post(`/requests/${id}/reject`).send({})).status).toBe(422);
    const rejected = await ana.agent.post(`/requests/${id}/reject`).send({ note: 'Renda insuficiente' });
    expect(rejected.body.status).toBe('REPROVADA');
  });

  it('aprova com proposta válida por 7 dias, visível ao cliente', async () => {
    const maria = await client();
    const id = await createRequest(maria.agent);
    await attachBoth(maria.agent, id);
    const ana = await analyst();
    await ana.agent.post(`/requests/${id}/start-analysis`);

    const approved = await ana.agent.post(`/requests/${id}/approve`).send(proposta);
    expect(approved.body.status).toBe('APROVADA');

    const { proposal } = (await maria.agent.get(`/requests/${id}`)).body;
    expect(proposal).toMatchObject({ ...proposta, installmentCents: 94_560 });
    const validity = new Date(proposal.expiresAt).getTime() - new Date(proposal.createdAt).getTime();
    expect(validity).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it.each([
    ['sem comprovantes', false, {}, 'MISSING_DOCUMENTS'],
    ['acima de 30% da renda', true, { months: 3 }, 'INCOME_LIMIT_EXCEEDED'],
    ['acima do valor solicitado', true, { amountCents: 1_000_001 }, 'AMOUNT_ABOVE_REQUESTED'],
    ['com prazo além da modalidade', true, { months: 49 }, 'OUT_OF_MODALITY_LIMITS'],
  ])('não aprova %s, e nada muda', async (_case, withDocuments, change, code) => {
    const maria = await client();
    const id = await createRequest(maria.agent);
    if (withDocuments) await attachBoth(maria.agent, id);
    const ana = await analyst();
    await ana.agent.post(`/requests/${id}/start-analysis`);

    const response = await ana.agent.post(`/requests/${id}/approve`).send({ ...proposta, ...change });

    expect(response.status).toBe(422);
    expect(response.body.error).toBe(code);
    const after = (await ana.agent.get(`/requests/${id}`)).body;
    expect(after.status).toBe('EM_ANALISE');
    expect(after.proposal).toBeNull();
  });
});
