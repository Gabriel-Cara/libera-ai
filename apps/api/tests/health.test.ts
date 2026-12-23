import request from 'supertest';
import { createApp } from '../src/presentation/app';

describe('GET /health', () => {
  it('responde 200 com status ok', async () => {
    const response = await request(createApp()).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});
