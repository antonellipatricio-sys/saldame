export interface Installments {
  installmentNumber: number;
  installmentTotal: number;
}

/**
 * Parsea el texto de cuotas que los parsers de importación ya extraen
 * ("2 de 6" desde pdfParser/mercadoPagoParser, "4/12" desde Santander)
 * en campos numéricos estructurados.
 *
 * Devuelve undefined si no hay texto, no matchea ningún formato conocido,
 * o el total de cuotas es <= 1 (un pago contado no es un plan de cuotas).
 */
export function parseInstallments(cuotasText?: string): Installments | undefined {
  const text = cuotasText?.trim();
  if (!text) return undefined;

  const match =
    text.match(/^(\d{1,2})\s+de\s+(\d{1,2})$/i) ??
    text.match(/^(\d{1,2})\s*\/\s*(\d{1,2})$/);
  if (!match) return undefined;

  const installmentNumber = parseInt(match[1], 10);
  const installmentTotal = parseInt(match[2], 10);
  if (installmentTotal <= 1) return undefined;

  return { installmentNumber, installmentTotal };
}
