import type { NextFunction, Request, Response } from 'express';
import { ADMIN_PANEL_ROLES, type UserRole } from '../../src/types/firestore.ts';
import { hasAllowedRole } from '../../src/utils/authz.ts';

/**
 * Server-side Role-Based Access Control (RBAC) middleware.
 *
 * Security boundary:
 * - Requires `verifyFirebaseToken` to have already attached `req.firebaseUser`.
 * - Enforces BOTH verified email AND an authorized Firebase Custom Claim role.
 * - Normal authenticated customers (`role: 'customer'`) are always rejected with HTTP 403.
 */
export function requireRoles(allowedRoles: readonly UserRole[]) {
  return function roleGuard(req: Request, res: Response, next: NextFunction): void {
    const user = req.firebaseUser;

    if (!user) {
      res.status(401).json({
        error: 'Authentication required before role verification.',
        code: 'auth/unauthenticated',
      });
      return;
    }

    if (!user.emailVerified) {
      res.status(403).json({
        error: 'A verified email address is required for administrative access.',
        code: 'auth/email-unverified',
        role: user.role,
      });
      return;
    }

    if (!hasAllowedRole(user.role, user.emailVerified, allowedRoles)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(', ')}. Verified claim role: ${user.role}.`,
        code: 'auth/insufficient-role',
        role: user.role,
      });
      return;
    }

    next();
  };
}

export const requireAdminPanelAccess = requireRoles(ADMIN_PANEL_ROLES);
export const requireConfigWriter = requireRoles(['admin', 'editor']);
export const requireStrictAdmin = requireRoles(['admin']);
