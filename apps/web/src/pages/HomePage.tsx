import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { api, type User } from '@/lib/api';

export function HomePage({ user, onLogout }: { user: User; onLogout: () => void }) {
  async function logout() {
    await api('/auth/logout', undefined, 'POST');
    onLogout();
  }

  return (
    <Card className="w-full max-w-sm space-y-3">
      <h1 className="text-2xl font-semibold">Olá, {user.name}</h1>
      <dl className="text-sm">
        <dt className="text-muted-foreground">Perfil</dt>
        <dd>{user.role === 'ANALISTA' ? 'Analista de crédito' : 'Cliente'}</dd>
        <dt className="mt-2 text-muted-foreground">CPF</dt>
        <dd>{user.cpf}</dd>
      </dl>
      <Button variant="outline" onClick={logout}>
        Sair
      </Button>
    </Card>
  );
}
