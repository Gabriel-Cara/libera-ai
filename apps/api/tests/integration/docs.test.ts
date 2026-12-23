import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { buildApp } from '../../src/main';
import { openApi } from '../../src/presentation/openapi';

const prisma = new PrismaClient();
const server = buildApp(prisma);

afterAll(async () => {
  await prisma.$disconnect();
});

describe('documentação da API', () => {
  it('publica o Swagger em /docs', async () => {
    const page = await request(server).get('/docs/');

    expect(page.status).toBe(200);
    expect(page.text).toContain('swagger-ui');
  });

  // Chama cada rota documentada sem sessão: rota inexistente responderia 404.
  const operations = Object.entries(openApi.paths).flatMap(([path, methods]) =>
    Object.keys(methods).map((method) => [method as 'get' | 'post' | 'patch', path] as const),
  );

  it.each(operations)('a rota documentada %s %s existe', async (method, path) => {
    const response = await request(server)[method](path.replace(/\{\w+\}/g, '00000000-0000-0000-0000-000000000000'));

    expect(response.status).not.toBe(404);
  });

  it('documenta todas as rotas', () => {
    expect(operations).toHaveLength(26);
  });
});
