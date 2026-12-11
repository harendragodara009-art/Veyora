import { z } from 'zod';
import { documentIdSchema, skuSchema } from './catalogue.schema.ts';

// =============================================================================
// VEYORA Phase 07 — Authoritative Inventory, Ledger & Customer Availability Schemas
// =============================================================================

export const INVENTORY_STATUSES = [
  'unconfigured',
  'in_stock',
  'low_stock',
  'out_of_stock',
  'tracking_disabled',
] as const;
export type InventoryStatus = (typeof INVENTORY_STATUSES)[number];

export const CUSTOMER_AVAILABILITY_STATES = [
  'available',
  'unavailable',
  'confirming',
  'tracking_disabled',
] as const;
export type CustomerAvailabilityState = (typeof CUSTOMER_AVAILABILITY_STATES)[number];

export const INVENTORY_MOVEMENT_TYPES = [
  'INITIAL_STOCK',
  'STOCK_RECEIVED',
  'STOCK_ADJUSTMENT',
  'DAMAGE_REMOVAL',
  'ORDER_RESERVATION',
  'ORDER_RELEASE',
  'ORDER_FULFILMENT',
  'CORRECTION',
] as const;
export type InventoryMovementType = (typeof INVENTORY_MOVEMENT_TYPES)[number];

export const INVENTORY_REFERENCE_TYPES = [
  'manual',
  'physical_count',
  'damage_report',
  'order',
  'system_config',
] as const;
export type InventoryReferenceType = (typeof INVENTORY_REFERENCE_TYPES)[number];

export const MAX_INVENTORY_UNITS = 1_000_000;

export const nonNegativeIntSchema = z
  .number({ message: 'Quantity must be a whole number.' })
  .int('Quantity must be a whole number.')
  .min(0, 'Quantity cannot be negative.')
  .max(MAX_INVENTORY_UNITS, `Quantity cannot exceed ${MAX_INVENTORY_UNITS.toLocaleString('en-IN')}.`);

export const positiveIntSchema = z
  .number({ message: 'Quantity must be a whole number.' })
  .int('Quantity must be a whole number.')
  .min(1, 'Quantity must be at least 1.')
  .max(MAX_INVENTORY_UNITS, `Quantity cannot exceed ${MAX_INVENTORY_UNITS.toLocaleString('en-IN')}.`);

export const signedAdjustmentDeltaSchema = z
  .number({ message: 'Adjustment delta must be a non-zero whole number.' })
  .int('Adjustment delta must be a whole number.')
  .refine((n) => n !== 0, 'Adjustment delta cannot be zero.')
  .refine(
    (n) => Math.abs(n) <= MAX_INVENTORY_UNITS,
    `Adjustment magnitude cannot exceed ${MAX_INVENTORY_UNITS.toLocaleString('en-IN')}.`,
  );

export const inventoryIdempotencyKeySchema = z
  .string()
  .trim()
  .min(8, 'Idempotency key must be at least 8 characters.')
  .max(128, 'Idempotency key must be 128 characters or fewer.')
  .regex(/^[a-zA-Z0-9_:\-]+$/, 'Idempotency key contains unsupported characters.');

export const inventoryReasonSchema = z
  .string()
  .trim()
  .min(3, 'A clear operational reason (at least 3 characters) is required.')
  .max(300, 'Reason must be 300 characters or fewer.');

export const lowStockThresholdSchema = z
  .union([
    z
      .number({ message: 'Low-stock threshold must be a whole number.' })
      .int('Low-stock threshold must be a whole number.')
      .min(0, 'Low-stock threshold cannot be negative.')
      .max(MAX_INVENTORY_UNITS, 'Low-stock threshold is too large.'),
    z.null(),
  ])
  .default(null);

// =============================================================================
// Authoritative Persisted Inventory Record (`inventory/{productId}`)
// Note: `available` is NEVER stored independently — always derived as `onHand - reserved`.
// =============================================================================

export const inventoryRecordSchema = z
  .object({
    productId: documentIdSchema,
    skuSnapshot: skuSchema,
    trackingEnabled: z.boolean(),
    onHand: nonNegativeIntSchema,
    reserved: nonNegativeIntSchema,
    lowStockThreshold: lowStockThresholdSchema,
    updatedAt: z.string().min(1),
    updatedBy: documentIdSchema,
    version: z.number().int().min(1),
  })
  .refine((data) => data.onHand >= data.reserved, {
    message: 'On-hand physical stock cannot be less than reserved stock.',
    path: ['onHand'],
  });

export type InventoryRecord = z.infer<typeof inventoryRecordSchema>;

export interface InventoryRecordView extends InventoryRecord {
  available: number;
  status: InventoryStatus;
}

// =============================================================================
// Public Non-Sensitive Availability Projection (`productAvailability/{productId}`)
// Contains ZERO stock counts, reserved counts, supplier costs, or operator info.
// =============================================================================

export const publicAvailabilityRecordSchema = z
  .object({
    productId: documentIdSchema,
    availabilityState: z.enum(CUSTOMER_AVAILABILITY_STATES),
    trackingEnabled: z.boolean(),
    updatedAt: z.string().min(1),
  })
  .strict();

export type PublicAvailabilityRecord = z.infer<typeof publicAvailabilityRecordSchema>;

export function toPublicAvailabilityApiItem(
  record: PublicAvailabilityRecord,
): PublicAvailabilityRecord {
  return publicAvailabilityRecordSchema.parse({
    productId: record.productId,
    availabilityState: record.availabilityState,
    trackingEnabled: record.trackingEnabled,
    updatedAt: record.updatedAt,
  });
}

export interface CustomerAvailabilityView {
  productId: string;
  state: CustomerAvailabilityState;
  label: 'Available' | 'Currently unavailable' | 'Availability being confirmed';
  canCheckoutTracked: boolean;
}

// =============================================================================
// Append-Only Inventory Movement Ledger (`inventoryMovements/{movementId}`)
// =============================================================================

export const inventoryMovementRecordSchema = z.object({
  movementId: documentIdSchema,
  productId: documentIdSchema,
  skuSnapshot: skuSchema,
  productNameSnapshot: z.string().trim().min(1).max(160),
  movementType: z.enum(INVENTORY_MOVEMENT_TYPES),
  quantityDelta: z.number().int(),
  onHandBefore: nonNegativeIntSchema,
  onHandAfter: nonNegativeIntSchema,
  reservedBefore: nonNegativeIntSchema,
  reservedAfter: nonNegativeIntSchema,
  reason: inventoryReasonSchema,
  referenceType: z.enum(INVENTORY_REFERENCE_TYPES),
  referenceId: z.string().trim().max(128).nullable(),
  idempotencyKey: inventoryIdempotencyKeySchema,
  actorUid: documentIdSchema,
  createdAt: z.string().min(1),
});

export type InventoryMovementRecord = z.infer<typeof inventoryMovementRecordSchema>;

// =============================================================================
// Strict Admin Inventory Mutation Payloads
// (NEVER accept client-supplied before/after quantities, actorUid, or version)
// =============================================================================

export const initializeInventoryInputSchema = z
  .object({
    initialQuantity: nonNegativeIntSchema,
    lowStockThreshold: lowStockThresholdSchema.optional().default(null),
    trackingEnabled: z.boolean().optional().default(true),
    reason: inventoryReasonSchema,
    idempotencyKey: inventoryIdempotencyKeySchema,
  })
  .strict();

export const receiveStockInputSchema = z
  .object({
    quantity: positiveIntSchema,
    reason: inventoryReasonSchema,
    referenceId: z.string().trim().max(128).optional().nullable(),
    idempotencyKey: inventoryIdempotencyKeySchema,
  })
  .strict();

export const ADJUSTMENT_MOVEMENT_TYPES = [
  'STOCK_ADJUSTMENT',
  'DAMAGE_REMOVAL',
  'CORRECTION',
] as const;

export const adjustStockInputSchema = z
  .object({
    movementType: z.enum(ADJUSTMENT_MOVEMENT_TYPES),
    quantityDelta: signedAdjustmentDeltaSchema,
    reason: inventoryReasonSchema,
    referenceType: z
      .enum(['manual', 'physical_count', 'damage_report'])
      .optional()
      .default('manual'),
    referenceId: z.string().trim().max(128).optional().nullable(),
    idempotencyKey: inventoryIdempotencyKeySchema,
  })
  .strict()
  .refine(
    (data) => data.movementType !== 'DAMAGE_REMOVAL' || data.quantityDelta < 0,
    {
      message: 'Damage removal must specify a negative quantity delta.',
      path: ['quantityDelta'],
    },
  );

export const updateInventoryTrackingInputSchema = z
  .object({
    trackingEnabled: z.boolean().optional(),
    lowStockThreshold: z
      .union([
        z.number().int().min(0).max(MAX_INVENTORY_UNITS),
        z.null(),
      ])
      .optional(),
    reason: inventoryReasonSchema,
    idempotencyKey: inventoryIdempotencyKeySchema,
  })
  .strict()
  .refine(
    (data) => data.trackingEnabled !== undefined || data.lowStockThreshold !== undefined,
    {
      message: 'Provide trackingEnabled and/or lowStockThreshold to update.',
    },
  );

export type InitializeInventoryInput = z.infer<typeof initializeInventoryInputSchema>;
export type ReceiveStockInput = z.infer<typeof receiveStockInputSchema>;
export type AdjustStockInput = z.infer<typeof adjustStockInputSchema>;
export type UpdateInventoryTrackingInput = z.infer<typeof updateInventoryTrackingInputSchema>;

// =============================================================================
// Pure Domain Derivation & Accounting Helpers
// =============================================================================

export function computeAvailableQuantity(
  record: Pick<InventoryRecord, 'onHand' | 'reserved'>,
): number {
  const diff = Math.trunc(record.onHand) - Math.trunc(record.reserved);
  if (diff < 0) {
    throw new Error('Inventory invariant violation: available quantity cannot be negative.');
  }
  return diff;
}

/**
 * Deterministically derives one of the 5 explicit inventory states.
 * - Unconfigured is NEVER confused with Out of Stock.
 * - Low Stock ONLY triggers when an operator explicitly configured `lowStockThreshold !== null`.
 */
export function deriveInventoryStatus(
  record: Pick<InventoryRecord, 'trackingEnabled' | 'onHand' | 'reserved' | 'lowStockThreshold'> | null | undefined,
): InventoryStatus {
  if (!record) {
    return 'unconfigured';
  }
  if (!record.trackingEnabled) {
    return 'tracking_disabled';
  }
  const available = computeAvailableQuantity(record);
  if (available === 0) {
    return 'out_of_stock';
  }
  if (
    record.lowStockThreshold !== null &&
    Number.isInteger(record.lowStockThreshold) &&
    available <= record.lowStockThreshold
  ) {
    return 'low_stock';
  }
  return 'in_stock';
}

export function toInventoryRecordView(record: InventoryRecord): InventoryRecordView {
  return {
    ...record,
    available: computeAvailableQuantity(record),
    status: deriveInventoryStatus(record),
  };
}

/**
 * Derives customer-safe public availability state without exposing stock counts,
 * reserved counts, low-stock thresholds, or fabricated urgency labels.
 */
export function derivePublicAvailabilityState(
  record: Pick<InventoryRecord, 'trackingEnabled' | 'onHand' | 'reserved'> | null | undefined,
): CustomerAvailabilityState {
  if (!record) {
    return 'confirming';
  }
  if (!record.trackingEnabled) {
    return 'tracking_disabled';
  }
  const available = computeAvailableQuantity(record);
  return available > 0 ? 'available' : 'unavailable';
}

export function formatCustomerAvailabilityView(
  productId: string,
  state: CustomerAvailabilityState,
): CustomerAvailabilityView {
  switch (state) {
    case 'available':
      return {
        productId,
        state,
        label: 'Available',
        canCheckoutTracked: true,
      };
    case 'unavailable':
      return {
        productId,
        state,
        label: 'Currently unavailable',
        canCheckoutTracked: false,
      };
    case 'confirming':
      return {
        productId,
        state,
        label: 'Availability being confirmed',
        canCheckoutTracked: false,
      };
    case 'tracking_disabled':
      return {
        productId,
        state,
        label: 'Availability being confirmed',
        canCheckoutTracked: false,
      };
  }
}

export interface InventoryOperationalSummary {
  totalCatalogueProducts: number;
  inventoryConfiguredCount: number;
  inventoryUnconfiguredCount: number;
  inventoryConfiguredPercent: number | null;
  trackedProductsCount: number;
  trackingDisabledCount: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalPhysicalUnits: number;
  totalReservedUnits: number;
  totalAvailableTrackedUnits: number;
}

/**
 * Server-derived operational summary.
 * Never counts unconfigured products as zero physical stock and never invents statistics.
 */
export function summarizeInventoryMetrics(
  productIds: readonly string[],
  inventoryByProductId: ReadonlyMap<string, InventoryRecord>,
): InventoryOperationalSummary {
  const totalCatalogueProducts = productIds.length;
  let inventoryConfiguredCount = 0;
  let inventoryUnconfiguredCount = 0;
  let trackedProductsCount = 0;
  let trackingDisabledCount = 0;
  let inStockCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let totalPhysicalUnits = 0;
  let totalReservedUnits = 0;
  let totalAvailableTrackedUnits = 0;

  for (const productId of productIds) {
    const rec = inventoryByProductId.get(productId) ?? null;
    if (!rec) {
      inventoryUnconfiguredCount += 1;
      continue;
    }

    inventoryConfiguredCount += 1;
    totalPhysicalUnits += rec.onHand;
    totalReservedUnits += rec.reserved;

    const status = deriveInventoryStatus(rec);
    if (status === 'tracking_disabled') {
      trackingDisabledCount += 1;
    } else {
      trackedProductsCount += 1;
      totalAvailableTrackedUnits += computeAvailableQuantity(rec);
      if (status === 'in_stock') inStockCount += 1;
      else if (status === 'low_stock') lowStockCount += 1;
      else if (status === 'out_of_stock') outOfStockCount += 1;
    }
  }

  const inventoryConfiguredPercent =
    totalCatalogueProducts > 0
      ? Number(((inventoryConfiguredCount / totalCatalogueProducts) * 100).toFixed(1))
      : null;

  return {
    totalCatalogueProducts,
    inventoryConfiguredCount,
    inventoryUnconfiguredCount,
    inventoryConfiguredPercent,
    trackedProductsCount,
    trackingDisabledCount,
    inStockCount,
    lowStockCount,
    outOfStockCount,
    totalPhysicalUnits,
    totalReservedUnits,
    totalAvailableTrackedUnits,
  };
}
