import { PrismaClient } from '@prisma/client';

/** Limpa o banco de teste. O histórico é imutável, então os gatilhos são suspensos só nesta transação. */
export async function resetDatabase(prisma: PrismaClient) {
  await prisma.$transaction([
    prisma.$executeRawUnsafe(`SET LOCAL session_replication_role = 'replica'`),
    prisma.$executeRawUnsafe('TRUNCATE TABLE users CASCADE'),
  ]);
}
