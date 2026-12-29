import React from 'react';
import { useSelector } from 'react-redux';

/** Names used by the drawing screens, mapped to the permissions set on the Roles page */
const DRAWING_PERMISSIONS = {
  'drawing:read': 'drawings.view',
  'drawing:audit_read': 'drawings.view',
  'drawing:upload': 'drawings.upload',
  'drawing:approve': 'drawings.review',
  'drawing:void': 'drawings.review',
  'drawing:distribute': 'drawings.transmittals',
};

/**
 * RoleGate component for role- and permission-based UI guarding.
 * Checks user permissions, system role, and specific action grants.
 * If fallback is not provided, renders nothing when unauthorized.
 */
export default function RoleGate({ permission, role, children, fallback = null }) {
  const user = useSelector((state) => state.auth?.user);
  const features = useSelector((state) => state.permissions?.features);

  const roleUpper = (user?.role || '').toUpperCase();
  const isSuperUser = roleUpper === 'ADMIN' || roleUpper === 'OWNER' || user?.accountType === 'developer';

  if (isSuperUser) {
    return <>{children}</>;
  }

  // Role check
  if (role) {
    const allowedRoles = Array.isArray(role) ? role.map((r) => r.toUpperCase()) : [role.toUpperCase()];
    if (!allowedRoles.includes(roleUpper)) {
      return fallback;
    }
  }

  // Permission check: any one of the listed permissions is enough. Until permissions
  // have loaded nothing is hidden; the server still enforces every action.
  if (permission && features) {
    const keys = [].concat(permission).map((p) => DRAWING_PERMISSIONS[p] || p);
    if (keys.every((key) => features[key] === false)) return fallback;
  }

  return <>{children}</>;
}

