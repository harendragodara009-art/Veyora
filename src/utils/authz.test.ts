import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessAdminPanel,
  canWriteStorefrontConfig,
  formatFirebaseAuthError,
  hasAllowedRole,
  isVerifiedEmailClaim,
  resolveRoleFromClaims,
} from './authz';

test('resolveRoleFromClaims defaults safely to customer when claims are absent or invalid', () => {
  assert.equal(resolveRoleFromClaims(null), 'customer');
  assert.equal(resolveRoleFromClaims(undefined), 'customer');
  assert.equal(resolveRoleFromClaims({}), 'customer');
  assert.equal(resolveRoleFromClaims({ role: 'super-hacker' }), 'customer');
  assert.equal(resolveRoleFromClaims({ admin: 'true' }), 'customer');
});

test('resolveRoleFromClaims recognizes admin, editor, support, customer and boolean admin claim', () => {
  assert.equal(resolveRoleFromClaims({ admin: true }), 'admin');
  assert.equal(resolveRoleFromClaims({ role: 'admin' }), 'admin');
  assert.equal(resolveRoleFromClaims({ role: 'editor' }), 'editor');
  assert.equal(resolveRoleFromClaims({ role: 'support' }), 'support');
  assert.equal(resolveRoleFromClaims({ role: 'customer' }), 'customer');
});

test('admin panel and config write authorization strictly require verified email + role claim', () => {
  assert.equal(isVerifiedEmailClaim({ email_verified: true }), true);
  assert.equal(isVerifiedEmailClaim({ email_verified: false }), false);

  // Normal authenticated customer NEVER receives admin access
  assert.equal(canAccessAdminPanel('customer', true), false);
  assert.equal(canWriteStorefrontConfig('customer', true), false);

  // Unverified email NEVER receives admin access even with admin claim
  assert.equal(canAccessAdminPanel('admin', false), false);
  assert.equal(canWriteStorefrontConfig('admin', false), false);

  // Verified staff roles obey RBAC boundaries
  assert.equal(canAccessAdminPanel('admin', true), true);
  assert.equal(canWriteStorefrontConfig('admin', true), true);

  assert.equal(canAccessAdminPanel('editor', true), true);
  assert.equal(canWriteStorefrontConfig('editor', true), true);

  assert.equal(canAccessAdminPanel('support', true), true);
  assert.equal(canWriteStorefrontConfig('support', true), false);

  assert.equal(hasAllowedRole('editor', true, ['admin']), false);
  assert.equal(hasAllowedRole('admin', true, ['admin']), true);
});

test('formatFirebaseAuthError maps common Firebase Auth codes without leaking raw internals', () => {
  const opDisabled = formatFirebaseAuthError({ code: 'auth/operation-not-allowed' });
  assert.match(opDisabled, /Firebase Console/i);

  const invalidCred = formatFirebaseAuthError({ code: 'auth/invalid-credential' });
  assert.match(invalidCred, /could not be verified/i);
});
