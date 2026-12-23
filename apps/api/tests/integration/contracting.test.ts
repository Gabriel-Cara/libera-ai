import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { buildApp, buildAuthService } from '../../src/main';
import { resetDatabase } from '../support/db';

const prisma = new PrismaClient();
let server: ReturnType<typeof buildApp>;

const password = 'senha-de-teste-123';
const PDF = Buffer.from('%PDF-1.4\nteste');

async function signIn(name: string, email: string, cpf: string, role: 'CLIENTE' | 'ANALISTA') {
  await buildAuthService(prisma).register({ name, email, cpf, password }, role);
  const agent = request.agent(server);
  await agent.post('/auth/login').send({ email, password }).expect(200);
  return agent;
}

async function approved() {
  const client = await signIn('Maria Cliente', 'maria@example.com', '52998224725', 'CLIENTE');
  const analyst = await signIn('Ana Analista', 'ana@example.com', '11144477735', 'ANALISTA');
  const created = await client
    .post('/requests')
    .send({ modality: 'PESSOAL', amountCents: 1_000_000, months: 12, purpose: 'Reforma', incomeCents: 500_000 })
    .expect(201);
  const id = created.body.id as string;
  for (const type of ['IDENTIDADE', 'COMPROVANTE_RENDA']) {
    await client
      .post(`/requests/${id}/documents?type=${type}&name=a.pdf`)
      .set('Content-Type', 'application/pdf')
      .send(PDF)
      .expect(201);
  }
  await analyst.post(`/requests/${id}/start-analysis`).expect(200);
  await analyst
    .post(`/requests/${id}/approve`)
    .send({ amountCents: 1_000_000, monthlyRateBps: 200, months: 12 })
    .expect(200);
  return { client, analyst, id };
}

const expireProposal = (requestId: string) =>
  prisma.proposal.update({ where: { requestId }, data: { expiresAt: new Date(Date.now() - 1000) } });

beforeEach(async () => {
  await resetDatabase(prisma);
  server = buildApp(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('contratação', () => {
  it('o cliente aceita a proposta', async () => {
    const { client, id } = await approved();

    const response = await client.post(`/requests/${id}/accept`);

    expect(response.body.status).toBe('CONTRATADA');
    expect((await client.post(`/requests/${id}/cancel`).send({ note: 'x' })).status).toBe(409);
  });

  it('o cliente recusa somente com motivo', async () => {
    const { client, id } = await approved();

    expect((await client.post(`/requests/${id}/decline`).send({})).status).toBe(422);
    const response = await client.post(`/requests/${id}/decline`).send({ note: 'Juros altos' });

    expect(response.body.status).toBe('CANCELADA');
    expect(response.body.history.at(-1)).toMatchObject({ from: 'APROVADA', note: 'Juros altos' });
  });

  it('o analista não aceita pelo cliente', async () => {
    const { analyst, id } = await approved();

    expect((await analyst.post(`/requests/${id}/accept`)).status).toBe(403);
  });
});

describe('expiração da proposta', () => {
  it('não permite aceitar depois do prazo, e registra o cancelamento pelo sistema', async () => {
    const { client, id } = await approved();
    await expireProposal(id);

    expect((await client.post(`/requests/${id}/accept`)).status).toBe(409);

    const detail = (await client.get(`/requests/${id}`)).body;
    expect(detail.status).toBe('CANCELADA');
    expect(detail.history.at(-1)).toMatchObject({
      from: 'APROVADA',
      to: 'CANCELADA',
      actorName: 'Sistema',
      note: 'Proposta não aceita em 7 dias',
    });
  });

  it('a fila do analista já mostra a vencida como cancelada', async () => {
    const { analyst, id } = await approved();
    await expireProposal(id);

    expect((await analyst.get('/requests?status=APROVADA')).body).toEqual([]);
    expect((await analyst.get('/requests?status=CANCELADA')).body).toHaveLength(1);
  });

  it('ninguém entra com o usuário do sistema', async () => {
    const { client, id } = await approved();
    await expireProposal(id);
    await client.get(`/requests/${id}`).expect(200);
    const system = await prisma.user.findFirstOrThrow({ where: { role: 'SISTEMA' } });

    const response = await request(server).post('/auth/login').send({ email: system.email, password });

    expect(response.status).toBe(401);
  });
});

describe('indicadores', () => {
  it('conta a aprovada mesmo depois de vencer, só para o analista', async () => {
    const { client, analyst, id } = await approved();
    await expireProposal(id);
    await client.get(`/requests/${id}`).expect(200);

    const response = await analyst.get('/dashboard');

    expect(response.body.total).toMatchObject({ requests: 1, approved: 1, approvedCents: 1_000_000, approvalRate: 1 });
    expect((await client.get('/dashboard')).status).toBe(403);
  });
});
