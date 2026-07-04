import { addMonths, format } from 'date-fns';
import type { Expense } from '@/types';

export interface FutureInstallmentBucket {
  responsable: string;
  period: string; // 'yyyy-MM'
  totalARS: number;
  totalUSD: number;
}

/**
 * Proyecta las cuotas que todavía faltan pagar de cada gasto en cuotas
 * (installmentNumber < installmentTotal), agrupadas por responsable y por
 * el período futuro ('yyyy-MM') en que cada cuota va a caer.
 *
 * Ej: un gasto de $1000 en marzo con "2 de 6" todavía tiene 4 cuotas
 * pendientes (3,4,5,6), que caen en abril, mayo, junio y julio.
 */
export function projectInstallments(expenses: Expense[]): FutureInstallmentBucket[] {
  const buckets = new Map<string, FutureInstallmentBucket>();

  for (const exp of expenses) {
    if (exp.installmentNumber === undefined || exp.installmentTotal === undefined) continue;
    const remaining = exp.installmentTotal - exp.installmentNumber;
    if (remaining <= 0) continue;

    const responsable = exp.responsable ?? 'Patricio';

    for (let i = 1; i <= remaining; i++) {
      const period = format(addMonths(new Date(exp.date), i), 'yyyy-MM');
      const key = `${responsable}|${period}`;

      const existing = buckets.get(key);
      if (existing) {
        if (exp.currency === 'ARS') existing.totalARS += exp.amount;
        else existing.totalUSD += exp.amount;
      } else {
        buckets.set(key, {
          responsable,
          period,
          totalARS: exp.currency === 'ARS' ? exp.amount : 0,
          totalUSD: exp.currency === 'USD' ? exp.amount : 0,
        });
      }
    }
  }

  return Array.from(buckets.values()).sort(
    (a, b) => a.period.localeCompare(b.period) || a.responsable.localeCompare(b.responsable)
  );
}
