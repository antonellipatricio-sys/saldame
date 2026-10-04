import { describe, it, expect } from 'vitest';
import { projectInstallments } from './projectInstallments';
import type { Expense } from '@/types';

function makeExpense(overrides: Partial<Expense>): Expense {
  return {
    id: 'e1',
    amount: 1000,
    currency: 'ARS',
    category: 'Otros',
    description: 'Test',
    date: new Date('2026-03-15T12:00:00'),
    responsable: 'Maru',
    statementPeriod: '2026-03',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('projectInstallments', () => {
  it('projects the remaining installments of a "2 de 6" purchase into the following months', () => {
    const expense = makeExpense({ installmentNumber: 2, installmentTotal: 6 });

    const result = projectInstallments([expense]);

    expect(result.map((b) => b.period)).toEqual(['2026-04', '2026-05', '2026-06', '2026-07']);
    for (const bucket of result) {
      expect(bucket.responsable).toBe('Maru');
      expect(bucket.totalARS).toBe(1000);
      expect(bucket.totalUSD).toBe(0);
    }
  });

  it('correctly rolls over the year boundary', () => {
    const expense = makeExpense({
      date: new Date('2026-10-10T12:00:00'),
      statementPeriod: '2026-11',
      installmentNumber: 10,
      installmentTotal: 12,
      amount: 500,
    });

    const result = projectInstallments([expense]);

    expect(result.map((b) => b.period)).toEqual(['2026-12', '2027-01']);
  });

  it('excludes expenses without installment fields', () => {
    const expense = makeExpense({ installmentNumber: undefined, installmentTotal: undefined });
    expect(projectInstallments([expense])).toEqual([]);
  });

  it('excludes expenses whose installments are already fully paid off', () => {
    const expense = makeExpense({ installmentNumber: 6, installmentTotal: 6 });
    expect(projectInstallments([expense])).toEqual([]);
  });

  it('aggregates multiple expenses landing in the same responsable+period bucket', () => {
    const a = makeExpense({ id: 'a', installmentNumber: 5, installmentTotal: 6, amount: 1000 });
    const b = makeExpense({ id: 'b', installmentNumber: 5, installmentTotal: 6, amount: 2000 });

    const result = projectInstallments([a, b]);

    expect(result).toEqual([{ responsable: 'Maru', period: '2026-04', totalARS: 3000, totalUSD: 0 }]);
  });

  it('tracks ARS and USD totals separately within the same bucket', () => {
    const ars = makeExpense({ id: 'a', installmentNumber: 5, installmentTotal: 6, amount: 1000, currency: 'ARS' });
    const usd = makeExpense({ id: 'b', installmentNumber: 5, installmentTotal: 6, amount: 12, currency: 'USD' });

    const result = projectInstallments([ars, usd]);

    expect(result).toEqual([{ responsable: 'Maru', period: '2026-04', totalARS: 1000, totalUSD: 12 }]);
  });

  it('defaults to "Patricio" when responsable is not set', () => {
    const expense = makeExpense({ responsable: undefined, installmentNumber: 5, installmentTotal: 6 });
    const result = projectInstallments([expense]);
    expect(result[0].responsable).toBe('Patricio');
  });

  it('projects from the purchase month + 1 when the expense has no statementPeriod', () => {
    const expense = makeExpense({ statementPeriod: undefined, installmentNumber: 5, installmentTotal: 6 });
    // Compra 2026-03-15 → resumen 2026-04 → la cuota 6 cae en 2026-05.
    expect(projectInstallments([expense]).map((b) => b.period)).toEqual(['2026-05']);
  });

  it('projects each person only their share of a shared installment purchase', () => {
    const expense = makeExpense({
      responsable: 'Patricio',
      amount: 900,
      installmentNumber: 5,
      installmentTotal: 6,
      sharedWith: [{ responsable: 'Maru', amount: 300 }],
    });

    expect(projectInstallments([expense])).toEqual([
      { responsable: 'Maru', period: '2026-04', totalARS: 300, totalUSD: 0 },
      { responsable: 'Patricio', period: '2026-04', totalARS: 600, totalUSD: 0 },
    ]);
  });

  it('uses the card owner from responsables when responsable is unset', () => {
    const expense = makeExpense({ responsable: undefined, cardLast4: '8337', installmentNumber: 5, installmentTotal: 6 });
    const result = projectInstallments([expense], [{ id: 'resp-bren', name: 'Bren', emoji: '👧', cards: ['8337'] }]);
    expect(result[0].responsable).toBe('Bren');
  });
});
