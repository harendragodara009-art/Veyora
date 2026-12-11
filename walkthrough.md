# Security Summary

This Phase 07.1 security audit and data-integrity hardening pass reviewed the VEYORA Phase 01–07 codebase across Firestore security rules, Firebase ID-token verification, RBAC middleware, inventory and fulfilment APIs, repository concurrency handling, public availability endpoints, customer order responses, error sanitization, and payment safety controls.

### Key Protections Strengthened

- **Atomic Order & Inventory Commits**: Unified order fulfilment updates (`orders/{orderId}`) and inventory ledger mutations (`inventory`, `inventoryMovements`, `inventoryIdempotency`, `productAvailability`, `adminAuditLogs`) into a single atomic Firestore `:commit` batch guarded by optimistic concurrency preconditions (`updateTime`), preventing split-brain states when concurrent writes collide.
- **Reservation Enforcement Before Shipment**: Blocked transitions to `shipped` unless an order holds an active inventory reservation (`inventoryReservationStatus === 'reserved'`), enforced in both the fulfilment service and `firestore.rules`.
- **Safe Availability & Tracking-Disabled Handling**: Closed an oversell gap where `trackingEnabled=false` behaved as unlimited sellable stock; untracked products now fail closed at checkout (`allowed: false`, `checkoutReady: false`) and cannot be silently reserved until an explicit store availability policy is configured.
- **Public Availability Data Minimization & Visibility Filtering**: Filtered public availability endpoints strictly against published products in active categories (omitting draft, archived, inactive, or nonexistent IDs and returning `404` on single-product probes) and restricted responses to 4 non-sensitive fields (`productId`, `availabilityState`, `trackingEnabled`, `updatedAt`).
- **Customer Order Sanitization**: Stripped internal operational fields (`fulfilmentHistory`, admin notes, `actorUid`, `idempotencyKey`, `paymentProviderRef`, `inventoryReservationStatus`) from customer order list and detail endpoints.
- **Idempotency & Ledger Invariants**: Added strict action-matching checks on idempotency replay (`409 inventory/idempotency-action-mismatch`), replaced non-deterministic `Date.now()` fallback idempotency keys with deterministic order-transition keys, and enforced per-movement arithmetic invariants, order status/reservation transition rules, and `existsAfter` movement verification in `firestore.rules`.
- **Error Sanitization & Input Allowlisting**: Replaced raw internal error strings on `500`/`502` responses with safe client messages and constrained `/api/ai/embed-match` `imageMimeType` to `image/jpeg`, `image/png`, and `image/webp`.
- **Payment Safety Preserved**: Kept `PAYMENT_MODE=disabled` with zero live payment gateways, zero COD activation, zero fabricated credentials, and zero billing changes.

## PoC Verification

All security hardening fixes are backed by automated regression proofs in `server/security.audit.test.ts`, `server/routes/inventory.test.ts`, `src/schemas/inventory.schema.test.ts`, and `scripts/set-admin-claim.test.mjs`:

1. **Unauthenticated & Role-Gated Access Control**: Confirmed `401` without Bearer tokens on `/api/admin/inventory`, `/api/admin/fulfilment`, `/api/orders`, and `/api/checkout/quote`; confirmed `403` for non-admin customers and unverified accounts on admin inventory and fulfilment mutations.
2. **Cross-User Order Isolation & Field Sanitization**: Verified Customer B receives `403` when attempting to read Customer A's order (`GET /api/orders/:id`), and verified Customer A's response omits `fulfilmentHistory`, `actorUid`, `idempotencyKey`, `paymentProviderRef`, and `inventoryReservationStatus`.
3. **Public Availability Filtering & Minimization**: Verified draft products, archived products, products in inactive categories, and nonexistent IDs are omitted from `GET /api/inventory/availability` and return `404` from `GET /api/inventory/availability/:productId`; verified responses contain strictly the 4 permitted public fields with zero `onHandQuantity`, `reservedQuantity`, `availableQuantity`, or `lowStockThreshold`.
4. **Atomic Rollback on Concurrent Order/Inventory Conflict**: Simulated a concurrent version conflict on the order document during `reserve` and `ship` mutations and verified the single atomic batch rejects with `409`, leaving both the inventory record (`onHandQuantity`, `reservedQuantity`, movement count) and order record completely unchanged.
5. **Reservation Required Before Shipment**: Attempted to transition an unreserved order directly to `shipped` and verified rejection with `409 orders/reservation-required-before-ship`.
6. **Cross-Action Idempotency Reuse Blocked**: Reused an idempotency key from `receive` on an `adjust` mutation and verified `409 inventory/idempotency-action-mismatch` with zero balance mutation.
7. **Tracking-Disabled Checkout & Reservation Fail-Closed**: Verified products with `trackingEnabled=false` return `allowed: false` / `checkoutReady: false` in `POST /api/checkout/quote` and return `400 inventory/tracking-disabled-cannot-reserve` on reservation attempts.
8. **Strict Schema & Rules Enforcement**: Verified client-supplied `availableQuantity`, `onHandQuantity`, `status`, or `unitPrice` overrides are rejected with `400`, `firestore.rules` passes `npx eslint firestore.rules` with 0 errors, and `GET /api/payments/config` confirms `paymentMode: "disabled"`.
