import { maskCpf, normalizeCpf } from '../domain/cpf';
import type { Role } from '../domain/status';
import { AppError } from './errors';
import type { CpfProtector, PasswordHasher, UserRecord, UserRepository } from './ports';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  cpf: string | null;
}

export interface RegisterInput {
  name: string;
  email: string;
  cpf: string;
  password: string;
}

export class AuthService {
  // Hash usado quando o e-mail não existe, para o tempo de resposta não revelar quem tem conta.
  private readonly decoyHash: Promise<string>;

  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly cpfs: CpfProtector,
  ) {
    this.decoyHash = passwords.hash('senha-que-ninguem-usa');
  }

  async register(input: RegisterInput, role: Role = 'CLIENTE'): Promise<PublicUser> {
    const cpf = normalizeCpf(input.cpf);
    const user = await this.users.create({
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: await this.passwords.hash(input.password),
      role,
      cpfEncrypted: this.cpfs.encrypt(cpf),
      cpfHash: this.cpfs.fingerprint(cpf),
    });
    return this.toPublic(user);
  }

  async login(email: string, password: string): Promise<PublicUser> {
    const found = await this.users.findByEmail(email.toLowerCase());
    const user = found?.role === 'SISTEMA' ? null : found;
    const matches = await this.passwords.verify(user?.passwordHash ?? (await this.decoyHash), password);
    if (!user || !matches) throw new AppError('INVALID_CREDENTIALS');
    return this.toPublic(user);
  }

  async findPublicUser(id: string): Promise<PublicUser> {
    const user = await this.users.findById(id);
    if (!user) throw new AppError('UNAUTHENTICATED');
    return this.toPublic(user);
  }

  private toPublic(user: UserRecord): PublicUser {
    const cpf = user.cpfEncrypted ? maskCpf(this.cpfs.decrypt(user.cpfEncrypted)) : null;
    return { id: user.id, name: user.name, email: user.email, role: user.role, cpf };
  }
}
