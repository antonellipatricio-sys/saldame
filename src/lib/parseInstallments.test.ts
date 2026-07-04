import { describe, it, expect } from 'vitest';
import { parseInstallments } from './parseInstallments';

describe('parseInstallments', () => {
  it('parses the "N de M" format used by pdfParser/mercadoPagoParser', () => {
    expect(parseInstallments('2 de 6')).toEqual({ installmentNumber: 2, installmentTotal: 6 });
    expect(parseInstallments('3 de 9')).toEqual({ installmentNumber: 3, installmentTotal: 9 });
  });

  it('parses the "N/M" format used by Santander', () => {
    expect(parseInstallments('4/12')).toEqual({ installmentNumber: 4, installmentTotal: 12 });
  });

  it('tolerates spaces around the slash', () => {
    expect(parseInstallments('4 / 12')).toEqual({ installmentNumber: 4, installmentTotal: 12 });
  });

  it('returns undefined for a single cash payment ("1/1" or "1 de 1")', () => {
    expect(parseInstallments('1/1')).toBeUndefined();
    expect(parseInstallments('1 de 1')).toBeUndefined();
  });

  it('returns undefined for empty, whitespace-only or missing input', () => {
    expect(parseInstallments('')).toBeUndefined();
    expect(parseInstallments('   ')).toBeUndefined();
    expect(parseInstallments(undefined)).toBeUndefined();
  });

  it('returns undefined for unrecognized text', () => {
    expect(parseInstallments('cuota única')).toBeUndefined();
  });
});
