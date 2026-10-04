import { addMonths, format } from 'date-fns';
import type { Expense, Responsable } from '@/types';
import { periodOf, sharesOf } from '@/lib/personaDebt';

export interface FutureInstallmentBucket {
  responsable: string;
  period: string; // 'yyyy-MM'
  totalARS: number;
  totalUSD: number;
}

/**
 * Proyecta las cuotas que todavía faltan pagar de cada gasto en cuotas
 * (installmentNumber < installmentTotal), agrupadas por responsable y por
 * el resumen futuro ('yyyy-MM') en que cada cuota va a caer.
 *
 * Se proyecta desde el resumen en que vino la cuota (`periodOf`), no desde la
 * fecha de compra: una cuota "2 de 6" del resumen de abril deja 4 cuotas
 * pendientes (3,4,5,6) en los resúmenes de mayo, junio, julio y agosto.
 * Si el gasto está compartido, cada persona proyecta solo su parte.
 */
export function projectInstallments(
  expenses: Expense[],
  responsables: Responsable[] = []
): FutureInstallmentBucket[] {
  const buckets = new Map<string, FutureInstallmentBucket>();

  for (const exp of expenses) {
    if (exp.installmentNumber === undefined || exp.installmentTotal === undefined) continue;
    const remaining = exp.installmentTotal - exp.installmentNumber;
    if (remaining <= 0) continue;

    const basePeriod = new Date(periodOf(exp) + '-01T12:00:00');

    for (const share of sharesOf(exp, responsables)) {
      if (share.amount === 0) continue;
      for (let i = 1; i <= remaining; i++) {
        const period = format(addMonths(basePeriod, i), 'yyyy-MM');
        const key = `${share.responsable}|${period}`;

        const bucket = buckets.get(key) ?? { responsable: share.responsable, period, totalARS: 0, totalUSD: 0 };
        if (exp.currency === 'ARS') bucket.totalARS += share.amount;
        else bucket.totalUSD += share.amount;
        buckets.set(key, bucket);
      }
    }
  }

  return Array.from(buckets.values()).sort(
    (a, b) => a.period.localeCompare(b.period) || a.responsable.localeCompare(b.responsable)
  );
}
