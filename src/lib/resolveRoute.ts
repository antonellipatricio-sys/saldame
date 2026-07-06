export type ResolvedRoute =
  | { type: 'pagos'; responsableId: string | null }
  | { type: 'shared'; isDashboard: boolean; groupId: string | null }
  | { type: 'app' };

const PUBLIC_ROUTE = '/gastos';
const PUBLIC_ROUTE_PAGOS = '/pagos';

/**
 * Decide qué se renderiza para un (path, hostname) dado, ANTES de cualquier
 * chequeo de auth. Extraído de App.tsx para poder testear las combinaciones
 * de dominio normal / dominio custom (cuack.ar) sin mockear window.location.
 *
 * Importante: el chequeo de /pagos va SIEMPRE primero. En el dominio custom
 * cualquier path se interpreta como groupId de Gastos Compartidos, así que
 * sin este orden "/pagos/resp-maru" se leería como el groupId
 * "pagos/resp-maru" en vez de resolverse a la página de pagos.
 */
export function resolveRoute(path: string, hostname: string): ResolvedRoute {
  const isPagosRoute = path === PUBLIC_ROUTE_PAGOS || path.startsWith(`${PUBLIC_ROUTE_PAGOS}/`);
  if (isPagosRoute) {
    const isPagosRoot = path === PUBLIC_ROUTE_PAGOS || path === `${PUBLIC_ROUTE_PAGOS}/`;
    return {
      type: 'pagos',
      responsableId: isPagosRoot ? null : path.split(`${PUBLIC_ROUTE_PAGOS}/`)[1],
    };
  }

  const isCustomDomain = hostname === 'cuack.ar' || hostname === 'www.cuack.ar';
  const isSharedRoute = isCustomDomain || path === PUBLIC_ROUTE || path.startsWith(`${PUBLIC_ROUTE}/`);
  if (isSharedRoute) {
    let isDashboard: boolean;
    let groupId: string | null;

    if (isCustomDomain && !path.startsWith(PUBLIC_ROUTE)) {
      isDashboard = path === '/' || path === '';
      // Si entran a cuack.ar/abc1234 -> el groupId es abc1234
      groupId = isDashboard ? null : path.replace(/^\//, '');
    } else {
      isDashboard = path === PUBLIC_ROUTE || path === `${PUBLIC_ROUTE}/`;
      groupId = isDashboard ? null : path.split(`${PUBLIC_ROUTE}/`)[1];
    }

    return { type: 'shared', isDashboard, groupId };
  }

  return { type: 'app' };
}
