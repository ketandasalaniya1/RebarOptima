import { strictRoleAllows } from './role-permission';
import { createCrmMasterRouter } from '../crm/crm.routes';
import { createPettyCashRouter } from '../petty-cash/petty-cash.routes';

describe('strictRoleAllows', () => {
  const role = { isActive: true, permissions: { crm: { view: true, payments: false } } };

  it('allows only what the role explicitly grants', () => {
    expect(strictRoleAllows(role, 'crm', 'view')).toBe(true);
    expect(strictRoleAllows(role, 'crm', 'payments')).toBe(false);
  });

  it('denies anything the role does not mention', () => {
    expect(strictRoleAllows(role, 'crm', 'bookings')).toBe(false);
    expect(strictRoleAllows(role, 'pettyCash', 'view')).toBe(false);
  });

  it('denies when the role is missing or inactive', () => {
    expect(strictRoleAllows(null, 'crm', 'view')).toBe(false);
    expect(strictRoleAllows({ ...role, isActive: false }, 'crm', 'view')).toBe(false);
  });
});

describe('every CRM and Petty Cash route checks a permission', () => {
  const auth = (_req: any, _res: any, next: any) => next();
  const guards = new Map<any, string[]>();
  const can = (...features: string[]) => {
    const guard = (_req: any, _res: any, next: any) => next();
    guards.set(guard, features);
    return guard;
  };

  const collect = (router: any): any[] =>
    router.stack.flatMap((layer: any) =>
      layer.route ? [layer.route] : layer.handle?.stack ? collect(layer.handle) : [],
    );

  it.each([
    ['CRM', () => createCrmMasterRouter(() => null, auth, null, can), 40],
    ['Petty Cash', () => createPettyCashRouter(() => null, auth, null, can), 11],
  ])('%s', (_name, build: any, minimumRoutes) => {
    const routes = collect(build());
    expect(routes.length).toBeGreaterThanOrEqual(minimumRoutes as number);
    for (const route of routes) {
      const handlers = route.stack.map((l: any) => l.handle);
      const label = `${Object.keys(route.methods)} ${route.path}`;
      // Signed in first, then the permission check, then the handler
      expect([label, handlers[0] === auth, guards.has(handlers[1])]).toEqual([label, true, true]);
      // Reading may need only "view"; changing data must need more
      if (!route.methods.get) expect([label, guards.get(handlers[1])]).not.toEqual([label, ['view']]);
    }
  });
});
