import { type FormEvent, useEffect, useState } from 'react';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { api } from '@/lib/api';
import { type RequestDetail, type Risk, RISK_LABELS } from '@/lib/credit';

interface Props {
  request: RequestDetail;
  busy: boolean;
  run: (action: () => Promise<unknown>) => Promise<void>;
}

export function AnalystPanel({ request, busy, run }: Props) {
  const path = `/requests/${request.id}`;
  const [analysts, setAnalysts] = useState<{ id: string; name: string }[]>([]);
  const [note, setNote] = useState('');
  const [amountCents, setAmountCents] = useState(request.amountCents);
  const [rate, setRate] = useState(String(request.monthlyRateBps / 100));
  const [months, setMonths] = useState(String(request.months));

  useEffect(() => {
    api<{ id: string; name: string }[]>('/analysts').then(setAnalysts, () => setAnalysts([]));
  }, []);

  const act = (action: string) =>
    void run(async () => {
      await api(`${path}/${action}`, { note });
      setNote('');
    });

  const approve = (event: FormEvent) => {
    event.preventDefault();
    const monthlyRateBps = Math.round(Number(rate.replace(',', '.')) * 100);
    void run(() => api(`${path}/approve`, { amountCents, monthlyRateBps, months: Number(months), note }));
  };

  return (
    <Card className="space-y-4">
      <h2 className="font-semibold">Análise</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="risk">Nível de risco</Label>
          <Select
            id="risk"
            value={request.risk ?? ''}
            disabled={busy}
            onChange={(event) => void run(() => api(`${path}/risk`, { risk: event.target.value as Risk }, 'PATCH'))}
          >
            <option value="" disabled>
              Não classificado
            </option>
            {Object.entries(RISK_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="assignee">Responsável</Label>
          <Select
            id="assignee"
            value={request.assigneeId ?? ''}
            disabled={busy}
            onChange={(event) => void run(() => api(`${path}/assignee`, { assigneeId: event.target.value }, 'PATCH'))}
          >
            <option value="" disabled>
              Sem responsável
            </option>
            {analysts.map((analyst) => (
              <option key={analyst.id} value={analyst.id}>
                {analyst.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {request.status === 'SOLICITADA' && (
        <Button disabled={busy} onClick={() => act('start-analysis')}>
          Iniciar análise
        </Button>
      )}

      {request.status === 'EM_ANALISE' && (
        <>
          <div className="space-y-1">
            <Label htmlFor="note">Observação (obrigatória para reprovar)</Label>
            <Input id="note" value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy} onClick={() => act('request-documents')}>
              Pedir documentos
            </Button>
            <Button variant="outline" disabled={busy || !note.trim()} onClick={() => act('reject')}>
              Reprovar
            </Button>
          </div>

          <form className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3" onSubmit={approve}>
            <div className="space-y-1">
              <Label htmlFor="approved-amount">Valor aprovado</Label>
              <MoneyInput id="approved-amount" cents={amountCents} onChange={setAmountCents} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="approved-rate">Juros (% a.m.)</Label>
              <Input id="approved-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="approved-months">Parcelas</Label>
              <Input
                id="approved-months"
                type="number"
                min={1}
                value={months}
                onChange={(event) => setMonths(event.target.value)}
              />
            </div>
            <Button type="submit" className="sm:col-span-3" disabled={busy}>
              Aprovar com esta proposta
            </Button>
          </form>
        </>
      )}
    </Card>
  );
}
