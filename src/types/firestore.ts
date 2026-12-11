import { z } from 'zod';
import {
  brandConfigSchema,
  footerColumnSchema,
  footerConfigSchema,
  headerConfigSchema,
  homepageConfigSchema,
  categoryNavItemSchema,
  mobileNavConfigSchema,
  navigationItemSchema,
  policiesConfigSchema,
  seoConfigSchema,
  themeConfigSchema,
} from '../config/storefront.schema';

/**
 * VEYORA — Phase 04 Firestore Data Architecture & Role Schemas
 *
 * Only core configuration persistence (`config/storefront`, `config/navigation`,
 * `config/seo`) and minimum user/admin profile documents (`users/{uid}`) are
 * actively read/written in Phase 04. All other commerce collections are documented
 * and kept deny-by-default in `firestore.rules`.
 */

export const USER_ROLES = ['admin', 'editor', 'support', 'customer'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ADMIN_PANEL_ROLES: readonly UserRole[] = ['admin', 'editor', 'support'] as const;
export const CONFIG_WRITE_ROLES: readonly UserRole[] = ['admin', 'editor'] as const;

export const userRoleSchema = z.enum(USER_ROLES);

export const FIRESTORE_COLLECTIONS = {
  // Core configuration (Active in Phase 04)
  config: 'config',
  // Store catalogue (Reserved — denied by default in Phase 04)
  categories: 'categories',
  products: 'products',
  suppliers: 'suppliers',
  // Customer (users active minimum profile in Phase 04; others reserved)
  users: 'users',
  carts: 'carts',
  wishlists: 'wishlists',
  addresses: 'addresses',
  // Commerce & Inventory (Phase 06–07)
  inventory: 'inventory',
  inventoryMovements: 'inventoryMovements',
  inventoryIdempotency: 'inventoryIdempotency',
  productAvailability: 'productAvailability',
  orders: 'orders',
  payments: 'payments',
  shipments: 'shipments',
  reviews: 'reviews',
  // Administration (Audit log append-only for verified admin/editor)
  adminAuditLogs: 'adminAuditLogs',
} as const;

export const CONFIG_DOC_IDS = {
  storefront: 'storefront',
  navigation: 'navigation',
  seo: 'seo',
} as const;

export interface FirestoreCollectionArchitectureEntry {
  collection: string;
  group: 'Core configuration' | 'Store catalogue' | 'Customer' | 'Commerce' | 'Administration';
  phase04Status: 'active' | 'reserved-denied';
  readPolicy: string;
  writePolicy: string;
}

export const FIRESTORE_COLLECTION_ARCHITECTURE: readonly FirestoreCollectionArchitectureEntry[] = [
  {
    collection: 'config/storefront',
    group: 'Core configuration',
    phase04Status: 'active',
    readPolicy: 'Public storefront read',
    writePolicy: 'Verified custom claim (admin, editor)',
  },
  {
    collection: 'config/navigation',
    group: 'Core configuration',
    phase04Status: 'active',
    readPolicy: 'Public storefront read',
    writePolicy: 'Verified custom claim (admin, editor)',
  },
  {
    collection: 'config/seo',
    group: 'Core configuration',
    phase04Status: 'active',
    readPolicy: 'Public storefront read',
    writePolicy: 'Verified custom claim (admin, editor)',
  },
  {
    collection: 'users',
    group: 'Customer',
    phase04Status: 'active',
    readPolicy: 'Self (owner) or verified admin',
    writePolicy: 'Self (owner, verified email, strictly non-privileged profile fields only)',
  },
  {
    collection: 'adminAuditLogs',
    group: 'Administration',
    phase04Status: 'active',
    readPolicy: 'Verified custom claim (admin)',
    writePolicy: 'Append-only create by verified custom claim (admin, editor)',
  },
  {
    collection: 'categories',
    group: 'Store catalogue',
    phase04Status: 'active',
    readPolicy: 'Public read for active categories (isActive == true); full read for verified admin/editor/support',
    writePolicy: 'Verified custom claim (admin, editor); delete denied (deactivate via isActive)',
  },
  {
    collection: 'products',
    group: 'Store catalogue',
    phase04Status: 'active',
    readPolicy: 'Public read for published products (status == published); full read for verified admin/editor/support',
    writePolicy: 'Verified custom claim (admin, editor); delete denied (archive via status)',
  },
  {
    collection: 'inventory/{productId}',
    group: 'Commerce',
    phase04Status: 'active',
    readPolicy: 'Verified admin panel member only (customers strictly denied)',
    writePolicy: 'Verified admin claim only via server-validated atomic commits; delete denied',
  },
  {
    collection: 'inventoryMovements/{movementId}',
    group: 'Commerce',
    phase04Status: 'active',
    readPolicy: 'Verified admin panel member only (customers strictly denied)',
    writePolicy: 'Append-only create by verified admin claim; update and delete permanently denied',
  },
  {
    collection: 'productAvailability/{productId}',
    group: 'Store catalogue',
    phase04Status: 'active',
    readPolicy: 'Public non-sensitive availability state only (zero stock quantities or internal metadata)',
    writePolicy: 'Verified admin claim atomically synchronized with inventory/{productId}; delete denied',
  },
  {
    collection: 'suppliers',
    group: 'Store catalogue',
    phase04Status: 'reserved-denied',
    readPolicy: 'Denied by default until supplier phase',
    writePolicy: 'Denied by default until supplier phase',
  },
  {
    collection: 'carts/{uid}/items/{productId}',
    group: 'Customer',
    phase04Status: 'active',
    readPolicy: 'Owner only (verified UID path match)',
    writePolicy: 'Owner only; strict allowlist (qty 1..99, addedAt, updatedAt) — no client prices or admin edits',
  },
  {
    collection: 'wishlists/{uid}/items/{productId}',
    group: 'Customer',
    phase04Status: 'active',
    readPolicy: 'Owner only (verified UID path match)',
    writePolicy: 'Owner only; strict allowlist (addedAt) — no client product details or prices',
  },
  {
    collection: 'users/{uid}/addresses/{addressId}',
    group: 'Customer',
    phase04Status: 'active',
    readPolicy: 'Owner only (verified UID path match)',
    writePolicy: 'Owner only; Indian PIN & phone validated, atomic default-address switching',
  },
  {
    collection: 'orders/{orderId}',
    group: 'Commerce',
    phase04Status: 'active',
    readPolicy: 'Owner only (resource.data.ownerUid == auth.uid) or verified admin panel member',
    writePolicy: 'Create/delete denied to all clients; verified admin fulfilment status transitions only (snapshots & paymentStatus immutable)',
  },
  {
    collection: 'payments/{paymentId}',
    group: 'Commerce',
    phase04Status: 'reserved-denied',
    readPolicy: 'Denied to all clients (server-only payment references)',
    writePolicy: 'Denied to all clients (server-only verified payment settlement)',
  },
  {
    collection: 'shipments',
    group: 'Commerce',
    phase04Status: 'reserved-denied',
    readPolicy: 'Denied by default (server-only)',
    writePolicy: 'Denied by default (server-only)',
  },
  {
    collection: 'reviews',
    group: 'Commerce',
    phase04Status: 'reserved-denied',
    readPolicy: 'Denied by default until reviews phase',
    writePolicy: 'Denied by default until reviews phase',
  },
] as const;

const uidSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid UID format');

/**
 * Public storefront config stored at `config/storefront`.
 * Deliberately excludes private admin navigation (`adminGroups`) and internal integration descriptors.
 */
export const storefrontPublicConfigDocSchema = z.object({
  schemaVersion: z.string().min(1).max(40),
  phaseLabel: z.string().min(1).max(120),
  brand: brandConfigSchema,
  theme: themeConfigSchema,
  homepage: homepageConfigSchema,
  policies: policiesConfigSchema,
  updatedBy: uidSchema.optional(),
});

/**
 * Public navigation config stored at `config/navigation`.
 * Excludes private `adminGroups` so public visitors only read customer storefront navigation.
 */
export const navigationPublicConfigDocSchema = z.object({
  schemaVersion: z.string().min(1).max(40),
  header: headerConfigSchema,
  primaryCustomerNav: z.array(navigationItemSchema).min(1).max(6),
  categoryNav: z.array(categoryNavItemSchema).min(1).max(8),
  mobileNav: mobileNavConfigSchema,
  footerColumns: z.array(footerColumnSchema).min(1),
  footer: footerConfigSchema,
  updatedBy: uidSchema.optional(),
});

/**
 * Public SEO defaults stored at `config/seo`.
 */
export const seoPublicConfigDocSchema = seoConfigSchema.extend({
  schemaVersion: z.string().min(1).max(40),
  updatedBy: uidSchema.optional(),
});

/**
 * Minimum user/admin profile stored at `users/{uid}`.
 * Notice: NO `role` or `isAdmin` field is trusted or accepted here — authorization
 * is strictly controlled by verified Firebase Custom Claims.
 */
export const userProfileDocSchema = z.object({
  uid: uidSchema,
  email: z.string().email().max(254),
  displayName: z.string().max(120),
  photoUrl: z.string().max(500).optional().default(''),
  providerIds: z.array(z.string().min(1).max(40)).max(6),
});

export type StorefrontPublicConfigDoc = z.infer<typeof storefrontPublicConfigDocSchema>;
export type NavigationPublicConfigDoc = z.infer<typeof navigationPublicConfigDocSchema>;
export type SeoPublicConfigDoc = z.infer<typeof seoPublicConfigDocSchema>;
export type UserProfileDoc = z.infer<typeof userProfileDocSchema>;

export interface VerifiedAdminSession {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  role: UserRole;
  isAdmin: boolean;
  canAccessAdmin: boolean;
  canWriteConfig: boolean;
  claimsSource: 'firebase-custom-claims';
}
