import cookieParser from 'cookie-parser';
import express, { Express, Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { errorHandler } from './errorHandler';
import { openApi } from './openapi';

export function createApp(routes: Record<string, Router> = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApi));

  for (const [path, router] of Object.entries(routes)) app.use(path, router);

  app.use(errorHandler);
  return app;
}
