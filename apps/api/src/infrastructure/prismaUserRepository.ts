import { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../application/errors';
import type { NewUser, UserRecord, UserRepository } from '../application/ports';

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(user: NewUser): Promise<UserRecord> {
    try {
      return await this.prisma.user.create({ data: user });
    } catch (error) {
      // P2002 = violação de unicidade; o banco é quem garante, mesmo com cadastros simultâneos.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = String(error.meta?.target);
        throw new AppError(target.includes('email') ? 'EMAIL_TAKEN' : 'CPF_TAKEN');
      }
      throw error;
    }
  }

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  listByRole(role: UserRecord['role']): Promise<UserRecord[]> {
    return this.prisma.user.findMany({ where: { role }, orderBy: { name: 'asc' } });
  }

  systemUser(): Promise<UserRecord> {
    const email = 'sistema@liberaai.internal';
    return this.prisma.user.upsert({
      where: { email },
      update: {},
      // '!' não é um hash válido: nenhuma senha confere.
      create: { name: 'Sistema', email, passwordHash: '!', role: 'SISTEMA' },
    });
  }

  findById(id: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }
}
