import { describe, it, expect } from 'vitest';
import { isSantanderPdf, parseSantanderPdf } from './santanderPdfParser';

// Estructura copiada de un resumen real de Santander, con comercios y montos inventados.
const TEXT = [
  'Resumen Visa',
  'Perez Juan Cuenta Nº 1234567890',
  'Pedernera 1, CP1406 Sucursal Centro (57)',
  'Cierre Vencimiento Cierre Vencimiento Próximo Próximo',
  '25/09/26 06/10/26 30/10/26 10/11/26 27/11/26 09/12/26',
  'Tarjetas incluidas en el resumen',
  'Terminada en 1111 Terminada en 2222',
  'Pago anterior y devoluciones',
  'Fecha Descripción Monto en pesos Monto en dólares',
  '06/10/26 Su pago en pesos -$ 45.170,00',
  'Saldo del resumen anterior * -$ 74.346,80 U$S 0,00',
  'Movimientos de Juan Perez',
  'Visa crédito terminada en 1111',
  'Fecha Descripción Cuota Comprobante Monto en pesos Monto en dólares',
  '01/10/26 Merpago*almacen 659060 $ 133.881,91',
  'Merpago*muebles 9 de 12 216619 $ 151.554,44',
  '03/10/26 Streaming service 755306 U$S 47,99',
  '04/10/26 Devolucion seguro -$ 39.682,26',
  '100246384571000',
  'Subtotal de Juan Perez $ 245.754,09 U$S 47,99',
  'Copia fiel de carácter informativo 2 de 7',
  'Movimientos de Ana Maria Gomez',
  'Visa crédito terminada en 2222',
  'Fecha Descripción Cuota Comprobante Monto en pesos Monto en dólares',
  '05/10/26 Farmacia centro 03 de 06 111222 $ 20.000,00',
  'Subtotal de Ana Maria Gomez $ 20.000,00',
  'Impuestos, intereses y percepciones',
  'Fecha Descripción Monto en pesos Monto en dólares',
  '30/10/26 Intereses financiacion $ $ 162,80',
  'Db iva $ 21% $ 34,19',
  'Total a pagar $ 380.259,37 U$S 176,34',
  'Mínimo a pagar $ 110.450,00',
  'Términos y condiciones',
].join('\n');

describe('parseSantanderPdf', () => {
  const result = parseSantanderPdf(TEXT);
  const byDesc = (d: string) => result.transactions.find((t) => t.description === d)!;

  it('detects the format even when the text never says "Santander" (Visa statements)', () => {
    expect(isSantanderPdf(TEXT)).toBe(true);
    expect(isSantanderPdf('Banco de la Nación Argentina resumen')).toBe(false);
  });

  it('reads the account holder and the current due-date period', () => {
    expect(result.accountHolder).toBe('Perez Juan');
    expect(result.statementPeriod).toBe('2026-11');
  });

  it('skips the previous payments section', () => {
    expect(result.transactions.some((t) => /Su pago/.test(t.description))).toBe(false);
  });

  it('parses a plain ARS purchase with its comprobante', () => {
    expect(byDesc('Merpago*almacen')).toMatchObject({
      date: '2026-10-01',
      amount: 133881.91,
      currency: 'ARS',
      comprobante: '659060',
      cuotas: '',
      cardLast4: '1111',
      cardholder: 'Juan Perez',
      isAdditional: false,
    });
  });

  it('carries the previous date and splits out the installment text', () => {
    expect(byDesc('Merpago*muebles')).toMatchObject({ date: '2026-10-01', cuotas: '9 de 12', amount: 151554.44 });
  });

  it('parses USD amounts', () => {
    expect(byDesc('Streaming service')).toMatchObject({ currency: 'USD', amount: 47.99, amountUSD: 47.99 });
  });

  it('flags negative amounts as refunds', () => {
    expect(byDesc('Devolucion seguro')).toMatchObject({ isRefund: true, amount: 39682.26 });
  });

  it('marks another person\'s card as additional', () => {
    expect(byDesc('Farmacia centro')).toMatchObject({
      cardLast4: '2222',
      cardholder: 'Ana Maria Gomez',
      isAdditional: true,
      cuotas: '03 de 06',
    });
  });

  it('assigns taxes and interest to the titular card, keeping "$" inside descriptions', () => {
    expect(byDesc('Intereses financiacion $')).toMatchObject({ amount: 162.8, cardLast4: '1111', isAdditional: false });
    expect(byDesc('Db iva $ 21%')).toMatchObject({ amount: 34.19, date: '2026-10-30' });
  });

  it('adds a non-zero previous balance as a titular row dated at the previous due date', () => {
    expect(byDesc('Saldo del resumen anterior')).toMatchObject({
      date: '2026-10-06',
      currency: 'ARS',
      amount: 74346.8,
      isRefund: true,
      cardLast4: '1111',
      isAdditional: false,
    });
    expect(result.transactions.filter((t) => t.description === 'Saldo del resumen anterior')).toHaveLength(1);
  });

  it('stops at "Total a pagar" and ignores lines without amounts', () => {
    expect(result.transactions).toHaveLength(8);
  });
});
