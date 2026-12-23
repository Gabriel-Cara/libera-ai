import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { buildApp, buildAuthService } from '../../src/main';
import { resetDatabase } from '../support/db';

const prisma = new PrismaClient();
let server: ReturnType<typeof buildApp>;

const password = 'senha-de-teste-123';
const pedido = {
  modality: 'PESSOAL',
  amountCents: 1_000_000,
  months: 12,
  purpose: 'Reforma da casa',
  incomeCents: 500_000,
};
const PDF = Buffer.from('%PDF-1.4\nconteudo de teste');

async function signIn(email: string, cpf: string, role: 'CLIENTE' | 'ANALISTA' = 'CLIENTE') {
  await buildAuthService(prisma).register({ name: 'Pessoa de Teste', email, cpf, password }, role);
  const agent = request.agent(server);
  await agent.post('/auth/login').send({ email, password }).expect(200);
  return agent;
}
const maria = () => signIn('maria@example.com', '52998224725');
const joao = () => signIn('joao@example.com', '11144477735');

const upload = (agent: Awaited<ReturnType<typeof maria>>, id: string, body: Buffer, mime = 'application/pdf') =>
  agent
    .post(`/requests/${id}/documents?type=IDENTIDADE&name=rg.pdf`)
    .set('Content-Type', mime)
    .send(body);

beforeEach(async () => {
  await resetDatabase(prisma);
  server = buildApp(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('simulação', () => {
  it('devolve parcela, custo total e o alerta de renda', async () => {
    const agent = await maria();

    const response = await agent
      .post('/simulations')
      .send({ modality: 'PESSOAL', amountCents: 1_000_000, months: 12, incomeCents: 300_000 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      monthlyRateBps: 200,
      installmentCents: 94_560,
      totalCents: 1_134_720,
      exceedsIncomeLimit: true,
    });
  });

  it('responde 422 fora dos limites da modalidade', async () => {
    const agent = await maria();

    const response = await agent.post('/simulations').send({ modality: 'PESSOAL', amountCents: 100, months: 12 });

    expect(response.status).toBe(422);
    expect(response.body.error).toBe('OUT_OF_MODALITY_LIMITS');
  });

  it('exige sessão', async () => {
    expect((await request(server).get('/modalities')).status).toBe(401);
  });
});

describe('solicitação', () => {
  it('cria com parcela calculada pelo servidor e primeiro registro no histórico', async () => {
    const agent = await maria();

    const created = await agent.post('/requests').send({ ...pedido, installmentCents: 1, status: 'APROVADA' });

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      status: 'SOLICITADA',
      installmentCents: 94_560,
      incomeAlert: false,
      risk: null,
    });
    const history = await agent.get(`/requests/${created.body.id}/history`);
    expect(history.body).toEqual([
      expect.objectContaining({ from: null, to: 'SOLICITADA', actorName: 'Pessoa de Teste' }),
    ]);
  });

  it('aceita acima de 30% da renda, sinalizando', async () => {
    const agent = await maria();

    const created = await agent.post('/requests').send({ ...pedido, incomeCents: 200_000 });

    expect(created.status).toBe(201);
    expect(created.body.incomeAlert).toBe(true);
  });

  it('o analista não cria solicitação', async () => {
    const analyst = await signIn('ana@example.com', '11144477735', 'ANALISTA');

    expect((await analyst.post('/requests').send(pedido)).status).toBe(403);
  });

  it('um cliente não vê nem altera a solicitação de outro', async () => {
    const owner = await maria();
    const { body } = await owner.post('/requests').send(pedido);
    const other = await joao();

    expect((await other.get('/requests')).body).toEqual([]);
    expect((await other.get(`/requests/${body.id}`)).status).toBe(404);
    expect((await other.get(`/requests/${body.id}/history`)).status).toBe(404);
    expect((await other.post(`/requests/${body.id}/comments`).send({ text: 'oi' })).status).toBe(404);
    expect((await other.post(`/requests/${body.id}/cancel`).send({ note: 'x' })).status).toBe(404);
    expect((await upload(other, body.id, PDF)).status).toBe(404);
  });

  it('responde 404 para um id que não é UUID', async () => {
    const agent = await maria();

    expect((await agent.get('/requests/abc')).status).toBe(404);
  });
});

describe('cancelamento e histórico', () => {
  it('exige observação e registra quem cancelou', async () => {
    const agent = await maria();
    const { body } = await agent.post('/requests').send(pedido);

    expect((await agent.post(`/requests/${body.id}/cancel`).send({})).status).toBe(422);

    const cancelled = await agent.post(`/requests/${body.id}/cancel`).send({ note: 'Desisti' });
    expect(cancelled.body.status).toBe('CANCELADA');

    const history = await agent.get(`/requests/${body.id}/history`);
    expect(history.body[1]).toMatchObject({ from: 'SOLICITADA', to: 'CANCELADA', note: 'Desisti' });

    expect((await agent.post(`/requests/${body.id}/cancel`).send({ note: 'de novo' })).status).toBe(409);
  });

  it('o banco recusa editar ou apagar o histórico', async () => {
    const agent = await maria();
    await agent.post('/requests').send(pedido);

    await expect(prisma.statusHistory.updateMany({ data: { note: 'alterado' } })).rejects.toThrow('imutável');
    await expect(prisma.statusHistory.deleteMany()).rejects.toThrow('imutável');
    await expect(prisma.$executeRawUnsafe('TRUNCATE TABLE status_history')).rejects.toThrow('imutável');
  });
});

describe('anexos e comentários', () => {
  it('guarda o arquivo e devolve os mesmos bytes para download', async () => {
    const agent = await maria();
    const { body } = await agent.post('/requests').send(pedido);

    const uploaded = await upload(agent, body.id, PDF);
    expect(uploaded.status).toBe(201);
    expect(uploaded.body).toMatchObject({ type: 'IDENTIDADE', name: 'rg.pdf', size: PDF.length });

    const file = await agent.get(`/requests/${body.id}/documents/${uploaded.body.id}`).responseType('blob');
    expect(file.headers['content-disposition']).toContain('attachment');
    expect(Buffer.compare(file.body, PDF)).toBe(0);
  });

  it('confere o tipo pelo conteúdo, não pelo cabeçalho', async () => {
    const agent = await maria();
    const { body } = await agent.post('/requests').send(pedido);

    expect((await upload(agent, body.id, Buffer.from('<script>alert(1)</script>'))).status).toBe(415);
  });

  it('recusa arquivo acima de 2 MB', async () => {
    const agent = await maria();
    const { body } = await agent.post('/requests').send(pedido);
    const big = Buffer.concat([PDF, Buffer.alloc(2 * 1024 * 1024)]);

    expect((await upload(agent, body.id, big)).status).toBe(413);
  });

  it('mostra anexos e comentários no detalhe', async () => {
    const agent = await maria();
    const { body } = await agent.post('/requests').send(pedido);
    await upload(agent, body.id, PDF);
    await agent.post(`/requests/${body.id}/comments`).send({ text: 'Segue o documento' }).expect(201);

    const detail = await agent.get(`/requests/${body.id}`);

    expect(detail.body.documents).toHaveLength(1);
    expect(detail.body.comments).toEqual([
      expect.objectContaining({ text: 'Segue o documento', authorName: 'Pessoa de Teste' }),
    ]);
    expect(JSON.stringify(detail.body)).not.toContain('52998224725');
  });

  it('não aceita anexo nem comentário depois de cancelada', async () => {
    const agent = await maria();
    const { body } = await agent.post('/requests').send(pedido);
    await agent.post(`/requests/${body.id}/cancel`).send({ note: 'Desisti' });

    expect((await upload(agent, body.id, PDF)).status).toBe(409);
    expect((await agent.post(`/requests/${body.id}/comments`).send({ text: 'oi' })).status).toBe(409);
  });
});
