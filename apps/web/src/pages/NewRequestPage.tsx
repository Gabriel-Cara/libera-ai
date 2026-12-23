import { type FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { api, errorMessage } from '@/lib/api';
import {
  type CreditRequest,
  type Modality,
  MODALITY_LABELS,
  type ModalityTerms,
  money,
  percent,
  type Simulation,
} from '@/lib/credit';

export function NewRequestPage() {
  const navigate = useNavigate();
  const [terms, setTerms] = useState<Record<Modality, ModalityTerms>>();
  const [modality, setModality] = useState<Modality>('PESSOAL');
  const [amountCents, setAmountCents] = useState(0);
  const [incomeCents, setIncomeCents] = useState(0);
  const [months, setMonths] = useState('12');
  const [purpose, setPurpose] = useState('');
  const [simulation, setSimulation] = useState<Simulation>();
  const [error, setError] = useState<unknown>();
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api<Record<Modality, ModalityTerms>>('/modalities').then(setTerms, setError);
  }, []);

  // Qualquer mudança nos dados invalida a simulação exibida.
  useEffect(() => {
    setSimulation(undefined);
    setError(undefined);
  }, [modality, amountCents, incomeCents, months]);

  const data = { modality, amountCents, incomeCents, months: Number(months) };
  const limits = terms?.[modality];

  async function simulate(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    try {
      setSimulation(await api<Simulation>('/simulations', data));
    } catch (caught) {
      setError(caught);
    }
  }

  async function submit() {
    setSending(true);
    try {
      const created = await api<CreditRequest>('/requests', { ...data, purpose });
      navigate(`/solicitacoes/${created.id}`);
    } catch (caught) {
      setError(caught);
      setSending(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Simular crédito</h1>
      <Card>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={simulate}>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="modality">Modalidade</Label>
            <Select id="modality" value={modality} onChange={(event) => setModality(event.target.value as Modality)}>
              {Object.entries(MODALITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            {limits && (
              <p className="text-xs text-muted-foreground">
                {percent(limits.monthlyRateBps)} · de {money(limits.minCents)} a {money(limits.maxCents)} · de{' '}
                {limits.minMonths} a {limits.maxMonths} parcelas
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="amount">Valor solicitado</Label>
            <MoneyInput id="amount" cents={amountCents} onChange={setAmountCents} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="months">Número de parcelas</Label>
            <Input id="months" type="number" min={1} value={months} onChange={(event) => setMonths(event.target.value)} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="income">Renda mensal</Label>
            <MoneyInput id="income" cents={incomeCents} onChange={setIncomeCents} />
          </div>
          <Button type="submit" variant="outline" className="sm:col-span-2" disabled={!amountCents || !incomeCents}>
            Simular
          </Button>
        </form>
        {error !== undefined && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {errorMessage(error)}
          </p>
        )}
      </Card>

      {simulation && (
        <Card className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">
              {months} parcelas fixas · {percent(simulation.monthlyRateBps)}
            </p>
            <p className="text-3xl font-semibold">{money(simulation.installmentCents)}</p>
            <p className="text-sm">Custo total: {money(simulation.totalCents)}</p>
          </div>
          {simulation.exceedsIncomeLimit && (
            <p className="rounded-md bg-amber-100 p-3 text-sm text-amber-900">
              A parcela passa de 30% da sua renda. Você pode enviar o pedido, mas ele será sinalizado ao analista.
            </p>
          )}
          <div className="space-y-1">
            <Label htmlFor="purpose">Para que você vai usar o crédito?</Label>
            <Input id="purpose" value={purpose} maxLength={200} onChange={(event) => setPurpose(event.target.value)} />
          </div>
          <Button className="w-full" onClick={submit} disabled={sending || purpose.trim().length < 3}>
            {sending ? 'Enviando…' : 'Solicitar crédito'}
          </Button>
        </Card>
      )}
    </>
  );
}
