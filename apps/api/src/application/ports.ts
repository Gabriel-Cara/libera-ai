import type { Role } from '../domain/status';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  cpfEncrypted: string | null;
}

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  cpfEncrypted: string;
  cpfHash: string;
}

export interface UserRepository {
  /** Lança AppError EMAIL_TAKEN ou CPF_TAKEN quando o valor já existe. */
  create(user: NewUser): Promise<UserRecord>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  listByRole(role: Role): Promise<UserRecord[]>;
  /** Autor das mudanças automáticas; é criado no primeiro uso e não faz login. */
  systemUser(): Promise<UserRecord>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(hash: string, password: string): Promise<boolean>;
}

export interface CpfProtector {
  encrypt(cpf: string): string;
  decrypt(payload: string): string;
  /** Impressão determinística, usada para garantir CPF único sem decifrar. */
  fingerprint(cpf: string): string;
}

export interface TokenService {
  sign(userId: string): string;
  /** Devolve o id do usuário ou null se o token for inválido ou expirado. */
  verify(token: string): string | null;
}
