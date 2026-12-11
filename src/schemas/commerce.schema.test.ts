import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addressInputSchema,
  adminOrderStatusUpdateSchema,
  buildOrderItemSnapshot,
  calculateCartSubtotalPaiseSafe,
  canTransitionOrderStatus,
  cartItemWriteSchema,
  cartQuantitySchema,
  checkoutQuoteRequestSchema,
  createShippingAddressSnapshot,
  customerLoginSchema,
  customerRegisterSchema,
  isQuoteExpired,
  normalizeIndianPhone,
  orderRecordSchema,
} from './commerce.schema.ts';
import {
  configureAnalytics,
  isAnalyticsEnabled,
  sanitizeAnalyticsPayload,
  trackStorefrontEvent,
  type StorefrontAnalyticsPayload,
} from '../lib/analytics.ts';

test('customerRegisterSchema enforces name, valid email, password strength, and matching confirmation', () => {
  const valid = customerRegisterSchema.safeParse({
    fullName: 'Ananya Sharma',
    email: 'Ananya@Example.COM',
    password: 'Password123',
    confirmPassword: 'Password123',
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.email, 'ananya@example.com');
  }

  // Weak password without number
  assert.equal(
    customerRegisterSchema.safeParse({
      fullName: 'Ananya Sharma',
      email: 'ananya@example.com',
      password: 'PasswordOnly',
      confirmPassword: 'PasswordOnly',
    }).success,
    false,
  );

  // Mismatched confirmation
  assert.equal(
    customerRegisterSchema.safeParse({
      fullName: 'Ananya Sharma',
      email: 'ananya@example.com',
      password: 'Password123',
      confirmPassword: 'Password456',
    }).success,
    false,
  );

  // Login schema rejects malformed email
  assert.equal(
    customerLoginSchema.safeParse({ email: 'not-an-email', password: 'secret' }).success,
    false,
  );
});

test('Indian phone normalization and addressInputSchema validate 6-digit PIN and 10-digit mobile', () => {
  assert.equal(normalizeIndianPhone('+91 98765-43210'), '9876543210');
  assert.equal(normalizeIndianPhone('09876543210'), '9876543210');

  const valid = addressInputSchema.safeParse({
    label: 'Home',
    recipientName: 'Rohan Kulkarni',
    phone: '+91 98201 12345',
    addressLine1: '14B Indiranagar 100 Feet Road',
    addressLine2: 'HAL 2nd Stage',
    landmark: 'Near Metro Station',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    countryCode: 'IN',
    isDefault: true,
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.phone, '9820112345');
  }

  // PIN starting with 0 must fail
  assert.equal(
    addressInputSchema.safeParse({
      label: 'Home',
      recipientName: 'Rohan Kulkarni',
      phone: '9820112345',
      addressLine1: '14B Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '060038',
    }).success,
    false,
  );

  // Mobile starting with 5 must fail
  assert.equal(
    addressInputSchema.safeParse({
      label: 'Home',
      recipientName: 'Rohan Kulkarni',
      phone: '5820112345',
      addressLine1: '14B Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
    }).success,
    false,
  );
});

test('cart schemas enforce integer bounds 1..99 and strictly reject price/total tampering fields', () => {
  assert.equal(cartQuantitySchema.safeParse(1).success, true);
  assert.equal(cartQuantitySchema.safeParse(99).success, true);
  assert.equal(cartQuantitySchema.safeParse(0).success, false);
  assert.equal(cartQuantitySchema.safeParse(-2).success, false);
  assert.equal(cartQuantitySchema.safeParse(100).success, false);
  assert.equal(cartQuantitySchema.safeParse(1.5).success, false);

  // Strict write schema rejects tampered client prices
  assert.equal(
    cartItemWriteSchema.safeParse({ qty: 2, sellingPrice: 1, total: 2 }).success,
    false,
  );
  assert.equal(
    checkoutQuoteRequestSchema.safeParse({ addressId: 'addr_1', subtotal: 0, discount: 999 })
      .success,
    false,
  );
});

test('paise-safe monetary calculation, quote expiry, snapshots, and order status transitions behave deterministically', () => {
  const subtotal = calculateCartSubtotalPaiseSafe([
    { unitPrice: 1999.99, qty: 2 },
    { unitPrice: 499.5, qty: 3 },
  ]);
  assert.equal(subtotal, 5498.48);

  const now = Date.parse('2026-12-10T10:00:00.000Z');
  assert.equal(isQuoteExpired({ expiresAt: '2026-12-10T10:15:00.000Z' }, now), false);
  assert.equal(isQuoteExpired({ expiresAt: '2026-12-10T09:59:59.000Z' }, now), true);

  // Order status state machine
  assert.equal(canTransitionOrderStatus('pending_payment', 'confirmed'), true);
  assert.equal(canTransitionOrderStatus('pending_payment', 'delivered'), false);
  assert.equal(canTransitionOrderStatus('delivered', 'cancelled'), false);
  assert.equal(canTransitionOrderStatus('cancelled', 'confirmed'), false);
  assert.equal(canTransitionOrderStatus('confirmed', 'confirmed'), false);

  // Strict admin status update rejects extra fields like total/paymentStatus
  assert.equal(
    adminOrderStatusUpdateSchema.safeParse({
      orderStatus: 'processing',
      total: 1,
    }).success,
    false,
  );

  // Snapshot helpers produce valid OrderRecord
  const itemSnap = buildOrderItemSnapshot({
    productId: 'prod_1',
    sku: 'VEY-FSH-101',
    productName: 'Indigo Linen Shirt',
    unitPrice: 3600,
    quantity: 2,
  });
  assert.equal(itemSnap.lineTotal, 7200);

  const addrSnap = createShippingAddressSnapshot({
    label: 'Home',
    recipientName: 'Ananya Sharma',
    phone: '9876543210',
    addressLine1: '12 Linking Road',
    addressLine2: 'Bandra West',
    landmark: '',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400050',
    countryCode: 'IN',
  });

  const parsedOrder = orderRecordSchema.safeParse({
    id: 'ord_1',
    orderNumber: 'VEY-20261210-AB12CD',
    ownerUid: 'uid_cust_1',
    idempotencyKey: 'idem_key_12345678',
    items: [itemSnap],
    subtotal: 7200,
    tax: 0,
    shipping: 0,
    total: 7200,
    currency: 'INR',
    shippingAddressSnapshot: addrSnap,
    paymentStatus: 'paid',
    orderStatus: 'confirmed',
    paymentProviderRef: 'pay_test_1',
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
  });
  assert.equal(parsedOrder.success, true);
});

test('privacy-first analytics stays disabled by default and strips all PII fields when enabled', () => {
  assert.equal(isAnalyticsEnabled(), false);
  assert.equal(trackStorefrontEvent('view_item', { productId: 'prod_1' }), false);

  const sanitized = sanitizeAnalyticsPayload({
    productId: 'prod_1',
    currency: 'INR',
    value: 3600,
    email: 'customer@example.com',
    phone: '9876543210',
    uid: 'uid_secret',
    addressLine1: 'Private St',
  });
  assert.deepEqual(sanitized, { productId: 'prod_1', currency: 'INR', value: 3600 });

  const captured: Array<{ name: string; payload: StorefrontAnalyticsPayload }> = [];
  configureAnalytics({
    enabled: true,
    sink: {
      emit(name, payload) {
        captured.push({ name, payload });
      },
    },
  });
  assert.equal(isAnalyticsEnabled(), true);
  assert.equal(trackStorefrontEvent('add_to_cart', { productId: 'prod_1', quantity: 2 }), true);
  assert.equal(captured.length, 1);
  assert.equal(captured[0]?.name, 'add_to_cart');

  // Reset back to disabled default
  configureAnalytics({ enabled: false });
  assert.equal(isAnalyticsEnabled(), false);
});
