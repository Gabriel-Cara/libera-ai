import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dateTime, money, percent, type Proposal, type Status } from '@/lib/credit';

interface Props {
  proposal: Proposal;
  status: Status;
  busy: boolean;
  /** Só o cliente recebe as ações. */
  onAccept?: () => void;
  onDecline?: (note: string) => void;
}

const TITLES: Partial<Record<Status, string>> = { APROVADA: 'Proposta aprovada', CONTRATADA: 'Proposta contratada' };

export function ProposalCard({ proposal, status, busy, onAccept, onDecline }: Props) {
  // Aceitar gera o contrato e não tem volta, por isso pede um segundo clique.
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState('');

  const decline = (event: FormEvent) => {
    event.preventDefault();
    onDecline?.(note);
  };

  return (
    <Card className={status === 'CANCELADA' ? 'space-y-3' : 'space-y-3 border-green-300 bg-green-50'}>
      <div>
        <h2 className="font-semibold">{TITLES[status] ?? 'Proposta encerrada'}</h2>
        <p className="mt-1 text-2xl font-semibold">
          {proposal.months}x de {money(proposal.installmentCents)}
        </p>
        <p className="text-sm">
          {money(proposal.amountCents)} a {percent(proposal.monthlyRateBps)} · custo total{' '}
          {money(proposal.installmentCents * proposal.months)}
        </p>
        {status === 'APROVADA' && (
          <p className="mt-1 text-sm text-muted-foreground">Válida até {dateTime(proposal.expiresAt)}</p>
        )}
      </div>

      {status === 'APROVADA' && onAccept && onDecline && (
        <>
          <Button disabled={busy} onClick={() => (confirming ? onAccept() : setConfirming(true))}>
            {confirming ? 'Confirmar contratação' : 'Aceitar proposta'}
          </Button>
          <form className="space-y-2 border-t border-border pt-3" onSubmit={decline}>
            <Label htmlFor="decline">Recusar — informe o motivo</Label>
            <div className="flex gap-2">
              <Input id="decline" value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
              <Button type="submit" variant="outline" disabled={busy || !note.trim()}>
                Recusar
              </Button>
            </div>
          </form>
        </>
      )}
    </Card>
  );
}
