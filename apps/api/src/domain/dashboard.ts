import { Modality, MODALITIES } from './modality';

export interface DashboardItem {
  modality: Modality;
  requestedCents: number;
  /** Valor da proposta; vale mesmo que depois tenha sido recusada ou vencido. */
  approvedCents: number | null;
  createdAt: Date;
  /** Momento da aprovação ou reprovação. */
  decidedAt: Date | null;
}

const HOUR = 60 * 60 * 1000;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function indicators(items: DashboardItem[]) {
  const approved = items.filter((item) => item.approvedCents !== null);
  const durations = items.flatMap((item) =>
    item.decidedAt ? [item.decidedAt.getTime() - item.createdAt.getTime()] : [],
  );
  const decided = durations.length;

  return {
    requests: items.length,
    requestedCents: sum(items.map((item) => item.requestedCents)),
    approved: approved.length,
    approvedCents: sum(approved.map((item) => item.approvedCents ?? 0)),
    // Canceladas antes da decisão não entram: ninguém as avaliou.
    approvalRate: decided ? approved.length / decided : null,
    averageAnalysisHours: decided ? sum(durations) / decided / HOUR : null,
  };
}

export function summarize(items: DashboardItem[]) {
  const byModality = Object.fromEntries(
    Object.keys(MODALITIES).map((modality) => [modality, indicators(items.filter((i) => i.modality === modality))]),
  ) as Record<Modality, ReturnType<typeof indicators>>;

  return { total: indicators(items), byModality };
}
