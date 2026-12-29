/**
 * Modules where a role must explicitly grant a feature. Anything the role does not mention
 * is denied, matching the Roles page, which shows missing permissions as unticked.
 * Other modules keep the older behaviour (a missing feature is allowed) until they are migrated.
 */
export const STRICT_MODULES = new Set(['crm', 'pettyCash']);

/** Whether an active role grants a feature. Pass null when the role is missing or inactive. */
export function strictRoleAllows(role: any, moduleName: string, featureName: string): boolean {
  return !!role && role.isActive !== false && role.permissions?.[moduleName]?.[featureName] === true;
}
