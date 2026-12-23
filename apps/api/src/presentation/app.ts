import cookieParser from 'cookie-parser';
import express, { Express, Router } from 'express';
import { errorHandler } from './errorHandler';

export function createApp(routes: Record<string, Router> = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  for (const [path, router] of Object.entries(routes)) app.use(path, router);

  app.use(errorHandler);
  return app;
}
