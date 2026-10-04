import type { Expense, Responsable } from '@/types';
import { getResponsable, periodOf, sharesOf } from '@/lib/personaDebt';
import { projectInstallments } from '@/lib/projectInstallments';
import { isTaxCharge } from '@/lib/taxCharges';

export interface PersonSummaryLine {
  expense: Expense;
  /** Lo que le toca pagar a esta persona de ese gasto (su parte, si está compartido). */
  amount: number;
  /** De quién es el gasto (para "compartido por X"). */
  owner: string;
}

export interface PersonSummary {
  persona: string;
  period: string; // 'yyyy-MM'
  /** Gastos de la persona (si los compartió, con su parte neta). */
  propios: PersonSummaryLine[];
  /** Su parte de gastos de otros que compartieron con ella. */
  compartidosConmigo: PersonSummaryLine[];
  totalARS: number;
  totalUSD: number;
  /** Cuotas que le quedan en los resúmenes siguientes a `period`. */
  cuotasFuturas: { period: string; ARS: number; USD: number }[];
}

/**
 * "Qué tiene que pagar esta persona del resumen `period`": usa la misma
 * repartición (`sharesOf`) que `computePersonaTotal`, así los totales de la
 * pantalla Por persona y de /pagos no pueden divergir. Los impuestos y
 * percepciones del banco no cuentan acá: van aparte (`buildTaxSummary`).
 */
export function buildPersonSummary(
  expenses: Expense[],
  persona: string,
  period: string,
  responsables: Responsable[] = []
): PersonSummary {
  const propios: PersonSummaryLine[] = [];
  const compartidosConmigo: PersonSummaryLine[] = [];
  let totalARS = 0;
  let totalUSD = 0;

  for (const e of expenses) {
    if (periodOf(e) !== period || isTaxCharge(e)) continue;
    const owner = getResponsable(e, responsables);
    for (const share of sharesOf(e, responsables)) {
      if (share.responsable !== persona) continue;
      const line = { expense: e, amount: share.amount, owner };
      if (owner === persona) propios.push(line);
      else compartidosConmigo.push(line);
      if (e.currency === 'ARS') totalARS += share.amount;
      else totalUSD += share.amount;
    }
  }

  const cuotasFuturas = projectInstallments(
    expenses.filter((e) => periodOf(e) <= period),
    responsables
  )
    .filter((b) => b.responsable === persona && b.period > period)
    .map((b) => ({ period: b.period, ARS: b.totalARS, USD: b.totalUSD }));

  return { persona, period, propios, compartidosConmigo, totalARS, totalUSD, cuotasFuturas };
}

/** Personas que aparecen en los gastos de un período (dueños o participantes). */
export function personasInPeriod(expenses: Expense[], period: string, responsables: Responsable[] = []): string[] {
  const set = new Set<string>();
  for (const e of expenses) {
    if (periodOf(e) !== period || isTaxCharge(e)) continue;
    for (const share of sharesOf(e, responsables)) set.add(share.responsable);
  }
  return Array.from(set);
}

/** Resúmenes con gastos, del más nuevo al más viejo. */
export function availablePeriods(expenses: Expense[]): string[] {
  return Array.from(new Set(expenses.map(periodOf))).sort().reverse();
}

export interface TaxSummary {
  lines: Expense[];
  totalARS: number;
  totalUSD: number;
}

/** Impuestos, percepciones e intereses del banco de un resumen, que se muestran aparte. */
export function buildTaxSummary(expenses: Expense[], period: string): TaxSummary {
  const lines = expenses.filter((e) => periodOf(e) === period && isTaxCharge(e));
  const total = (currency: 'ARS' | 'USD') =>
    lines.filter((e) => e.currency === currency).reduce((s, e) => s + e.amount, 0);
  return { lines, totalARS: total('ARS'), totalUSD: total('USD') };
}
