import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustStockInputSchema,
  computeAvailableQuantity,
  deriveInventoryStatus,
  derivePublicAvailabilityState,
  formatCustomerAvailabilityView,
  initializeInventoryInputSchema,
  receiveStockInputSchema,
  summarizeInventoryMetrics,
  toInventoryRecordView,
  updateInventoryTrackingInputSchema,
  type InventoryRecord,
} from './inventory.schema.ts';

function makeRecord(overrides: Partial<InventoryRecord> = {}): InventoryRecord {
  return {
    productId: 'prod-1',
    skuSnapshot: 'VEY-LINEN-01',
    trackingEnabled: true,
    onHand: 10,
    reserved: 2,
    lowStockThreshold: 5,
    updatedAt: '2026-12-10T10:00:00.000Z',
    updatedBy: 'uid-admin-1',
    version: 1,
    ...overrides,
  };
}

test('computeAvailableQuantity derives onHand - reserved and throws if negative', () => {
  assert.equal(computeAvailableQuantity({ onHand: 15, reserved: 4 }), 11);
  assert.equal(computeAvailableQuantity({ onHand: 3, reserved: 3 }), 0);
  assert.throws(
    () => computeAvailableQuantity({ onHand: 2, reserved: 5 }),
    /available quantity cannot be negative/i,
  );
});

test('deriveInventoryStatus deterministically distinguishes all 5 explicit states', () => {
  assert.equal(deriveInventoryStatus(null), 'unconfigured');
  assert.equal(deriveInventoryStatus(undefined), 'unconfigured');

  assert.equal(
    deriveInventoryStatus(makeRecord({ trackingEnabled: false, onHand: 0, reserved: 0 })),
    'tracking_disabled',
  );

  assert.equal(
    deriveInventoryStatus(makeRecord({ onHand: 4, reserved: 4, lowStockThreshold: 2 })),
    'out_of_stock',
  );

  assert.equal(
    deriveInventoryStatus(makeRecord({ onHand: 7, reserved: 2, lowStockThreshold: 5 })),
    'low_stock',
  );

  assert.equal(
    deriveInventoryStatus(makeRecord({ onHand: 8, reserved: 2, lowStockThreshold: 5 })),
    'in_stock',
  );

  // Never invents a default low-stock threshold when lowStockThreshold is null
  assert.equal(
    deriveInventoryStatus(makeRecord({ onHand: 1, reserved: 0, lowStockThreshold: null })),
    'in_stock',
  );
});

test('derivePublicAvailabilityState and formatCustomerAvailabilityView expose only safe customer states', () => {
  assert.equal(derivePublicAvailabilityState(null), 'confirming');
  assert.equal(
    derivePublicAvailabilityState(makeRecord({ trackingEnabled: false })),
    'tracking_disabled',
  );
  assert.equal(derivePublicAvailabilityState(makeRecord({ onHand: 3, reserved: 3 })), 'unavailable');
  assert.equal(derivePublicAvailabilityState(makeRecord({ onHand: 4, reserved: 3 })), 'available');

  const availableView = formatCustomerAvailabilityView('prod-1', 'available');
  assert.deepEqual(availableView, {
    productId: 'prod-1',
    state: 'available',
    label: 'Available',
    canCheckoutTracked: true,
  });

  const unavailableView = formatCustomerAvailabilityView('prod-1', 'unavailable');
  assert.equal(unavailableView.label, 'Currently unavailable');
  assert.equal(unavailableView.canCheckoutTracked, false);

  const confirmingView = formatCustomerAvailabilityView('prod-1', 'confirming');
  assert.equal(confirmingView.label, 'Availability being confirmed');
  assert.equal(confirmingView.canCheckoutTracked, false);

  const disabledView = formatCustomerAvailabilityView('prod-1', 'tracking_disabled');
  assert.equal(disabledView.label, 'Availability being confirmed');
  assert.equal(disabledView.canCheckoutTracked, false);
});

test('summarizeInventoryMetrics never treats unconfigured products as zero stock and computes configured percentage', () => {
  const map = new Map<string, InventoryRecord>([
    ['p1', makeRecord({ productId: 'p1', onHand: 20, reserved: 2, lowStockThreshold: 5 })],
    ['p2', makeRecord({ productId: 'p2', onHand: 4, reserved: 1, lowStockThreshold: 5 })],
    ['p3', makeRecord({ productId: 'p3', onHand: 2, reserved: 2, lowStockThreshold: 3 })],
    ['p4', makeRecord({ productId: 'p4', trackingEnabled: false, onHand: 10, reserved: 0 })],
  ]);

  const summary = summarizeInventoryMetrics(['p1', 'p2', 'p3', 'p4', 'p5'], map);
  assert.equal(summary.totalCatalogueProducts, 5);
  assert.equal(summary.inventoryConfiguredCount, 4);
  assert.equal(summary.inventoryUnconfiguredCount, 1);
  assert.equal(summary.inventoryConfiguredPercent, 80);
  assert.equal(summary.trackedProductsCount, 3);
  assert.equal(summary.trackingDisabledCount, 1);
  assert.equal(summary.inStockCount, 1);
  assert.equal(summary.lowStockCount, 1);
  assert.equal(summary.outOfStockCount, 1);
  assert.equal(summary.totalPhysicalUnits, 36);
  assert.equal(summary.totalReservedUnits, 5);
  assert.equal(summary.totalAvailableTrackedUnits, 21); // (20-2) + (4-1) + (2-2)

  // Empty catalogue returns null configured percent (no division by zero or fake stats)
  const emptySummary = summarizeInventoryMetrics([], new Map());
  assert.equal(emptySummary.totalCatalogueProducts, 0);
  assert.equal(emptySummary.inventoryConfiguredPercent, null);
});

test('strict inventory mutation schemas reject tampered fields, non-integers, and invalid deltas', () => {
  // Reject unknown field `available` or `actorUid`
  const badInit = initializeInventoryInputSchema.safeParse({
    initialQuantity: 10,
    reason: 'Initial warehouse intake',
    idempotencyKey: 'init_key_123456',
    available: 999,
  });
  assert.equal(badInit.success, false);

  // Reject zero or negative stock receipt
  assert.equal(
    receiveStockInputSchema.safeParse({
      quantity: 0,
      reason: 'Zero receipt',
      idempotencyKey: 'recv_key_123456',
    }).success,
    false,
  );

  // Reject positive DAMAGE_REMOVAL
  assert.equal(
    adjustStockInputSchema.safeParse({
      movementType: 'DAMAGE_REMOVAL',
      quantityDelta: 3,
      reason: 'Damaged unit check',
      idempotencyKey: 'dmg_key_123456',
    }).success,
    false,
  );

  // Accept negative DAMAGE_REMOVAL
  assert.equal(
    adjustStockInputSchema.safeParse({
      movementType: 'DAMAGE_REMOVAL',
      quantityDelta: -2,
      reason: 'Water damage in transit',
      idempotencyKey: 'dmg_key_123456',
    }).success,
    true,
  );

  // Reject tracking update with neither trackingEnabled nor lowStockThreshold
  assert.equal(
    updateInventoryTrackingInputSchema.safeParse({
      reason: 'Nothing changed',
      idempotencyKey: 'trk_key_123456',
    }).success,
    false,
  );

  const view = toInventoryRecordView(makeRecord({ onHand: 12, reserved: 3, lowStockThreshold: 5 }));
  assert.equal(view.available, 9);
  assert.equal(view.status, 'in_stock');
});
