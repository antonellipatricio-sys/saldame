import type { SharedParticipant } from '@/types';

/**
 * Divide un gasto en partes iguales entre el dueño y los participantes
 * elegidos. Devuelve solo las partes de los participantes (el formato de
 * `Expense.sharedWith`); el dueño se queda con el resto, así que cualquier
 * centavo que sobre del redondeo queda de su lado y la suma siempre cierra.
 *
 * Ej: $1000 entre el dueño + 2 → [333.33, 333.33] y el dueño paga 333.34.
 */
export function splitEqually(amount: number, participants: string[]): SharedParticipant[] {
  const unique = Array.from(new Set(participants.filter((p) => p.trim())));
  if (unique.length === 0) return [];
  const share = Math.floor((amount / (unique.length + 1)) * 100) / 100;
  return unique.map((responsable) => ({ responsable, amount: share }));
}
