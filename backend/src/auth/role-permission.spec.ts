import { createPermissionGuard, strictRoleAllows } from './role-permission';
import { createBBSRouter } from '../bbs/bbs.routes';
import { createCastingRouter } from '../casting/casting.routes';
import { createContractorsRouter } from '../contractors/contractors.routes';
import { createDrawingsMasterRouter } from '../drawings/drawings.routes';
import { createGeneralInventoryRouter } from '../general-inventory/general-inventory.routes';
import { createManpowerRouter } from '../manpower/manpower.routes';
import { createPmMasterRouter } from '../pm/pm.routes';
import { createProjectsRouter } from '../projects/projects.routes';
import { createReportsRouter } from '../reports/reports.routes';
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

describe('createPermissionGuard', () => {
  const granted = new Set(['manpower.view', 'attendance.create']);
  const can = createPermissionGuard('manpower', async (_req, mod, feature) =>
    granted.has(`${mod}.${feature}`) ? { allowed: true } : { allowed: false, reason: `no ${mod}.${feature}` },
  );
  const run = async (guard: any) => {
    const next = jest.fn();
    const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await guard({}, res, next);
    return { passed: next.mock.calls.length === 1, res };
  };

  it('needs any one of the listed permissions, including from another module', async () => {
    expect((await run(can('view'))).passed).toBe(true);
    expect((await run(can('edit', 'view'))).passed).toBe(true);
    expect((await run(can('edit', 'attendance.create'))).passed).toBe(true);
  });

  it('answers 403 with the first reason when none is granted', async () => {
    const { passed, res } = await run(can('edit', 'delete'));
    expect(passed).toBe(false);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'no manpower.edit', code: 'PERMISSION_DENIED' });
  });

  it('denies when the check itself fails', async () => {
    jest.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    const broken = createPermissionGuard('crm', async () => { throw new Error('db down'); });
    const { passed, res } = await run(broken('view'));
    expect(passed).toBe(false);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('every module route checks a permission', () => {
  const auth = (_req: any, _res: any, next: any) => next();
  const guards = new Map<any, string[]>();
  const can: any = Object.assign(
    (...features: string[]) => {
      const guard = (_req: any, _res: any, next: any) => next();
      guards.set(guard, features);
      return guard;
    },
    { has: async () => true },
  );
  const none = () => null;

  const collect = (router: any): any[] =>
    router.stack.flatMap((layer: any) =>
      layer.route ? [layer.route] : layer.handle?.stack ? collect(layer.handle) : [],
    );

  // Routes that are open to every signed-in user, or to the public, on purpose
  const OPEN = [
    // The project picker on every screen; the handlers return only projects the user may access
    'Projects get /', 'Projects get /:id', 'Projects get /:id/blocks', 'Projects get /:id/blocks/:blockId',
    // Links sent to people outside the company, protected by a secret token in the address
    'Drawings get /public/t/:token,/t/:token', 'Drawings post /public/t/:token/acknowledge,/t/:token/acknowledge',
  ];
  // Reads data, but takes its filters in a POST body
  const READ_BY_POST = ['Reports post /preview'];

  it.each([
    ['CRM', () => createCrmMasterRouter(none, auth, null, can), 40],
    ['Petty Cash', () => createPettyCashRouter(none, auth, null, can), 11],
    ['BBS', () => createBBSRouter(none, auth, can), 39],
    ['Casting', () => createCastingRouter(none, none, auth, null, can), 65],
    ['Contractors', () => createContractorsRouter(none, auth, null, can), 9],
    ['Drawings', () => createDrawingsMasterRouter(none, auth, null, can), 30],
    ['General Inventory', () => createGeneralInventoryRouter(none, none, auth, null, can), 30],
    ['Manpower', () => createManpowerRouter(none, auth, null, can), 11],
    ['Projects & Tasks', () => createPmMasterRouter(none, auth, undefined, can), 32],
    ['Projects', () => createProjectsRouter(none, auth, null, undefined, can), 12],
    ['Reports', () => createReportsRouter(none, auth, null, can), 4],
  ])('%s', (name, build: any, minimumRoutes) => {
    const routes = collect(build());
    expect(routes.length).toBeGreaterThanOrEqual(minimumRoutes as number);
    for (const route of routes) {
      const handlers = route.stack.map((l: any) => l.handle);
      const label = `${name} ${Object.keys(route.methods)} ${route.path}`;
      if (OPEN.includes(label)) continue;
      // Signed in first, then the permission check, then the handler
      expect([label, handlers[0] === auth, guards.has(handlers[1])]).toEqual([label, true, true]);
      // Reading may need only "view"; changing data must need more
      if (!route.methods.get && !READ_BY_POST.includes(label)) {
        expect([label, guards.get(handlers[1])]).not.toEqual([label, ['view']]);
      }
    }
  });
});
