import { format } from 'date-fns';
import type { Expense, Statement, Responsable, Payable } from '@/types';
import { computePersonaTotal } from '@/lib/personaDebt';
import { projectInstallments } from '@/lib/projectInstallments';

/**
 * Calcula el rollup público (`Payable`) de cada responsable conocido, a
 * partir de los datos privados ya cargados por el cliente autenticado.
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
  const currentPeriod = format(now, 'yyyy-MM');
  const currentMonthExpenses = expenses.filter((e) => format(new Date(e.date), 'yyyy-MM') === currentPeriod);
  const future = projectInstallments(expenses);

  return responsables.map((r) => {
    const { totalARS, totalUSD } = computePersonaTotal(currentMonthExpenses, r.name);

    const futureInstallments = future
      .filter((b) => b.responsable === r.name)
      .map((b) => ({ period: b.period, ARS: b.totalARS, USD: b.totalUSD }));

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
      currentMonthTotal: { ARS: totalARS, USD: totalUSD },
      futureInstallments,
      ownedStatements,
      updatedAt: now,
    };
  });
}
