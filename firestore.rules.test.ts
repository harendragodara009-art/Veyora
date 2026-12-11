import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesContent = fs.readFileSync(rulesPath, 'utf-8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8')) as {
  firestore: Record<string, unknown>;
};

test('firestore.rules enforces rules_version 2 and default-deny catch-all first', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2';/);
  assert.match(rulesContent, /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;/);
  assert.doesNotMatch(rulesContent, /allow\s+read,\s*write:\s*if\s+true/);
  assert.doesNotMatch(rulesContent, /allow\s+write:\s*if\s+true/);
});

test('firestore.rules enforces verified Custom Claims and contains zero hardcoded admin emails', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rulesContent, /request\.auth\.token\.admin\s*==\s*true/);
  assert.match(rulesContent, /request\.auth\.token\.role\s*==\s*'admin'/);
  assert.match(rulesContent, /request\.auth\.token\.role\s*==\s*'editor'/);
  // No hardcoded personal email addresses in rules
  assert.doesNotMatch(rulesContent, /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
});

test('firestore.rules secures all documented collections and keeps private/unimplemented collections denied by default', () => {
  const expectedActivePaths = [
    '/config/storefront',
    '/config/navigation',
    '/config/seo',
    '/users/{userId}',
    '/users/{userId}/addresses/{addressId}',
    '/adminAuditLogs/{logId}',
    '/categories/{categoryId}',
    '/products/{productId}',
    '/carts/{userId}/items/{productId}',
    '/wishlists/{userId}/items/{productId}',
    '/orders/{orderId}',
  ];
  for (const p of expectedActivePaths) {
    assert.ok(blueprint.firestore[p], `Missing blueprint path ${p}`);
  }
  for (const topLevel of [
    '/config/storefront',
    '/config/navigation',
    '/config/seo',
    '/users/{userId}',
    '/adminAuditLogs/{logId}',
    '/categories/{categoryId}',
    '/products/{productId}',
    '/orders/{orderId}',
  ]) {
    assert.ok(rulesContent.includes(`match ${topLevel}`), `Missing rules match block for ${topLevel}`);
  }
  assert.ok(rulesContent.includes('match /addresses/{addressId}'));
  assert.ok(rulesContent.includes('match /carts/{userId}'));
  assert.ok(rulesContent.includes('match /wishlists/{userId}'));
  assert.ok(rulesContent.includes('match /items/{productId}'));

  const deniedCollections = [
    '/payments/{paymentId}',
    '/addresses/{addressId}',
    '/suppliers/{supplierId}',
    '/shipments/{shipmentId}',
    '/reviews/{reviewId}',
  ];

  for (const denied of deniedCollections) {
    assert.ok(blueprint.firestore[denied], `Missing blueprint path ${denied}`);
    const escaped = denied.replace(/[/{}]/g, '\\$&');
    const regex = new RegExp(`match\\s+${escaped}\\s*\\{\\s*allow\\s+read,\\s*write:\\s*if\\s+false;\\s*\\}`);
    assert.match(
      rulesContent,
      regex,
      `Private/reserved collection ${denied} must explicitly deny read and write by default`,
    );
  }
});

test('firestore.rules enforces PII isolation, immutable timestamps, and blocks shadow role fields on /users/{userId}', () => {
  // User profile allowlist excludes role / isAdmin
  const userProfileFn = rulesContent.slice(
    rulesContent.indexOf('function isValidUserProfile'),
    rulesContent.indexOf('function isValidAdminAuditLog'),
  );
  assert.ok(userProfileFn.includes('hasOnly('));
  assert.equal(userProfileFn.includes("'role'"), false);
  assert.equal(userProfileFn.includes("'isAdmin'"), false);

  // Immutable createdAt, uid, email and server timestamp checks
  assert.match(rulesContent, /incoming\(\)\.uid\s*==\s*existing\(\)\.uid/);
  assert.match(rulesContent, /incoming\(\)\.email\s*==\s*existing\(\)\.email/);
  assert.match(rulesContent, /incoming\(\)\.createdAt\s*==\s*existing\(\)\.createdAt/);
  assert.match(rulesContent, /incoming\(\)\.updatedAt\s*==\s*request\.time/);

  // Audit logs are strictly immutable (append-only) and actorRole must match caller claim
  const auditBlock = rulesContent.slice(
    rulesContent.indexOf('match /adminAuditLogs/{logId}'),
    rulesContent.indexOf('// Active Phase 05 Catalogue Collections'),
  );
  assert.match(auditBlock, /allow\s+update:\s*if\s+false;/);
  assert.match(auditBlock, /allow\s+delete:\s*if\s+false;/);

  const auditValidatorFn = rulesContent.slice(
    rulesContent.indexOf('function isValidAdminAuditLog'),
    rulesContent.indexOf('function isValidCategoryDoc'),
  );
  assert.match(auditValidatorFn, /data\.actorRole\s*==\s*request\.auth\.token\.role/);
  assert.match(
    auditValidatorFn,
    /data\.actorRole\s*==\s*'admin'\s*&&\s*request\.auth\.token\.admin\s*==\s*true/,
  );
});

test('firestore.rules validates safe URL schemes and restricts public config to get-only (no list, no delete)', () => {
  assert.match(rulesContent, /data\.socialImage\.matches\('\^\(\/\|https:\/\/\)\.\*'\)/);
  assert.match(rulesContent, /data\.photoUrl\s*==\s*''\s*\|\|\s*data\.photoUrl\.matches\('\^https:\/\/\.\*'\)/);

  for (const docName of ['storefront', 'navigation', 'seo']) {
    const start = rulesContent.indexOf(`match /config/${docName}`);
    assert.ok(start !== -1, `Missing match /config/${docName}`);
    const block = rulesContent.slice(start, rulesContent.indexOf('}', start) + 1);
    assert.match(block, /allow\s+get:\s*if\s+true;/);
    assert.match(block, /allow\s+list:\s*if\s+false;/);
    assert.match(block, /allow\s+delete:\s*if\s+false;/);
    assert.match(block, /allow\s+create:\s*if\s+isConfigWriter\(\)/);
    assert.match(block, /allow\s+update:\s*if\s+isConfigWriter\(\)/);
  }
});

test('firestore.rules enforces Phase 05 catalogue public visibility gates, writer RBAC, schema bounds, and no hard deletes', () => {
  const categoriesBlock = rulesContent.slice(
    rulesContent.indexOf('match /categories/{categoryId}'),
    rulesContent.indexOf('match /products/{productId}'),
  );
  assert.match(categoriesBlock, /allow\s+get:\s*if\s+isValidId\(categoryId\)\s*&&\s*\(existing\(\)\.isActive\s*==\s*true\s*\|\|\s*isAdminPanelMember\(\)\);/);
  assert.match(categoriesBlock, /allow\s+list:\s*if\s+existing\(\)\.isActive\s*==\s*true\s*\|\|\s*isAdminPanelMember\(\);/);
  assert.match(categoriesBlock, /allow\s+create:\s*if\s+isConfigWriter\(\)/);
  assert.match(categoriesBlock, /allow\s+update:\s*if\s+isConfigWriter\(\)/);
  assert.match(categoriesBlock, /allow\s+delete:\s*if\s+false;/);
  assert.match(categoriesBlock, /exists\(\/databases\/\$\(database\)\/documents\/categories\/\$\(incoming\(\)\.parentCategoryId\)\)/);

  const productsBlock = rulesContent.slice(
    rulesContent.indexOf('match /products/{productId}'),
    rulesContent.indexOf('// Active Phase 06 Customer Cart, Wishlist & Order Architecture'),
  );
  assert.match(productsBlock, /allow\s+get:\s*if\s+isValidId\(productId\)\s*&&\s*\(existing\(\)\.status\s*==\s*'published'\s*\|\|\s*isAdminPanelMember\(\)\);/);
  assert.match(productsBlock, /allow\s+list:\s*if\s+existing\(\)\.status\s*==\s*'published'\s*\|\|\s*isAdminPanelMember\(\);/);
  assert.match(productsBlock, /allow\s+create:\s*if\s+isConfigWriter\(\)/);
  assert.match(productsBlock, /allow\s+update:\s*if\s+isConfigWriter\(\)/);
  assert.match(productsBlock, /allow\s+delete:\s*if\s+false;/);
  assert.match(productsBlock, /exists\(\/databases\/\$\(database\)\/documents\/categories\/\$\(incoming\(\)\.categoryId\)\)/);

  const productValidatorFn = rulesContent.slice(
    rulesContent.indexOf('function isValidProductDoc'),
    rulesContent.indexOf('function isValidIndianPincode'),
  );
  assert.ok(productValidatorFn.includes('hasOnly('));
  assert.match(productValidatorFn, /data\.status\s*!=\s*'published'\s*\|\|\s*data\.imageUrls\.size\(\)\s*>=\s*1/);
  assert.match(productValidatorFn, /data\.compareAtPrice\s*>\s*data\.sellingPrice/);
  assert.match(productValidatorFn, /data\.currency\s*==\s*'INR'/);
  assert.match(productValidatorFn, /isValidHttpsUrl\(data\.imageUrls\[0\]\)/);
});

test('firestore.rules enforces Phase 06 owner-only addresses/carts/wishlists, strict field allowlists, and client write-deny on orders & payments', () => {
  // Indian PIN & phone regex helpers
  assert.match(rulesContent, /pin\.matches\('\^\[1-9\]\[0-9\]\{5\}\$'\)/);
  assert.match(rulesContent, /phone\.matches\('\^\[6-9\]\[0-9\]\{9\}\$'\)/);

  // Cart items strictly allow only qty, addedAt, updatedAt (no prices, totals, ownerUid)
  const cartFn = rulesContent.slice(
    rulesContent.indexOf('function isValidCartItemDoc'),
    rulesContent.indexOf('function isValidWishlistItemDoc'),
  );
  assert.match(cartFn, /hasOnly\(\['qty',\s*'addedAt',\s*'updatedAt'\]\)/);
  assert.match(cartFn, /data\.qty\s*>=\s*1\s*&&\s*data\.qty\s*<=\s*99/);

  // Cart rules are strictly owner-only (no admin override on cart mutations)
  const cartBlock = rulesContent.slice(
    rulesContent.indexOf('match /carts/{userId}'),
    rulesContent.indexOf('match /wishlists/{userId}'),
  );
  assert.equal(cartBlock.includes('isAdmin'), false);
  assert.match(cartBlock, /allow\s+read,\s*write:\s*if\s+false;/);
  assert.match(cartBlock, /isOwner\(userId\)/);

  // Wishlist items allow only addedAt and deny update
  const wishlistBlock = rulesContent.slice(
    rulesContent.indexOf('match /wishlists/{userId}'),
    rulesContent.indexOf('match /orders/{orderId}'),
  );
  assert.match(wishlistBlock, /allow\s+update:\s*if\s+false;/);
  assert.match(wishlistBlock, /isValidWishlistItemDoc\(incoming\(\)\)/);

  // Orders are strictly owner or admin read-only; zero client create/update/delete
  const ordersBlock = rulesContent.slice(
    rulesContent.indexOf('match /orders/{orderId}'),
    rulesContent.indexOf('match /payments/{paymentId}'),
  );
  assert.match(ordersBlock, /existing\(\)\.ownerUid\s*==\s*request\.auth\.uid/);
  assert.match(ordersBlock, /isAdminPanelMember\(\)/);
  assert.match(ordersBlock, /allow\s+create:\s*if\s+false;/);
  assert.match(ordersBlock, /allow\s+update:\s*if\s+false;/);
  assert.match(ordersBlock, /allow\s+delete:\s*if\s+false;/);
});

