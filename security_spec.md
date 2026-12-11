# VEYORA Phase 04–06 — Firestore Security Specification

## 1. Data Invariants

1. **Default Deny**: Any unmatched path and all remaining unimplemented commerce collections (`suppliers`, root `addresses`, `payments`, `shipments`, `reviews`, plus container docs `carts/{uid}` and `wishlists/{uid}`) deny all client reads and writes.
2. **Public vs Private Config Isolation**: Public storefront visitors may `get` only `config/storefront`, `config/navigation`, and `config/seo`. Listing `/config` is denied, and deleting config documents is denied.
3. **Custom Claims Authority**: Only Firebase Auth users with `email_verified == true` AND verified custom claims (`admin == true` or `role == 'admin'` or `role == 'editor'`) may write to `/config/{storefront|navigation|seo}`, `/categories/{categoryId}`, `/products/{productId}`, or append `/adminAuditLogs/{logId}`. Support users (`role == 'support'`) receive read-only admin visibility and NEVER write permissions.
4. **No Client Self-Elevation**: `/users/{userId}` strictly allowlists non-privileged profile fields (`uid`, `email`, `displayName`, `photoUrl`, `providerIds`, `createdAt`, `updatedAt`, `lastLoginAt`). Shadow fields such as `role` or `isAdmin` are explicitly rejected.
5. **PII Isolation**: `/users/{userId}` documents contain email addresses and can only be read by `request.auth.uid == userId` (owner) or a verified `admin`. `/users/{userId}/addresses/{addressId}` is strictly owner-only (`request.auth.uid == userId`).
6. **Catalogue Public Boundary**:
   - `/categories/{categoryId}` allows public `get` and `list` ONLY when `resource.data.isActive == true`.
   - `/products/{productId}` allows public `get` and `list` ONLY when `resource.data.status == 'published'`.
7. **Catalogue Integrity & Pricing Truthfulness**:
   - `sellingPrice >= 0`; `compareAtPrice > sellingPrice` when non-null; published products require `imageUrls[0]` HTTPS; no hard deletes on categories/products.
8. **Customer Persistent Cart (`carts/{userId}/items/{productId}`)**:
   - Strictly owner-only (`request.auth.uid == userId`); administrators cannot read or modify customer carts.
   - Strict field allowlist `['qty', 'addedAt', 'updatedAt']` ONLY; `qty` must be an integer `1..99`. Client-supplied prices, titles, totals, discounts, or `ownerUid` are rejected.
9. **Customer Wishlist (`wishlists/{userId}/items/{productId}`)**:
   - Strictly owner-only (`request.auth.uid == userId`); field allowlist `['addedAt']` ONLY (`update` denied).
10. **Customer Address Book (`users/{userId}/addresses/{addressId}`)**:
    - Strictly owner-only (`request.auth.uid == userId`); validates Indian 6-digit PIN (`^[1-9][0-9]{5}$`), Indian 10-digit mobile (`^[6-9][0-9]{9}$`), `countryCode == 'IN'`, and bounded string lengths.
11. **Orders & Payments (`orders/{orderId}`, `payments/{paymentId}`)**:
    - `/orders/{orderId}` permits read ONLY by owner (`resource.data.ownerUid == request.auth.uid`) or verified admin panel members (`admin`/`editor`/`support`). Client-side `create`, `update`, and `delete` are unconditionally denied (`if false`).
    - `/payments/{paymentId}` denies all client reads and writes (`if false`).
12. **Immutable Audit Trail**: `/adminAuditLogs/{logId}` is append-only for verified `admin`/`editor` actors; updates and deletes are denied.

## 2. Adversarial Payloads (Must All Return PERMISSION_DENIED)

1. **Unauthenticated Config, Catalogue, Cart, Wishlist, Address, or Order Write**.
2. **Customer Role Catalogue or Admin Audit Write**.
3. **Support Role Catalogue or Order Mutation**.
4. **Unverified Email Admin Spoof**.
5. **Public Draft / Archived Product or Inactive Category Read**.
6. **Misrepresented Compare-At Price or Negative Selling Price**.
7. **Unsafe Image URL (`javascript:`, `data:`) Injection**.
8. **Shadow Private Field Injection (`role`, `isAdmin`, `supplierCost`)**.
9. **Cross-Customer Cart, Wishlist, or Address Read/Write (User A accessing User B's UID path)**.
10. **Admin Modifying Customer Cart (`carts/{customerUid}/items/{productId}`)**: Must be denied.
11. **Cart Price/Total Tampering or Invalid Quantity (`qty: 0`, `qty: 100`, `qty: 1.5`, extra `price` field)**.
12. **Wishlist Extra-Field Injection (writing `price`, `name`, or `discount` into `wishlists/{uid}/items/{id}`)**: Must be denied.
13. **Invalid Indian PIN (`012345`, `56001`) or Phone (`1234567890`) in Address Document**: Must be denied.
14. **Client-Side Order Creation, Status Update, Total Tampering, or Deletion on `/orders/{orderId}`**: Must be denied.
15. **Cross-Customer Order Read (User A reading User B's order)**: Must be denied.
16. **Any Client Read/Write on `/payments/{id}`, `/suppliers/{id}`, `/shipments/{id}`, `/reviews/{id}`**: Must be denied.
