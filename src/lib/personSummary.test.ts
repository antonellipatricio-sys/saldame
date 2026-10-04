import { describe, it, expect } from 'vitest';
import { buildPersonSummary, buildTaxSummary, personasInPeriod } from './personSummary';
import type { Expense } from '@/types';

function makeExpense(overrides: Partial<Expense>): Expense {
  return {
    id: 'e1',
    amount: 1000,
    currency: 'ARS',
    category: 'Otros',
    description: 'Test',
    date: new Date('2026-09-15T12:00:00'),
    statementPeriod: '2026-10',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('buildPersonSummary', () => {
  it('includes only expenses of the requested statement period', () => {
    const inPeriod = makeExpense({ id: 'a', responsable: 'Maru', amount: 1000 });
    const otherPeriod = makeExpense({ id: 'b', responsable: 'Maru', amount: 500, statementPeriod: '2026-09' });

    const summary = buildPersonSummary([inPeriod, otherPeriod], 'Maru', '2026-10');

    expect(summary.propios.map((l) => l.expense.id)).toEqual(['a']);
    expect(summary.totalARS).toBe(1000);
  });

  it('splits a shared expense: owner keeps the net, participant gets their part', () => {
    const shared = makeExpense({
      responsable: 'Patricio',
      amount: 900,
      sharedWith: [{ responsable: 'Maru', amount: 300 }],
    });

    const patricio = buildPersonSummary([shared], 'Patricio', '2026-10');
    const maru = buildPersonSummary([shared], 'Maru', '2026-10');

    expect(patricio.totalARS).toBe(600);
    expect(patricio.propios[0].amount).toBe(600);
    expect(maru.totalARS).toBe(300);
    expect(maru.compartidosConmigo).toEqual([{ expense: shared, amount: 300, owner: 'Patricio' }]);
  });

  it('assigns an additional card expense to its owner via Responsable.cards', () => {
    const adicional = makeExpense({ responsable: undefined, cardLast4: '8337', amount: 700 });
    const summary = buildPersonSummary([adicional], 'Bren', '2026-10', [
      { id: 'resp-bren', name: 'Bren', emoji: '👧', cards: ['8337'] },
    ]);
    expect(summary.totalARS).toBe(700);
  });

  it('lists pending installments in the following periods, not past ones', () => {
    const cuotas = makeExpense({ responsable: 'Maru', amount: 100, installmentNumber: 2, installmentTotal: 4 });
    const later = makeExpense({
      id: 'later',
      responsable: 'Maru',
      amount: 999,
      statementPeriod: '2026-12',
      installmentNumber: 1,
      installmentTotal: 2,
    });

    const summary = buildPersonSummary([cuotas, later], 'Maru', '2026-10');

    // `later` todavía no se importó desde el punto de vista de octubre: no cuenta.
    expect(summary.cuotasFuturas).toEqual([
      { period: '2026-11', ARS: 100, USD: 0 },
      { period: '2026-12', ARS: 100, USD: 0 },
    ]);
  });

  it('totals of all personas add up to the statement total', () => {
    const a = makeExpense({ id: 'a', responsable: 'Patricio', amount: 1000, sharedWith: [{ responsable: 'Maru', amount: 333.33 }, { responsable: 'Bren', amount: 333.33 }] });
    const b = makeExpense({ id: 'b', responsable: 'Bren', amount: 250 });
    const expenses = [a, b];

    const total = personasInPeriod(expenses, '2026-10')
      .map((p) => buildPersonSummary(expenses, p, '2026-10').totalARS)
      .reduce((s, t) => s + t, 0);

    expect(total).toBeCloseTo(1250, 2);
  });

  it('leaves bank taxes out of the persona total and reports them apart', () => {
    const compra = makeExpense({ id: 'a', responsable: 'Patricio', amount: 1000 });
    const percepcion = makeExpense({ id: 'b', responsable: 'Patricio', amount: 300, description: 'Db.rg 5617 30% ( 1000,00 )' });
    const expenses = [compra, percepcion];

    expect(buildPersonSummary(expenses, 'Patricio', '2026-10').totalARS).toBe(1000);
    expect(buildTaxSummary(expenses, '2026-10')).toEqual({ lines: [percepcion], totalARS: 300, totalUSD: 0 });
  });
});
