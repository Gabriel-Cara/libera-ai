import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { api, errorMessage } from '@/lib/api';
import { type CreditRequest, dateTime, MODALITY_LABELS, money } from '@/lib/credit';

export function RequestsPage() {
  const [requests, setRequests] = useState<CreditRequest[]>();
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    api<CreditRequest[]>('/requests').then(setRequests, setError);
  }, []);

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Minhas solicitações</h1>
        <Button asChild>
          <Link to="/solicitacoes/nova">Simular crédito</Link>
        </Button>
      </div>

      {error !== undefined && <p role="alert" className="text-destructive">{errorMessage(error)}</p>}
      {!requests && error === undefined && <p className="text-muted-foreground">Carregando…</p>}
      {requests?.length === 0 && <Card>Você ainda não fez nenhuma solicitação.</Card>}

      {requests?.map((request) => (
        <Link key={request.id} to={`/solicitacoes/${request.id}`} className="block">
          <Card className="flex flex-wrap items-center justify-between gap-2 hover:border-ring">
            <div>
              <p className="font-medium">{MODALITY_LABELS[request.modality]}</p>
              <p className="text-sm text-muted-foreground">
                {money(request.amountCents)} em {request.months}x de {money(request.installmentCents)} ·{' '}
                {dateTime(request.createdAt)}
              </p>
            </div>
            <StatusBadge status={request.status} />
          </Card>
        </Link>
      ))}
    </>
  );
}
