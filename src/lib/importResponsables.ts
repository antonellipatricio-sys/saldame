import { addMonths, format } from 'date-fns';
import type { Responsable } from '@/types';
import { resolveCardholder } from '@/lib/resolveCardholder';

export interface ImportedCard {
  cardLast4: string;
  cardholder: string; // nombre completo tal como viene en el resumen
  isAdditional: boolean;
}

export interface CardResponsablePlan {
  /** Responsable que queda para cada tarjeta del resumen (por últimos 4). */
  nameByCard: Record<string, string>;
  /** Responsables nuevos a dar de alta (adicionales que no matchean a nadie). */
  toCreate: Responsable[];
  /** Responsables existentes a los que hay que sumarles alias/tarjeta. */
  toUpdate: { id: string; aliases: string[]; cards: string[] }[];
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/**
 * Decide a quién va cada tarjeta de un resumen importado, para que los
 * consumos de los adicionales queden asignados solos:
 *  1. Si un responsable ya tiene esa tarjeta en `cards`, es suyo.
 *  2. Si no, se busca por nombre/alias (`resolveCardholder`).
 *  3. Si nadie matchea, se crea un responsable con el nombre de pila y el
 *     nombre completo como alias.
 * Los adicionales además quedan registrados en `cards`, así la próxima
 * importación los reconoce aunque el nombre venga escrito distinto.
 */
export function planCardResponsables(cards: ImportedCard[], responsables: Responsable[]): CardResponsablePlan {
  const known = responsables.map((r) => ({ ...r, aliases: [...(r.aliases ?? [])], cards: [...(r.cards ?? [])] }));
  const created = new Set<string>();
  const updated = new Set<string>();
  const nameByCard: Record<string, string> = {};

  const seen = new Set<string>();
  for (const card of cards) {
    if (!card.cardLast4 || seen.has(card.cardLast4)) continue;
    seen.add(card.cardLast4);

    let target = known.find((r) => r.cards.includes(card.cardLast4));
    if (!target) {
      const resolved = resolveCardholder(card.cardholder, known);
      target = known.find((r) => r.name === resolved);
    }
    if (!target) {
      const firstName = capitalize(card.cardholder.trim().split(/\s+/)[0] ?? '');
      if (!firstName) continue;
      target = known.find((r) => r.name.toLowerCase() === firstName.toLowerCase());
      if (target) {
        target.aliases.push(card.cardholder.toLowerCase());
        updated.add(target.id);
      } else {
        target = {
          id: `resp-${firstName.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '')}-${card.cardLast4}`,
          name: firstName,
          emoji: '🧑',
          aliases: [card.cardholder.toLowerCase()],
          cards: [],
        };
        known.push(target);
        created.add(target.id);
      }
    }

    if (card.isAdditional && !target.cards.includes(card.cardLast4)) {
      target.cards.push(card.cardLast4);
      if (!created.has(target.id)) updated.add(target.id);
    }
    nameByCard[card.cardLast4] = target.name;
  }

  return {
    nameByCard,
    toCreate: known.filter((r) => created.has(r.id)),
    toUpdate: known
      .filter((r) => updated.has(r.id))
      .map((r) => ({ id: r.id, aliases: r.aliases, cards: r.cards })),
  };
}

/**
 * Resumen por defecto para un archivo importado: el mes siguiente a la compra
 * más reciente (el resumen cierra a fin de mes y vence a principio del otro).
 * Se usa como valor inicial del selector; el usuario lo puede cambiar.
 */
export function defaultStatementPeriod(dates: string[]): string {
  const latest = dates.filter(Boolean).sort().at(-1);
  const base = latest ? new Date(latest + 'T12:00:00') : new Date();
  return format(addMonths(base, 1), 'yyyy-MM');
}
