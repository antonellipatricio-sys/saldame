/**
 * Parser del resumen PDF de tarjetas Santander (Visa / American Express),
 * sobre el texto que devuelve `extractTextFromPDF` (una línea por renglón).
 *
 * Estructura del PDF:
 *   Antonelli Patricio Cuenta Nº 1205338453            ← titular de la cuenta
 *   30/07/26 10/08/26 27/08/26 07/09/26 01/10/26 13/10/26
 *     (cierre ant. · vto. ant. · cierre actual · VTO. ACTUAL · próx. cierre · próx. vto.)
 *   Pago anterior y devoluciones …                     ← se ignora, salvo:
 *   Saldo del resumen anterior * -$ 74.346,80 U$S 0,00 ← saldo a favor/en contra del titular
 *   Movimientos de Patricio Antonelli                  ← dueño de la tarjeta
 *   American Express crédito terminada en 0616         ← tarjeta
 *   31/07/26 Merpago*coto 659060 $ 133.881,91          ← consumo
 *   Merpago*erexit 9 de 9 216619 $ 151.554,44          ← sin fecha: usa la anterior
 *   Subtotal de Patricio Antonelli …
 *   Impuestos, intereses y percepciones                ← cargos del titular
 *   Total a pagar …                                    ← fin
 */
import type { SantanderTransaction } from '@/lib/santanderParser';

export interface SantanderPdfResult {
  accountHolder: string;
  /** Período ('yyyy-MM') del vencimiento actual, si se encontró. */
  statementPeriod?: string;
  transactions: SantanderTransaction[];
}

/**
 * Se reconoce por la estructura y no por el nombre del banco: el resumen de
 * la Visa no menciona "Santander" en ningún lado (el de Amex sí).
 */
export function isSantanderPdf(text: string): boolean {
  return (
    /Tarjetas incluidas en el resumen/i.test(text) &&
    /Movimientos de /i.test(text) &&
    /terminada en \d{4}/i.test(text)
  );
}

const DATE_RE = /^(\d{2})\/(\d{2})\/(\d{2})\b\s*/;
const ARS_END_RE = /\s*(-?)\$\s*([\d.]+,\d{2})$/;
const USD_END_RE = /\s*(-?)U\$S\s*([\d.]+,\d{2})$/;
const CUOTA_END_RE = /\s+(\d{1,2}\s+de\s+\d{1,2})$/i;
const COMPROBANTE_END_RE = /\s+(\d{6})$/;

function toIsoDate(dd: string, mm: string, yy: string): string {
  return `20${yy}-${mm}-${dd}`;
}

function parseNumber(s: string): number {
  return parseFloat(s.replace(/\./g, '').replace(',', '.'));
}

/** Mismas palabras sin importar el orden: "Antonelli Patricio" = "Patricio Antonelli". */
function sameName(a: string, b: string): boolean {
  const words = (s: string) => s.toLowerCase().split(/\s+/).filter(Boolean).sort().join(' ');
  return words(a) === words(b);
}

/** Fila de fechas del encabezado: cierre ant. · vto. ant. · cierre · vto. · próx. cierre · próx. vto. */
function findPeriodDates(lines: string[]): string[] | undefined {
  for (const line of lines) {
    const dates = line.match(/\d{2}\/\d{2}\/\d{2}/g);
    if (dates && dates.length === 6 && line.replace(/[\d/\s]/g, '') === '') return dates;
  }
  return undefined;
}

function signedAmount(match: RegExpMatchArray | null): number {
  return match ? parseNumber(match[2]) * (match[1] ? -1 : 1) : 0;
}

export function parseSantanderPdf(text: string): SantanderPdfResult {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

  const holderLine = lines.find((l) => /\bCuenta N[º°o]/i.test(l));
  const accountHolder = holderLine?.replace(/\s+Cuenta N[º°o].*$/i, '').trim() ?? '';
  const periodDates = findPeriodDates(lines);
  const statementPeriod = periodDates && `20${periodDates[3].slice(6)}-${periodDates[3].slice(3, 5)}`;

  const transactions: SantanderTransaction[] = [];
  let section: 'none' | 'consumos' | 'impuestos' | 'done' = 'none';
  let cardholder = '';
  let cardLast4 = '';
  let titularCard = '';
  let lastDate: string | null = null;

  // Saldo que quedó del resumen anterior (ej. un crédito por una devolución):
  // forma parte del total a pagar, así que entra como un renglón más del titular.
  const previousBalance: SantanderTransaction[] = [];

  for (const line of lines) {
    if (section === 'done') break;

    const saldo = line.match(/^Saldo del resumen anterior\b(.*)$/i);
    if (saldo) {
      const ars = signedAmount(saldo[1].replace(/\s*-?U\$S.*$/, '').match(ARS_END_RE));
      const usd = signedAmount(saldo[1].match(USD_END_RE));
      const date = periodDates ? toIsoDate(...(periodDates[1].split('/') as [string, string, string])) : '';
      for (const [currency, value] of [['ARS', ars], ['USD', usd]] as const) {
        if (!value || !date) continue;
        previousBalance.push({
          id: crypto.randomUUID(),
          date,
          description: 'Saldo del resumen anterior',
          cuotas: '',
          comprobante: '',
          amountARS: currency === 'ARS' ? Math.abs(value) : null,
          amountUSD: currency === 'USD' ? Math.abs(value) : null,
          currency,
          amount: Math.abs(value),
          cardholder: accountHolder,
          cardLast4: '',
          responsable: accountHolder,
          isAdditional: false,
          isRefund: value < 0,
          rawRow: line,
        });
      }
      continue;
    }

    const movimientos = line.match(/^Movimientos de\s+(.+)$/i);
    if (movimientos) {
      section = 'consumos';
      cardholder = movimientos[1].trim();
      cardLast4 = '';
      lastDate = null;
      continue;
    }
    const card = line.match(/terminada en\s+(\d{4})/i);
    if (card && section === 'consumos' && !cardLast4) {
      cardLast4 = card[1];
      if (!titularCard && sameName(cardholder, accountHolder)) titularCard = cardLast4;
      continue;
    }
    if (/^Impuestos, intereses y percepciones/i.test(line)) {
      section = 'impuestos';
      cardholder = accountHolder;
      cardLast4 = titularCard;
      lastDate = null;
      continue;
    }
    if (/^Total a pagar/i.test(line) && section !== 'none') {
      section = 'done';
      continue;
    }
    if (section === 'none') continue;
    if (/^(Fecha\s+Descripci|Subtotal de|Copia fiel|Saldo del resumen)/i.test(line)) continue;

    let rest = line;
    const dateMatch = rest.match(DATE_RE);
    if (dateMatch) {
      lastDate = toIsoDate(dateMatch[1], dateMatch[2], dateMatch[3]);
      rest = rest.slice(dateMatch[0].length);
    }
    if (!lastDate) continue;

    let amountUSD: number | null = null;
    let amountARS: number | null = null;
    const usd = rest.match(USD_END_RE);
    if (usd) {
      amountUSD = parseNumber(usd[2]) * (usd[1] ? -1 : 1);
      rest = rest.slice(0, usd.index);
    }
    const ars = rest.match(ARS_END_RE);
    if (ars) {
      amountARS = parseNumber(ars[2]) * (ars[1] ? -1 : 1);
      rest = rest.slice(0, ars.index);
    }
    if (amountARS === null && amountUSD === null) continue;

    let comprobante = '';
    const comp = rest.match(COMPROBANTE_END_RE);
    if (comp) {
      comprobante = comp[1];
      rest = rest.slice(0, comp.index);
    }
    let cuotas = '';
    const cuota = rest.match(CUOTA_END_RE);
    if (cuota) {
      cuotas = cuota[1].replace(/\s+/g, ' ');
      rest = rest.slice(0, cuota.index);
    }
    const description = rest.trim();
    if (!description) continue;

    const currency: 'ARS' | 'USD' = amountUSD !== null && !amountARS ? 'USD' : 'ARS';
    const signed = currency === 'USD' ? amountUSD! : amountARS!;
    if (signed === 0) continue;

    transactions.push({
      id: crypto.randomUUID(),
      date: lastDate,
      description,
      cuotas,
      comprobante,
      amountARS: amountARS !== null ? Math.abs(amountARS) : null,
      amountUSD: amountUSD !== null ? Math.abs(amountUSD) : null,
      currency,
      amount: Math.abs(signed),
      cardholder,
      cardLast4,
      responsable: cardholder,
      isAdditional: !!accountHolder && !sameName(cardholder, accountHolder),
      isRefund: signed < 0,
      rawRow: line,
    });
  }

  // La tarjeta del titular recién se conoce después de leer sus movimientos.
  for (const t of previousBalance) t.cardLast4 = titularCard;

  return { accountHolder, statementPeriod, transactions: [...previousBalance, ...transactions] };
}
