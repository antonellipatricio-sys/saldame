import type { Expense } from '@/types';

/**
 * Cargos del banco que no son consumos: impuestos, percepciones e intereses
 * (sección "Impuestos, intereses y percepciones" del resumen Santander).
 * Se reconocen por la descripción, así funciona también con lo ya importado.
 */
const TAX_RE = /^(db\.?\s*rg|cr\.?\s*rg|iibb\b|iva\s+rg|db\s+iva|intereses\s+(financiacion|punitorios)|impuesto|percep)/i;

export function isTaxCharge(e: Pick<Expense, 'description'>): boolean {
  return TAX_RE.test(e.description.trim());
}
