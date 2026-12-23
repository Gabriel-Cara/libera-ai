import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AnalystPanel } from '@/components/AnalystPanel';
import { ProposalCard } from '@/components/ProposalCard';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { api, errorMessage, upload } from '@/lib/api';
import {
  dateTime,
  DOCUMENT_LABELS,
  type DocumentType,
  isOpen,
  MODALITY_LABELS,
  money,
  percent,
  type RequestDetail,
  STATUS_LABELS,
} from '@/lib/credit';

export function RequestDetailPage({ isAnalyst = false }: { isAnalyst?: boolean }) {
  const { id } = useParams();
  const [request, setRequest] = useState<RequestDetail>();
  const [error, setError] = useState<unknown>();
  const [documentType, setDocumentType] = useState<DocumentType>('IDENTIDADE');
  const [comment, setComment] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<RequestDetail>(`/requests/${id}`).then(setRequest), [id]);

  useEffect(() => {
    load().catch(setError);
  }, [load]);

  // Executa uma ação e recarrega; o servidor é a fonte da verdade.
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
      await load();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  }

  if (!request) {
    return <p className="text-muted-foreground">{error === undefined ? 'Carregando…' : errorMessage(error)}</p>;
  }

  const open = isOpen(request.status);
  const pending = request.status === 'PENDENTE_DOCUMENTACAO';

  const sendComment = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api(`/requests/${id}/comments`, { text: comment });
      setComment('');
    });
  };

  const cancel = (event: FormEvent) => {
    event.preventDefault();
    void run(() => api(`/requests/${id}/cancel`, { note: reason }));
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{MODALITY_LABELS[request.modality]}</h1>
        <StatusBadge status={request.status} />
      </div>

      {error !== undefined && (
        <p role="alert" className="rounded-md bg-red-100 p-3 text-sm text-red-900">
          {errorMessage(error)}
        </p>
      )}

      {isAnalyst && (
        <p className="text-sm text-muted-foreground">
          {request.clientName} · CPF {request.clientCpf}
        </p>
      )}

      {!isAnalyst && pending && (
        <Card className="space-y-2">
          <p className="text-sm">
            O analista pediu documentos complementares. Envie os arquivos abaixo e confirme.
          </p>
          <Button disabled={busy} onClick={() => void run(() => api(`/requests/${id}/resume`, {}))}>
            Já enviei, voltar para análise
          </Button>
        </Card>
      )}

      {request.proposal && (
        <ProposalCard
          proposal={request.proposal}
          status={request.status}
          busy={busy}
          onAccept={isAnalyst ? undefined : () => void run(() => api(`/requests/${id}/accept`, {}))}
          onDecline={isAnalyst ? undefined : (note) => void run(() => api(`/requests/${id}/decline`, { note }))}
        />
      )}

      {isAnalyst && open && <AnalystPanel request={request} busy={busy} run={run} />}

      <Card>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          {[
            ['Valor', money(request.amountCents)],
            ['Parcelas', `${request.months}x de ${money(request.installmentCents)}`],
            ['Juros', percent(request.monthlyRateBps)],
            ['Custo total', money(request.installmentCents * request.months)],
            ['Renda informada', money(request.incomeCents)],
            ['Finalidade', request.purpose],
          ].map(([term, value]) => (
            <div key={term}>
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {request.incomeAlert && (
          <p className="mt-4 rounded-md bg-amber-100 p-3 text-sm text-amber-900">
            Parcela acima de 30% da renda: sinalizada para o analista.
          </p>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Comprovantes</h2>
        {request.documents.length === 0 && <p className="text-sm text-muted-foreground">Nenhum arquivo enviado.</p>}
        <ul className="space-y-1 text-sm">
          {request.documents.map((document) => (
            <li key={document.id}>
              <a className="underline" href={`/api/requests/${id}/documents/${document.id}`}>
                {document.name}
              </a>{' '}
              <span className="text-muted-foreground">· {DOCUMENT_LABELS[document.type]}</span>
            </li>
          ))}
        </ul>
        {open && !isAnalyst && (
          <div className="grid gap-2 sm:grid-cols-2">
            <Select
              aria-label="Tipo de documento"
              value={documentType}
              onChange={(event) => setDocumentType(event.target.value as DocumentType)}
            >
              {Object.entries(DOCUMENT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Input
              type="file"
              aria-label="Arquivo (PDF, JPG ou PNG, até 2 MB)"
              accept=".pdf,.jpg,.jpeg,.png"
              className="py-2"
              disabled={busy}
              onChange={(event) => {
                const input = event.target;
                const file = input.files?.[0];
                if (!file) return;
                const query = new URLSearchParams({ type: documentType, name: file.name.slice(-120) });
                void run(() => upload(`/requests/${id}/documents?${query}`, file)).then(() => (input.value = ''));
              }}
            />
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Comentários</h2>
        {request.comments.map((item) => (
          <div key={item.id} className="text-sm">
            <p className="text-muted-foreground">
              {item.authorName} · {dateTime(item.createdAt)}
            </p>
            <p className="whitespace-pre-wrap break-words">{item.text}</p>
          </div>
        ))}
        {open && (
          <form className="flex gap-2" onSubmit={sendComment}>
            <Input aria-label="Novo comentário" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} />
            <Button type="submit" variant="outline" disabled={busy || !comment.trim()}>
              Enviar
            </Button>
          </form>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Histórico</h2>
        <ol className="space-y-2 text-sm">
          {request.history.map((entry) => (
            <li key={entry.createdAt + entry.to}>
              <p className="font-medium">{STATUS_LABELS[entry.to]}</p>
              <p className="text-muted-foreground">
                {dateTime(entry.createdAt)} · {entry.actorName}
                {entry.note && ` · ${entry.note}`}
              </p>
            </li>
          ))}
        </ol>
      </Card>

      {open && !isAnalyst && request.status !== 'APROVADA' && (
        <Card>
          <form className="space-y-2" onSubmit={cancel}>
            <Label htmlFor="reason">Cancelar solicitação — informe o motivo</Label>
            <div className="flex gap-2">
              <Input id="reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
              <Button type="submit" variant="outline" disabled={busy || !reason.trim()}>
                Cancelar pedido
              </Button>
            </div>
          </form>
        </Card>
      )}
    </>
  );
}
