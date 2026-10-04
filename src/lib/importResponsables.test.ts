import { describe, it, expect } from 'vitest';
import { planCardResponsables, defaultStatementPeriod } from './importResponsables';
import type { Responsable } from '@/types';

const responsables: Responsable[] = [
  { id: 'resp-patricio', name: 'Patricio', emoji: '🧔', aliases: ['patricio', 'pato'] },
  { id: 'resp-mica', name: 'Mica', emoji: '💁', aliases: ['micaela', 'mica'] },
];

describe('planCardResponsables', () => {
  it('maps the titular card by alias without changes', () => {
    const plan = planCardResponsables(
      [{ cardLast4: '1204', cardholder: 'Patricio Hernan Antonelli', isAdditional: false }],
      responsables
    );
    expect(plan).toEqual({ nameByCard: { '1204': 'Patricio' }, toCreate: [], toUpdate: [] });
  });

  it('maps a known additional by alias and remembers its card', () => {
    const plan = planCardResponsables(
      [{ cardLast4: '8337', cardholder: 'Micaela Belen Boggio Diaz', isAdditional: true }],
      responsables
    );
    expect(plan.nameByCard).toEqual({ '8337': 'Mica' });
    expect(plan.toUpdate).toEqual([{ id: 'resp-mica', aliases: ['micaela', 'mica'], cards: ['8337'] }]);
  });

  it('creates an unknown additional with first name, full-name alias and card', () => {
    const plan = planCardResponsables(
      [{ cardLast4: '5555', cardholder: 'JUAN CARLOS PEREZ', isAdditional: true }],
      responsables
    );
    expect(plan.nameByCard).toEqual({ '5555': 'Juan' });
    expect(plan.toCreate).toEqual([
      { id: 'resp-juan-5555', name: 'Juan', emoji: '🧑', aliases: ['juan carlos perez'], cards: ['5555'] },
    ]);
    expect(plan.toUpdate).toEqual([]);
  });

  it('prefers a card already registered to someone over the printed name', () => {
    const withCard: Responsable[] = [...responsables, { id: 'resp-bren', name: 'Bren', emoji: '👧', cards: ['3946'] }];
    const plan = planCardResponsables(
      [{ cardLast4: '3946', cardholder: 'Otro Nombre', isAdditional: true }],
      withCard
    );
    expect(plan).toEqual({ nameByCard: { '3946': 'Bren' }, toCreate: [], toUpdate: [] });
  });

  it('handles each card once even if it appears in many rows', () => {
    const row = { cardLast4: '5555', cardholder: 'Juan Perez', isAdditional: true };
    const plan = planCardResponsables([row, row, row], responsables);
    expect(plan.toCreate).toHaveLength(1);
  });
});

describe('defaultStatementPeriod', () => {
  it('uses the month after the latest purchase', () => {
    expect(defaultStatementPeriod(['2026-08-03', '2026-09-24', '2026-09-01'])).toBe('2026-10');
  });

  it('rolls over the year', () => {
    expect(defaultStatementPeriod(['2026-12-20'])).toBe('2027-01');
  });
});
