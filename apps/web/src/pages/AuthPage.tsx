import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, ApiError, errorMessage, type User } from '@/lib/api';

const FIELDS = {
  name: { label: 'Nome completo', type: 'text', autoComplete: 'name', hint: 'Mínimo de 3 letras' },
  cpf: { label: 'CPF', type: 'text', autoComplete: 'off', hint: '000.000.000-00' },
  email: { label: 'E-mail', type: 'email', autoComplete: 'email', hint: '' },
  password: { label: 'Senha', type: 'password', autoComplete: 'current-password', hint: '' },
} as const;

type Field = keyof typeof FIELDS;

export function AuthPage({ mode, onAuthenticated }: { mode: 'login' | 'register'; onAuthenticated: (user: User) => void }) {
  const isRegister = mode === 'register';
  const fields: Field[] = isRegister ? ['name', 'cpf', 'email', 'password'] : ['email', 'password'];
  const [error, setError] = useState<unknown>(null);
  const [sending, setSending] = useState(false);
  const invalid = error instanceof ApiError ? error.fields : [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget));
      onAuthenticated(await api<User>(`/auth/${mode}`, data));
    } catch (caught) {
      setError(caught);
      setSending(false);
    }
  }

  return (
    <Card className="w-full max-w-sm">
      <h1 className="text-2xl font-semibold">{isRegister ? 'Criar conta' : 'Entrar'}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Simule, solicite e acompanhe seu crédito.</p>

      <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
        {fields.map((field) => (
          <div key={field} className="space-y-1">
            <Label htmlFor={field}>{FIELDS[field].label}</Label>
            <Input
              id={field}
              name={field}
              type={FIELDS[field].type}
              autoComplete={field === 'password' && isRegister ? 'new-password' : FIELDS[field].autoComplete}
              placeholder={FIELDS[field].hint || (field === 'password' && isRegister ? 'Mínimo de 8 caracteres' : '')}
              aria-invalid={invalid.includes(field)}
              required
            />
          </div>
        ))}

        {error !== null && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(error)}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={sending}>
          {sending ? 'Enviando…' : isRegister ? 'Criar conta' : 'Entrar'}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted-foreground">
        <Link className="underline" to={isRegister ? '/entrar' : '/cadastro'}>
          {isRegister ? 'Já tenho conta' : 'Criar uma conta'}
        </Link>
      </p>
    </Card>
  );
}
