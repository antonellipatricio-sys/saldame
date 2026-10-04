import { addMonths, format } from 'date-fns';
import type { Expense, Responsable } from '@/types';

/** Titular de las tarjetas: a quien queda un gasto que nadie más tiene asignado. */
export const TITULAR = 'Patricio';

export const PATRICIO_CARDS = ['1204', '1884'];
export const CARD_OWNER: Record<string, string> = {}; // sin mapeo automático; se deduce por campo responsable

/**
 * Deduce el responsable de un gasto si el campo no está seteado explícitamente:
 * primero por la tarjeta (`Responsable.cards`, ej. un adicional), si no por el titular.
 */
export function getResponsable(e: Expense, responsables: Responsable[] = []): string {
  if (e.responsable) return e.responsable;
  const cardOwner = responsables.find((r) => e.cardLast4 && r.cards?.includes(e.cardLast4));
  if (cardOwner) return cardOwner.name;
  const owner = CARD_OWNER[e.cardLast4 ?? ''];
  if (owner) return owner;
  if (PATRICIO_CARDS.includes(e.cardLast4 ?? '')) return TITULAR;
  return e.cardholder ?? TITULAR;
}

/**
 * Período ('yyyy-MM') del resumen en el que cae un gasto. Los gastos
 * importados lo traen en `statementPeriod`; para los viejos (o cargados a
 * mano) se asume el resumen del mes siguiente a la compra, que es lo normal
 * en una tarjeta de crédito.
 */
export function periodOf(e: Expense): string {
  return e.statementPeriod ?? format(addMonths(new Date(e.date), 1), 'yyyy-MM');
}

export interface ExpenseShare {
  responsable: string;
  amount: number;
}

/**
 * Cómo se reparte un gasto entre personas: cada participante de `sharedWith`
 * paga su parte y el responsable paga el resto. Sin `sharedWith`, todo es
 * del responsable. La suma de las partes siempre es `e.amount`.
 */
export function sharesOf(e: Expense, responsables: Responsable[] = []): ExpenseShare[] {
  const owner = getResponsable(e, responsables);
  const participants = (e.sharedWith ?? []).filter((p) => p.responsable && p.responsable !== owner);
  const sharedTotal = participants.reduce((s, p) => s + p.amount, 0);
  return [
    { responsable: owner, amount: e.amount - sharedTotal },
    ...participants.map((p) => ({ responsable: p.responsable, amount: p.amount })),
  ];
}

/**
 * Total neto que le corresponde pagar a una persona sobre un conjunto de
 * gastos ya filtrado (ej: por período): sus gastos, menos lo que comparte con
 * otros, más su parte de los gastos que otros comparten con ella. Es la misma
 * fórmula que usa `buildPersonSummary` y el rollup público (`computePayables`).
 */
export function computePersonaTotal(
  expenses: Expense[],
  persona: string,
  responsables: Responsable[] = []
): { totalARS: number; totalUSD: number } {
  let totalARS = 0;
  let totalUSD = 0;
  for (const e of expenses) {
    for (const share of sharesOf(e, responsables)) {
      if (share.responsable !== persona) continue;
      if (e.currency === 'ARS') totalARS += share.amount;
      else totalUSD += share.amount;
    }
  }
  return { totalARS, totalUSD };
}
