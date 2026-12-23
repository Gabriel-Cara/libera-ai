import { Card } from '@/components/ui/card';
import { dateTime, money, percent, type Proposal } from '@/lib/credit';

export function ProposalCard({ proposal }: { proposal: Proposal }) {
  return (
    <Card className="border-green-300 bg-green-50">
      <h2 className="font-semibold">Proposta aprovada</h2>
      <p className="mt-1 text-2xl font-semibold">
        {proposal.months}x de {money(proposal.installmentCents)}
      </p>
      <p className="text-sm">
        {money(proposal.amountCents)} a {percent(proposal.monthlyRateBps)} · custo total{' '}
        {money(proposal.installmentCents * proposal.months)}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">Válida até {dateTime(proposal.expiresAt)}</p>
    </Card>
  );
}
