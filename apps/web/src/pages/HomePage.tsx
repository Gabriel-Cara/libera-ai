import { Card } from '@/components/ui/card';
import type { User } from '@/lib/api';

export function HomePage({ user }: { user: User }) {
  return (
    <Card>
      <h1 className="text-2xl font-semibold">Olá, {user.name}</h1>
      <p className="mt-2 text-sm text-muted-foreground">A fila de análise chega na próxima etapa.</p>
    </Card>
  );
}
