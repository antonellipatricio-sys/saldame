import { describe, it, expect } from 'vitest';
import { computePersonaTotal, getResponsable } from './personaDebt';
import type { Expense } from '@/types';

function makeExpense(overrides: Partial<Expense>): Expense {
  return {
    id: 'e1',
    amount: 1000,
    currency: 'ARS',
    category: 'Otros',
    description: 'Test',
    date: new Date('2026-03-15T12:00:00'),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('getResponsable', () => {
  it('uses the explicit responsable field when set', () => {
    expect(getResponsable(makeExpense({ responsable: 'Maru' }))).toBe('Maru');
  });

  it('falls back to the owner of an additional card', () => {
    const responsables = [{ id: 'resp-bren', name: 'Bren', emoji: '👧', cards: ['8337'] }];
    expect(getResponsable(makeExpense({ responsable: undefined, cardLast4: '8337' }), responsables)).toBe('Bren');
  });

  it('falls back to the titular for cards nobody owns', () => {
    expect(getResponsable(makeExpense({ responsable: undefined, cardLast4: '1204', cardholder: 'Patricio Hernan Antonelli' }))).toBe('Patricio');
  });

  it('falls back to Patricio when nothing at all is set', () => {
    expect(getResponsable(makeExpense({ responsable: undefined, cardLast4: undefined, cardholder: undefined }))).toBe('Patricio');
  });
});

describe('computePersonaTotal', () => {
  it('sums a directly-assigned expense for its responsable', () => {
    const expense = makeExpense({ responsable: 'Maru', amount: 1000 });
    expect(computePersonaTotal([expense], 'Maru')).toEqual({ totalARS: 1000, totalUSD: 0 });
  });

  it('adds the shared portion to the participant, and nets it out of the payer', () => {
    const expense = makeExpense({
      responsable: 'Patricio',
      amount: 1000,
      sharedWith: [{ responsable: 'Maru', amount: 400 }],
    });

    expect(computePersonaTotal([expense], 'Maru')).toEqual({ totalARS: 400, totalUSD: 0 });
    expect(computePersonaTotal([expense], 'Patricio')).toEqual({ totalARS: 600, totalUSD: 0 });
  });

  it('tracks ARS and USD separately', () => {
    const ars = makeExpense({ id: 'a', responsable: 'Maru', amount: 1000, currency: 'ARS' });
    const usd = makeExpense({ id: 'b', responsable: 'Maru', amount: 50, currency: 'USD' });
    expect(computePersonaTotal([ars, usd], 'Maru')).toEqual({ totalARS: 1000, totalUSD: 50 });
  });

  it('returns zero for a persona with no matching expenses', () => {
    const expense = makeExpense({ responsable: 'Patricio' });
    expect(computePersonaTotal([expense], 'Maru')).toEqual({ totalARS: 0, totalUSD: 0 });
  });
});
