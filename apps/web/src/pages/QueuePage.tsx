import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MoneyInput } from '@/components/MoneyInput';
import { StatusBadge } from '@/components/StatusBadge';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { api, errorMessage } from '@/lib/api';
import { type CreditRequest, MODALITY_LABELS, money, RISK_LABELS, STATUS_LABELS } from '@/lib/credit';

const FILTERS = [
  { name: 'modality', label: 'Modalidade', options: MODALITY_LABELS },
  { name: 'status', label: 'Status', options: STATUS_LABELS },
  { name: 'risk', label: 'Risco', options: { NAO_CLASSIFICADO: 'Não classificado', ...RISK_LABELS } },
] as const;

export function QueuePage() {
  // Os filtros ficam na URL: voltar do detalhe mantém a fila como estava.
  const [params, setParams] = useSearchParams();
  const [requests, setRequests] = useState<CreditRequest[]>();
  const [error, setError] = useState<unknown>();
  const query = params.toString();

  useEffect(() => {
    let current = true;
    api<CreditRequest[]>(`/requests?${query}`).then(
      (data) => current && (setRequests(data), setError(undefined)),
      (caught) => current && setError(caught),
    );
    return () => {
      current = false;
    };
  }, [query]);

  function setFilter(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Fila de análise</h1>

      <Card className="grid gap-3 sm:grid-cols-3">
        {FILTERS.map((filter) => (
          <div key={filter.name} className="space-y-1">
            <Label htmlFor={filter.name}>{filter.label}</Label>
            <Select
              id={filter.name}
              value={params.get(filter.name) ?? ''}
              onChange={(event) => setFilter(filter.name, event.target.value)}
            >
              <option value="">Todos</option>
              {Object.entries(filter.options).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        ))}
        {(['minCents', 'maxCents'] as const).map((name) => (
          <div key={name} className="space-y-1">
            <Label htmlFor={name}>{name === 'minCents' ? 'Valor mínimo' : 'Valor máximo'}</Label>
            <MoneyInput
              id={name}
              cents={Number(params.get(name) ?? 0)}
              onChange={(cents) => setFilter(name, cents ? String(cents) : '')}
            />
          </div>
        ))}
      </Card>

      {error !== undefined && <p role="alert" className="text-destructive">{errorMessage(error)}</p>}
      {requests?.length === 0 && <Card>Nenhuma solicitação com esses filtros.</Card>}

      {requests?.map((request) => (
        <Link key={request.id} to={`/solicitacoes/${request.id}`} className="block">
          <Card className="space-y-2 hover:border-ring">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{request.clientName}</p>
              <StatusBadge status={request.status} />
            </div>
            <p className="text-sm">
              {MODALITY_LABELS[request.modality]} · {money(request.amountCents)} em {request.months}x
            </p>
            <p className="text-sm text-muted-foreground">
              CPF {request.clientCpf} · Risco: {request.risk ? RISK_LABELS[request.risk] : 'não classificado'} ·{' '}
              {request.assigneeName ?? 'sem responsável'}
              {request.incomeAlert && <span className="font-medium text-amber-700"> · acima de 30% da renda</span>}
            </p>
          </Card>
        </Link>
      ))}
    </>
  );
}
