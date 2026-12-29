/**
 * Modules where a role must explicitly grant a feature. Anything the role does not mention
 * is denied, matching the Roles page, which shows missing permissions as unticked.
 * The remaining modules (inventory, optimizer, history, ledger, ...) keep the older
 * behaviour, where a feature missing from a listed module is allowed.
 */
export const STRICT_MODULES = new Set([
  'crm',
  'pettyCash',
  'attendance',
  'bbs',
  'casting',
  'contractors',
  'drawings',
  'generalInventory',
  'manpower',
  'projectManagement',
  'projects',
  'reports',
]);

/** Whether an active role grants a feature. Pass null when the role is missing or inactive. */
export function strictRoleAllows(role: any, moduleName: string, featureName: string): boolean {
  return !!role && role.isActive !== false && role.permissions?.[moduleName]?.[featureName] === true;
}

type AccessCheck = (req: any, moduleName: string, featureName: string) => Promise<{ allowed: boolean; reason?: string }>;

/**
 * Permission check for one module's routes. `can('edit')` lets the request through if the
 * user has that feature; with several features, any one is enough. Use 'module.feature' to
 * accept a permission from another module, e.g. for a list that other screens also need.
 */
export interface PermissionGuard {
  (...features: string[]): any;
  /** Same check inside a handler, for deciding what to include in a response. */
  has(req: any, feature: string): Promise<boolean>;
}

export function createPermissionGuard(moduleName: string, checkAccess: AccessCheck): PermissionGuard {
  const check = (req: any, feature: string) => {
    const [mod, feat] = feature.includes('.') ? feature.split('.') : [moduleName, feature];
    return checkAccess(req, mod, feat);
  };

  const guard = (...features: string[]) => async (req: any, res: any, next: any) => {
    try {
      let reason: string | undefined;
      for (const feature of features) {
        const result = await check(req, feature);
        if (result.allowed) return next();
        reason = reason || result.reason;
      }
      return res.status(403).json({ message: reason || 'Permission denied', code: 'PERMISSION_DENIED' });
    } catch (err) {
      console.error('Permission check error:', err);
      return res.status(500).json({ message: 'Permission check failed' });
    }
  };

  return Object.assign(guard, {
    has: async (req: any, feature: string) => (await check(req, feature)).allowed,
  });
}
