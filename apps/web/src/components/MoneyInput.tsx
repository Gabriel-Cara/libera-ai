import { Input } from '@/components/ui/input';
import { money } from '@/lib/credit';

/** Os dígitos entram pela direita, como centavos: não há vírgula ou ponto para interpretar. */
export function MoneyInput({ id, cents, onChange }: { id: string; cents: number; onChange: (cents: number) => void }) {
  return (
    <Input
      id={id}
      inputMode="numeric"
      value={cents ? money(cents) : ''}
      placeholder="R$ 0,00"
      onChange={(event) => onChange(Number(event.target.value.replace(/\D/g, '').slice(0, 11)))}
    />
  );
}
