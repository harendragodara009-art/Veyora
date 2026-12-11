import {
  ADMIN_PANEL_ROLES,
  CONFIG_WRITE_ROLES,
  USER_ROLES,
  type UserRole,
} from '../types/firestore';

export interface FirebaseClaimsLike {
  role?: unknown;
  admin?: unknown;
  email_verified?: unknown;
  emailVerified?: unknown;
  [key: string]: unknown;
}

/**
 * Deterministically resolves a VEYORA role from verified Firebase Custom Claims.
 *
 * Security invariants:
 * - Unrecognized, missing, or malformed claims ALWAYS default to `'customer'`.
 * - Never trusts client-editable Firestore documents or localStorage.
 * - Legacy boolean `admin: true` claim maps cleanly to `'admin'`.
 */
export function resolveRoleFromClaims(claims: FirebaseClaimsLike | null | undefined): UserRole {
  if (!claims || typeof claims !== 'object') {
    return 'customer';
  }

  if (claims.admin === true) {
    return 'admin';
  }

  if (typeof claims.role === 'string') {
    const normalized = claims.role.trim().toLowerCase();
    if ((USER_ROLES as readonly string[]).includes(normalized)) {
      return normalized as UserRole;
    }
  }

  return 'customer';
}

export function isVerifiedEmailClaim(claims: FirebaseClaimsLike | null | undefined): boolean {
  if (!claims || typeof claims !== 'object') {
    return false;
  }
  return claims.email_verified === true || claims.emailVerified === true;
}

/**
 * Admin panel access requires BOTH a verified email address and an authorized
 * staff custom claim (`admin`, `editor`, or `support`).
 */
export function canAccessAdminPanel(
  role: UserRole,
  emailVerified: boolean,
): boolean {
  return emailVerified && ADMIN_PANEL_ROLES.includes(role);
}

/**
 * Storefront CMS configuration writes require verified email and `admin` or `editor` claim.
 */
export function canWriteStorefrontConfig(
  role: UserRole,
  emailVerified: boolean,
): boolean {
  return emailVerified && CONFIG_WRITE_ROLES.includes(role);
}

export function hasAllowedRole(
  role: UserRole,
  emailVerified: boolean,
  allowedRoles: readonly UserRole[],
): boolean {
  return emailVerified && allowedRoles.includes(role);
}

/**
 * Translates Firebase Auth error codes into restrained, accurate user-facing copy
 * without leaking internal stack traces or inventing credentials.
 */
export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'The email address or password could not be verified. Check your credentials and try again.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful sign-in attempts. Wait a few minutes before trying again or reset your password.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method). Enable it or sign in with Google.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completion.';
    case 'auth/popup-blocked':
      return 'The browser blocked the sign-in popup. Allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/network-request-failed':
      return 'Unable to reach Firebase Authentication. Check your network connection and retry.';
    default:
      if (error instanceof Error && error.message.trim().length > 0) {
        return error.message;
      }
      return 'Authentication could not be completed. Please try again.';
  }
}
