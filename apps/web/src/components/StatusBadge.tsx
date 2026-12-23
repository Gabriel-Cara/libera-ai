import { type Status, STATUS_LABELS } from '@/lib/credit';
import { cn } from '@/lib/utils';

const TONES: Partial<Record<Status, string>> = {
  APROVADA: 'bg-green-100 text-green-800',
  CONTRATADA: 'bg-green-100 text-green-800',
  REPROVADA: 'bg-red-100 text-red-800',
  CANCELADA: 'bg-red-100 text-red-800',
  PENDENTE_DOCUMENTACAO: 'bg-amber-100 text-amber-800',
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium', TONES[status] ?? 'bg-blue-100 text-blue-800')}>
      {STATUS_LABELS[status]}
    </span>
  );
}
