import { describe, it, expect } from 'vitest';
import { resolveRoute } from './resolveRoute';

describe('resolveRoute', () => {
  it.each(['/', '', '/gastos', '/gastos/'])('shows the dashboard for "%s"', (path) => {
    expect(resolveRoute(path)).toEqual({ type: 'dashboard' });
  });

  it.each(['/abc1234', '/abc1234/', '/gastos/abc1234', '/gastos/abc1234/'])(
    'opens the group for "%s"',
    (path) => {
      expect(resolveRoute(path)).toEqual({ type: 'group', groupId: 'abc1234' });
    },
  );

  it('does not treat an id that merely starts with "gastos" as the prefix', () => {
    expect(resolveRoute('/gastos123')).toEqual({ type: 'group', groupId: 'gastos123' });
  });

  it.each(['/pagos/resp-maru', '/gastos/abc/def'])(
    'returns no group for "%s" instead of an id with a slash',
    (path) => {
      expect(resolveRoute(path)).toEqual({ type: 'group', groupId: null });
    },
  );
});
