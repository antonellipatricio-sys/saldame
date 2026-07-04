import type { Responsable } from '@/types';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Dado el nombre completo de un titular (extraído del PDF/Excel), devuelve
 * el nombre canónico del responsable en el store que coincide (case-insensitive)
 * con ese nombre, ya sea por igualdad exacta con `name` o porque alguno de sus
 * `aliases` aparece como palabra completa dentro del nombre del titular.
 *
 * El match de alias usa límites de palabra (`\b`) para evitar falsos positivos
 * (ej: alias "mica" no debe matchear dentro de "Americano").
 *
 * Si no hay coincidencia, retorna undefined para que el caller auto-cree el
 * responsable con el nombre completo del titular.
 */
export function resolveCardholder(
  cardholderName: string,
  responsables: Responsable[],
): string | undefined {
  const n = cardholderName.toLowerCase().trim();
  if (!n) return undefined;

  for (const r of responsables) {
    if (r.name.toLowerCase() === n) return r.name;
  }

  for (const r of responsables) {
    for (const alias of r.aliases ?? []) {
      const a = alias.toLowerCase().trim();
      if (!a) continue;
      const re = new RegExp(`\\b${escapeRegExp(a)}\\b`);
      if (re.test(n)) return r.name;
    }
  }

  return undefined;
}
