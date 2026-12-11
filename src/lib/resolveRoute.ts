export type ResolvedRoute =
  | { type: 'dashboard' }
  | { type: 'group'; groupId: string | null };

const LEGACY_PREFIX = 'gastos';

/**
 * Decide qué se muestra para un path dado:
 *   /  y  /gastos              -> listado de juntadas
 *   /<id>  y  /gastos/<id>     -> esa juntada
 *
 * Un ID es siempre un único segmento. Cualquier otra cosa (p. ej. los links
 * viejos /pagos/<id>) devuelve groupId null ("Evento no encontrado"): pasarle
 * un ID con "/" a Firestore tira una excepción y deja la pantalla en blanco.
 */
export function resolveRoute(path: string): ResolvedRoute {
  const segments = path.split('/').filter(Boolean);
  if (segments[0] === LEGACY_PREFIX) segments.shift();

  if (segments.length === 0) return { type: 'dashboard' };
  return { type: 'group', groupId: segments.length === 1 ? segments[0] : null };
}
