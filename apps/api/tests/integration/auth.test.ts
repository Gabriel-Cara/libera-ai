import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { buildApp } from '../../src/main';
import { resetDatabase } from '../support/db';

const prisma = new PrismaClient();
const app = () => buildApp(prisma);

const maria = {
  name: 'Maria Souza',
  email: 'maria@example.com',
  cpf: '529.982.247-25',
  password: 'senha-de-teste-123',
};

beforeEach(async () => {
  await resetDatabase(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('cadastro', () => {
  it('cria um cliente e nunca devolve senha nem CPF completo', async () => {
    const response = await request(app()).post('/auth/register').send(maria);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      name: 'Maria Souza',
      email: 'maria@example.com',
      role: 'CLIENTE',
      cpf: '***.982.247-**',
    });
  });

  it('ignora um papel enviado pelo navegador', async () => {
    const response = await request(app()).post('/auth/register').send({ ...maria, role: 'ANALISTA' });

    expect(response.body.role).toBe('CLIENTE');
  });

  it('não grava CPF nem senha em texto puro', async () => {
    await request(app()).post('/auth/register').send(maria);

    const [stored] = await prisma.user.findMany();
    const dump = JSON.stringify(stored);
    expect(dump).not.toContain('52998224725');
    expect(dump).not.toContain(maria.password);
  });

  it('recusa CPF com dígito verificador errado', async () => {
    const response = await request(app()).post('/auth/register').send({ ...maria, cpf: '529.982.247-24' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('INVALID_INPUT');
  });

  it('recusa o mesmo CPF escrito sem pontuação', async () => {
    await request(app()).post('/auth/register').send(maria);

    const response = await request(app())
      .post('/auth/register')
      .send({ ...maria, email: 'outra@example.com', cpf: '52998224725' });

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('CPF_TAKEN');
  });

  it('recusa o mesmo e-mail com outra capitalização', async () => {
    await request(app()).post('/auth/register').send(maria);

    const response = await request(app())
      .post('/auth/register')
      .send({ ...maria, email: 'MARIA@example.com', cpf: '111.444.777-35' });

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('EMAIL_TAKEN');
  });

  it('recusa senha curta e não repete o valor enviado no erro', async () => {
    const response = await request(app()).post('/auth/register').send({ ...maria, password: 'curta12' });

    expect(response.status).toBe(400);
    expect(response.body.fields).toEqual(['password']);
    expect(JSON.stringify(response.body)).not.toContain('curta12');
  });
});

describe('sessão', () => {
  it('entra, consulta o próprio cadastro e sai', async () => {
    const server = app();
    await request(server).post('/auth/register').send(maria);
    const agent = request.agent(server);

    const login = await agent.post('/auth/login').send({ email: maria.email, password: maria.password });
    expect(login.status).toBe(200);
    expect(login.headers['set-cookie'][0]).toMatch(/libera_session=.+HttpOnly.*SameSite=Strict/);

    const me = await agent.get('/auth/me');
    expect(me.body).toMatchObject({ email: maria.email, cpf: '***.982.247-**' });

    expect((await agent.post('/auth/logout')).status).toBe(204);
    expect((await agent.get('/auth/me')).status).toBe(401);
  });

  it('responde igual para senha errada e e-mail inexistente', async () => {
    const server = app();
    await request(server).post('/auth/register').send(maria);

    const wrong = await request(server).post('/auth/login').send({ email: maria.email, password: 'senha-errada-000' });
    const unknown = await request(server).post('/auth/login').send({ email: 'x@example.com', password: 'senha-errada-000' });

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('recusa um cookie adulterado', async () => {
    const response = await request(app()).get('/auth/me').set('Cookie', 'libera_session=falso');

    expect(response.status).toBe(401);
  });

  it('bloqueia depois de 10 tentativas erradas no mesmo e-mail', async () => {
    const server = app();
    const attempt = () => request(server).post('/auth/login').send({ email: maria.email, password: 'senha-errada-000' });

    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401);

    expect((await attempt()).status).toBe(429);
  });
});

describe('erros', () => {
  it('responde 400 para JSON malformado', async () => {
    const response = await request(app()).post('/auth/login').set('Content-Type', 'application/json').send('{');

    expect(response.status).toBe(400);
  });
});
