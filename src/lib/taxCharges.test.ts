import { describe, it, expect } from 'vitest';
import { isTaxCharge } from './taxCharges';

describe('isTaxCharge', () => {
  it.each([
    'Db.rg 5617 30% ( 6436084,88 )',
    'Iibb percep-caba 2,00%( 115807,78)',
    'Iva rg 4240 21%( 115807,78)',
    'Db iva $ 21%',
    'Intereses financiacion $',
  ])('recognizes "%s"', (description) => {
    expect(isTaxCharge({ description })).toBe(true);
  });

  it.each(['Merpago*coto', 'Disney plus', 'Seguro de', 'Ivana boutique'])('ignores the purchase "%s"', (description) => {
    expect(isTaxCharge({ description })).toBe(false);
  });
});
