import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Currency } from '@/types';

export function formatMoney(amount: number, currency: Currency): string {
  return currency === 'ARS'
    ? `$ ${amount.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
    : `US$ ${amount.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** '2026-10' → 'Octubre 2026' */
export function periodLabel(period: string): string {
  const label = format(new Date(period + '-01T12:00:00'), 'MMMM yyyy', { locale: es });
  return label.charAt(0).toUpperCase() + label.slice(1);
}
