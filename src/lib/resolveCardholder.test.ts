import { describe, it, expect } from 'vitest';
import { resolveCardholder } from './resolveCardholder';
import type { Responsable } from '@/types';

const responsables: Responsable[] = [
  { id: 'resp-patricio', name: 'Patricio', emoji: '🧔', aliases: ['patricio', 'pato', 'p. antonelli'] },
  { id: 'resp-maru', name: 'Maru', emoji: '👩', aliases: ['mariana', 'maru', 'm. antonelli'] },
  { id: 'resp-bren', name: 'Bren', emoji: '👧', aliases: ['brenda', 'bren'] },
  { id: 'resp-mica', name: 'Mica', emoji: '💁', aliases: ['micaela', 'mica', 'm. boggio'] },
];

describe('resolveCardholder', () => {
  it('matches by exact name, case-insensitive', () => {
    expect(resolveCardholder('maru', responsables)).toBe('Maru');
  });

  it('matches a full cardholder name via alias', () => {
    expect(resolveCardholder('Mariana Antonelli', responsables)).toBe('Maru');
  });

  it('matches via alias case-insensitively', () => {
    expect(resolveCardholder('BRENDA DIAZ', responsables)).toBe('Bren');
  });

  it('matches an alias containing punctuation', () => {
    expect(resolveCardholder('P. Antonelli', responsables)).toBe('Patricio');
  });

  it('does not match an alias that only appears inside a longer, unrelated word', () => {
    const onlyMica: Responsable[] = [{ id: 'resp-mica', name: 'Mica', emoji: '💁', aliases: ['mica'] }];
    expect(resolveCardholder('AMERICANO SA', onlyMica)).toBeUndefined();
  });

  it('returns undefined when nothing matches', () => {
    expect(resolveCardholder('Juan Perez', responsables)).toBeUndefined();
  });
});
