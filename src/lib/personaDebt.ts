import type { Expense } from '@/types';

export const PATRICIO_CARDS = ['1204', '1884'];
export const CARD_OWNER: Record<string, string> = {}; // sin mapeo automático; se deduce por campo responsable

/** Deduce el responsable de un gasto si el campo no está seteado explícitamente. */
export function getResponsable(e: Expense): string {
  if (e.responsable) return e.responsable;
  const owner = CARD_OWNER[e.cardLast4 ?? ''];
  if (owner) return owner;
  if (PATRICIO_CARDS.includes(e.cardLast4 ?? '')) return 'Patricio';
  return e.cardholder ?? 'Patricio';
}

function sum(exps: Expense[], currency: 'ARS' | 'USD'): number {
  return exps.filter((e) => e.currency === currency).reduce((s, e) => s + e.amount, 0);
}

/**
 * Total neto que le corresponde pagar a una persona sobre un conjunto de
 * gastos ya filtrado (ej: por período). Es la misma fórmula que usa el
 * header de cada persona en DebtDashboard, extraída acá para que el rollup
 * público (`computePayables`) no pueda divergir de lo que ese header muestra:
 * consumos propios + en tarjeta de Patricio + otros asignados + porción de
 * gastos compartidos - lo que otros le van a devolver de gastos que ella
 * dividió.
 */
export function computePersonaTotal(
  expenses: Expense[],
  persona: string
): { totalARS: number; totalUSD: number } {
  const ownCards = Object.entries(CARD_OWNER)
    .filter(([, owner]) => owner === persona)
    .map(([last4]) => last4);

  const propios = expenses.filter(
    (e) => ownCards.length > 0 && ownCards.includes(e.cardLast4 ?? '') && getResponsable(e) === persona
  );
  const enPatricio = expenses.filter(
    (e) => PATRICIO_CARDS.includes(e.cardLast4 ?? '') && getResponsable(e) === persona
  );
  const otrosTitulares = expenses.filter(
    (e) =>
      !ownCards.includes(e.cardLast4 ?? '') &&
      !PATRICIO_CARDS.includes(e.cardLast4 ?? '') &&
      getResponsable(e) === persona
  );

  let sharedARS = 0;
  let sharedUSD = 0;
  for (const e of expenses) {
    if (getResponsable(e) === persona) continue;
    for (const p of e.sharedWith ?? []) {
      if (p.responsable !== persona) continue;
      if (e.currency === 'ARS') sharedARS += p.amount;
      else sharedUSD += p.amount;
    }
  }

  let splitDeductionARS = 0;
  let splitDeductionUSD = 0;
  for (const e of expenses) {
    if (getResponsable(e) !== persona || (e.sharedWith ?? []).length === 0) continue;
    const sharedTotal = e.sharedWith!.reduce((s, p) => s + p.amount, 0);
    if (e.currency === 'ARS') splitDeductionARS += sharedTotal;
    else splitDeductionUSD += sharedTotal;
  }

  const totalARS =
    sum(propios, 'ARS') + sum(enPatricio, 'ARS') + sum(otrosTitulares, 'ARS') + sharedARS - splitDeductionARS;
  const totalUSD =
    sum(propios, 'USD') + sum(enPatricio, 'USD') + sum(otrosTitulares, 'USD') + sharedUSD - splitDeductionUSD;

  return { totalARS, totalUSD };
}
