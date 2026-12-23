import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { api, errorMessage } from '@/lib/api';
import { MODALITY_LABELS, type Modality, money } from '@/lib/credit';

interface Indicators {
  requests: number;
  requestedCents: number;
  approved: number;
  approvedCents: number;
  approvalRate: number | null;
  averageAnalysisHours: number | null;
}

interface Dashboard {
  total: Indicators;
  byModality: Record<Modality, Indicators>;
}

const rate = (value: number | null) =>
  value === null ? '—' : value.toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 1 });

function duration(hours: number | null) {
  if (hours === null) return '—';
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 48) return `${Math.round(hours)} h`;
  return `${(hours / 24).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} dias`;
}

export function DashboardPage() {
  const [data, setData] = useState<Dashboard>();
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    api<Dashboard>('/dashboard').then(setData, setError);
  }, []);

  if (error !== undefined) return <p role="alert" className="text-destructive">{errorMessage(error)}</p>;
  if (!data) return <p className="text-muted-foreground">Carregando…</p>;

  const { total, byModality } = data;
  const cards = [
    ['Volume solicitado', money(total.requestedCents), total.requests === 1 ? '1 solicitação' : `${total.requests} solicitações`],
    ['Volume aprovado', money(total.approvedCents), total.approved === 1 ? '1 aprovada' : `${total.approved} aprovadas`],
    ['Taxa de aprovação', rate(total.approvalRate), 'sobre as decididas'],
    ['Tempo médio de análise', duration(total.averageAnalysisHours), 'do pedido à decisão'],
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">Indicadores</h1>

      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map(([label, value, hint]) => (
          <Card key={label}>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold">{value}</p>
            <p className="text-sm text-muted-foreground">{hint}</p>
          </Card>
        ))}
      </div>

      <h2 className="font-semibold">Por modalidade</h2>
      {(Object.keys(MODALITY_LABELS) as Modality[]).map((modality) => {
        const item = byModality[modality];
        return (
          <Card key={modality} className="space-y-1">
            <p className="font-medium">{MODALITY_LABELS[modality]}</p>
            <p className="text-sm">
              Solicitado: {money(item.requestedCents)} ({item.requests}) · Aprovado: {money(item.approvedCents)} (
              {item.approved})
            </p>
            <p className="text-sm text-muted-foreground">
              Aprovação: {rate(item.approvalRate)} · Tempo médio: {duration(item.averageAnalysisHours)}
            </p>
          </Card>
        );
      })}
    </>
  );
}
