import { describe, it, expect } from 'vitest';
import { splitEqually } from './splitEqually';

describe('splitEqually', () => {
  it('splits between the owner and one participant in halves', () => {
    expect(splitEqually(1000, ['Maru'])).toEqual([{ responsable: 'Maru', amount: 500 }]);
  });

  it('rounds participant shares down to cents, leaving the remainder with the owner', () => {
    const result = splitEqually(1000, ['Maru', 'Bren']);
    expect(result).toEqual([
      { responsable: 'Maru', amount: 333.33 },
      { responsable: 'Bren', amount: 333.33 },
    ]);
    const ownerShare = 1000 - result.reduce((s, p) => s + p.amount, 0);
    expect(ownerShare).toBeCloseTo(333.34, 2);
  });

  it('returns no participants when nobody is selected', () => {
    expect(splitEqually(1000, [])).toEqual([]);
  });

  it('ignores duplicates and blank names', () => {
    expect(splitEqually(900, ['Maru', 'Maru', ' '])).toEqual([{ responsable: 'Maru', amount: 450 }]);
  });
});
