import { format } from 'date-fns';
import type { Expense, Statement, Responsable, Payable } from '@/types';
import { buildPersonSummary } from '@/lib/personSummary';

/** Período del último resumen importado, o undefined si ninguno trae `statementPeriod`. */
export function latestStatementPeriod(expenses: Expense[]): string | undefined {
  let latest: string | undefined;
  for (const e of expenses) {
    if (e.statementPeriod && (!latest || e.statementPeriod > latest)) latest = e.statementPeriod;
  }
  return latest;
}

/**
 * Calcula el rollup público (`Payable`) de cada responsable conocido, a
 * partir de los datos privados ya cargados por el cliente autenticado.
 * El período es el del último resumen importado, con los mismos totales que
 * muestra la pantalla Por persona (`buildPersonSummary`).
 *
 * Invariante de privacidad: el resultado NUNCA incluye `description`,
 * `notes`, ni ningún array de `Expense` — solo sumas y fechas. Construido
 * campo a campo (nunca `...spread` de Expense/Statement) para que agregar
 * un campo sensible a esos tipos en el futuro no pueda filtrarse acá sin
 * tocar este archivo explícitamente.
 */
export function computePayables(
  expenses: Expense[],
  statements: Statement[],
  responsables: Responsable[],
  now: Date = new Date()
): Payable[] {
  const currentPeriod = latestStatementPeriod(expenses) ?? format(now, 'yyyy-MM');

  return responsables.map((r) => {
    const summary = buildPersonSummary(expenses, r.name, currentPeriod, responsables);

    const ownedStatements = statements
      .filter((s) => s.responsableId === r.id)
      .map((s) => ({
        cardLast4: s.cardLast4,
        totalToPay: s.totalToPay,
        currency: s.currency,
        dueDate: s.dueDate,
        minimumPayment: s.minimumPayment,
        status: s.status,
      }));

    return {
      responsableId: r.id,
      responsable: r.name,
      emoji: r.emoji,
      currentPeriod,
      currentMonthTotal: { ARS: summary.totalARS, USD: summary.totalUSD },
      futureInstallments: summary.cuotasFuturas.map((c) => ({ period: c.period, ARS: c.ARS, USD: c.USD })),
      ownedStatements,
      updatedAt: now,
    };
  });
}
