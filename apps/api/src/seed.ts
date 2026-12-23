import { PrismaClient } from '@prisma/client';
import { AppError } from './application/errors';
import { buildAuthService } from './main';

// Usuários de teste da entrega. CPFs fictícios; as senhas vêm do ambiente.
const USERS = [
  { name: 'Ana Analista', email: 'analista@liberaai.test', cpf: '111.444.777-35', role: 'ANALISTA', env: 'SEED_ANALYST_PASSWORD' },
  { name: 'Carlos Cliente', email: 'cliente@liberaai.test', cpf: '529.982.247-25', role: 'CLIENTE', env: 'SEED_CLIENT_PASSWORD' },
] as const;

async function seed() {
  const prisma = new PrismaClient();
  const auth = buildAuthService(prisma);
  try {
    for (const { env, role, ...user } of USERS) {
      const password = process.env[env];
      if (!password) continue;
      try {
        await auth.register({ ...user, password }, role);
      } catch (error) {
        if (!(error instanceof AppError)) throw error; // já existe: nada a fazer
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
