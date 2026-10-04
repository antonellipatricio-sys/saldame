import { describe, it, expect } from 'vitest';
import { computePayables } from './computePayables';
import type { Expense, Statement, Responsable } from '@/types';

const NOW = new Date('2026-07-04T12:00:00');

const responsables: Responsable[] = [
  { id: 'resp-patricio', name: 'Patricio', emoji: '🧔' },
  { id: 'resp-maru', name: 'Maru', emoji: '👩' },
];

function makeExpense(overrides: Partial<Expense>): Expense {
  return {
    id: 'e1',
    amount: 1000,
    currency: 'ARS',
    category: 'Otros',
    description: 'CARREFOUR PALERMO — compra secreta',
    notes: 'nota privada que jamas deberia salir a un doc publico',
    date: new Date('2026-07-01T12:00:00'),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeStatement(overrides: Partial<Statement>): Statement {
  return {
    id: 's1',
    cardLast4: '1204',
    responsableId: 'resp-maru',
    responsable: 'Maru',
    responsableEmoji: '👩',
    period: '2026-07',
    totalToPay: 5000,
    currency: 'ARS',
    dueDate: new Date('2026-07-15T12:00:00'),
    status: 'pending',
    source: 'manual',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('computePayables', () => {
  it('creates one Payable per known responsable, even with no data', () => {
    const result = computePayables([], [], responsables, NOW);
    expect(result.map((p) => p.responsableId)).toEqual(['resp-patricio', 'resp-maru']);
    expect(result[0].currentMonthTotal).toEqual({ ARS: 0, USD: 0 });
    expect(result[0].futureInstallments).toEqual([]);
    expect(result[0].ownedStatements).toEqual([]);
  });

  it('computes currentMonthTotal using the same formula as computePersonaTotal', () => {
    const expense = makeExpense({ responsable: 'Maru', amount: 1500, statementPeriod: '2026-07' });
    const result = computePayables([expense], [], responsables, NOW);
    const maru = result.find((p) => p.responsableId === 'resp-maru')!;
    expect(maru.currentPeriod).toBe('2026-07');
    expect(maru.currentMonthTotal).toEqual({ ARS: 1500, USD: 0 });
  });

  it('uses the latest imported statement period, not the calendar month', () => {
    const old = makeExpense({ id: 'a', responsable: 'Maru', amount: 1500, statementPeriod: '2026-07' });
    const latest = makeExpense({ id: 'b', responsable: 'Maru', amount: 200, statementPeriod: '2026-08' });
    const result = computePayables([old, latest], [], responsables, NOW);
    const maru = result.find((p) => p.responsableId === 'resp-maru')!;
    expect(maru.currentPeriod).toBe('2026-08');
    expect(maru.currentMonthTotal).toEqual({ ARS: 200, USD: 0 });
  });

  it('falls back to the calendar month when no expense has a statementPeriod', () => {
    // Compra de junio sin statementPeriod → cae en el resumen de julio (= NOW).
    const expense = makeExpense({ responsable: 'Maru', amount: 1500, date: new Date('2026-06-10T12:00:00') });
    const result = computePayables([expense], [], responsables, NOW);
    const maru = result.find((p) => p.responsableId === 'resp-maru')!;
    expect(maru.currentPeriod).toBe('2026-07');
    expect(maru.currentMonthTotal).toEqual({ ARS: 1500, USD: 0 });
  });

  it('projects future installments after the current period per responsable', () => {
    const expense = makeExpense({
      responsable: 'Maru',
      amount: 1000,
      statementPeriod: '2026-07',
      installmentNumber: 2,
      installmentTotal: 4,
    });
    const result = computePayables([expense], [], responsables, NOW);
    const maru = result.find((p) => p.responsableId === 'resp-maru')!;
    expect(maru.futureInstallments).toEqual([
      { period: '2026-08', ARS: 1000, USD: 0 },
      { period: '2026-09', ARS: 1000, USD: 0 },
    ]);
  });

  it('attaches owned statements matched by responsableId', () => {
    const statement = makeStatement({ responsableId: 'resp-maru' });
    const result = computePayables([], [statement], responsables, NOW);
    const maru = result.find((p) => p.responsableId === 'resp-maru')!;
    expect(maru.ownedStatements).toEqual([
      {
        cardLast4: '1204',
        totalToPay: 5000,
        currency: 'ARS',
        dueDate: statement.dueDate,
        minimumPayment: undefined,
        status: 'pending',
      },
    ]);
  });

  it('never includes expense descriptions, notes, or any itemized detail in the output', () => {
    const expense = makeExpense({ responsable: 'Maru', installmentNumber: 1, installmentTotal: 3 });
    const statement = makeStatement({ responsableId: 'resp-maru' });
    const result = computePayables([expense], [statement], responsables, NOW);
    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain('CARREFOUR');
    expect(serialized).not.toContain('nota privada');
    expect(serialized).not.toContain('description');
    expect(serialized).not.toContain('notes');

    // Whitelist check: every Payable has exactly these keys, nothing more.
    const maru = result.find((p) => p.responsableId === 'resp-maru')!;
    expect(Object.keys(maru).sort()).toEqual(
      ['responsableId', 'responsable', 'emoji', 'currentPeriod', 'currentMonthTotal', 'futureInstallments', 'ownedStatements', 'updatedAt'].sort()
    );
    expect(Object.keys(maru.ownedStatements[0]).sort()).toEqual(
      ['cardLast4', 'totalToPay', 'currency', 'dueDate', 'minimumPayment', 'status'].sort()
    );
  });
});
