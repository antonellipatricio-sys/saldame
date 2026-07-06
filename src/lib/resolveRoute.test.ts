import { describe, it, expect } from 'vitest';
import { resolveRoute } from './resolveRoute';

const HOSTING_DOMAIN = 'saldame.web.app';
const CUSTOM_DOMAIN = 'cuack.ar';

describe('resolveRoute', () => {
  it('resolves the hosting domain root to the authenticated app', () => {
    expect(resolveRoute('/', HOSTING_DOMAIN)).toEqual({ type: 'app' });
  });

  it('resolves hosting-domain /gastos to the shared dashboard', () => {
    expect(resolveRoute('/gastos', HOSTING_DOMAIN)).toEqual({ type: 'shared', isDashboard: true, groupId: null });
  });

  it('resolves hosting-domain /pagos/x to the pagos page with the given id', () => {
    expect(resolveRoute('/pagos/resp-maru', HOSTING_DOMAIN)).toEqual({ type: 'pagos', responsableId: 'resp-maru' });
  });

  it('resolves hosting-domain /pagos with no id to a null responsableId', () => {
    expect(resolveRoute('/pagos', HOSTING_DOMAIN)).toEqual({ type: 'pagos', responsableId: null });
  });

  it('resolves custom-domain root to the shared dashboard', () => {
    expect(resolveRoute('/', CUSTOM_DOMAIN)).toEqual({ type: 'shared', isDashboard: true, groupId: null });
  });

  it('resolves custom-domain /<groupId> to the shared event page', () => {
    expect(resolveRoute('/abc1234', CUSTOM_DOMAIN)).toEqual({ type: 'shared', isDashboard: false, groupId: 'abc1234' });
  });

  it('resolves custom-domain /pagos/x to the pagos page, NOT a Gastos Compartidos groupId', () => {
    // Regression guard: before this route existed, this path would have been
    // misread as a sharedGroups id of "pagos/resp-maru".
    expect(resolveRoute('/pagos/resp-maru', CUSTOM_DOMAIN)).toEqual({ type: 'pagos', responsableId: 'resp-maru' });
  });

  it('treats www.cuack.ar the same as the bare custom domain', () => {
    expect(resolveRoute('/abc1234', 'www.cuack.ar')).toEqual({ type: 'shared', isDashboard: false, groupId: 'abc1234' });
  });
});
