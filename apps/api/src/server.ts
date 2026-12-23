import { PrismaClient } from '@prisma/client';
import { buildApp } from './main';

const port = Number(process.env.PORT ?? 3333);

buildApp(new PrismaClient()).listen(port, () => {
  console.log(`API ouvindo na porta ${port}`);
});
