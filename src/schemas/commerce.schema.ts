import { z } from 'zod';
import { documentIdSchema, moneyValueSchema, skuSchema, SUPPORTED_CURRENCIES } from './catalogue.schema';

// =============================================================================
// Customer Registration & Auth Validation Schemas
// =============================================================================

export const customerRegisterSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Enter your full name (at least 2 characters).')
      .max(120, 'Name must be 120 characters or fewer.'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Enter a valid email address.')
      .max(254, 'Email address is too long.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long.')
      .max(128, 'Password must be 128 characters or fewer.')
      .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), {
        message: 'Password must include at least one letter and one number.',
      }),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const customerLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
  password: z.string().min(1, 'Enter your password.').max(128),
});

export const customerForgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
});

export type CustomerRegisterInput = z.infer<typeof customerRegisterSchema>;
export type CustomerLoginInput = z.infer<typeof customerLoginSchema>;

// =============================================================================
// Indian Address Book Schemas (`users/{uid}/addresses/{addressId}`)
// =============================================================================

export const INDIAN_PINCODE_REGEX = /^[1-9][0-9]{5}$/;
export const INDIAN_PHONE_REGEX = /^[6-9][0-9]{9}$/;

export const INDIAN_STATES_AND_UTS = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

/**
 * Normalizes an Indian mobile number input by stripping spaces, hyphens, or leading +91 / 0.
 */
export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91') && digits.length === 13) {
    return digits.slice(3);
  }
  if (digits.startsWith('91') && digits.length === 12) {
    return digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return digits.slice(1);
  }
  return digits;
}

export const addressInputSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Address label is required (e.g., Home, Office).')
    .max(40, 'Label must be 40 characters or fewer.'),
  recipientName: z
    .string()
    .trim()
    .min(2, 'Recipient name must be at least 2 characters.')
    .max(100, 'Recipient name must be 100 characters or fewer.'),
  phone: z
    .string()
    .trim()
    .transform(normalizeIndianPhone)
    .refine(
      (val) => INDIAN_PHONE_REGEX.test(val),
      'Enter a valid 10-digit Indian mobile number starting with 6–9.',
    ),
  addressLine1: z
    .string()
    .trim()
    .min(5, 'Address line 1 must be at least 5 characters.')
    .max(160, 'Address line 1 must be 160 characters or fewer.'),
  addressLine2: z
    .string()
    .trim()
    .max(160, 'Address line 2 must be 160 characters or fewer.')
    .default(''),
  landmark: z
    .string()
    .trim()
    .max(100, 'Landmark must be 100 characters or fewer.')
    .default(''),
  city: z
    .string()
    .trim()
    .min(2, 'City is required.')
    .max(80, 'City must be 80 characters or fewer.'),
  state: z
    .string()
    .trim()
    .min(2, 'State / Union Territory is required.')
    .max(80, 'State must be 80 characters or fewer.'),
  pincode: z
    .string()
    .trim()
    .regex(INDIAN_PINCODE_REGEX, 'Enter a valid 6-digit Indian PIN code (cannot start with 0).'),
  countryCode: z.literal('IN').default('IN'),
  isDefault: z.boolean().default(false),
});

export const addressRecordSchema = addressInputSchema.extend({
  id: documentIdSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export type AddressInput = z.infer<typeof addressInputSchema>;
export type AddressRecord = z.infer<typeof addressRecordSchema>;

// =============================================================================
// Persistent Cart & Wishlist Schemas
// (Strict allowlist — NEVER accept prices, titles, totals, discounts, ownerUid)
// =============================================================================

export const MAX_CART_ITEM_QTY = 99;
export const MAX_CART_DISTINCT_ITEMS = 50;

export const cartQuantitySchema = z
  .number({ message: 'Quantity must be a whole number.' })
  .int('Quantity must be a whole number.')
  .min(1, 'Quantity must be at least 1.')
  .max(MAX_CART_ITEM_QTY, `Maximum ${MAX_CART_ITEM_QTY} units allowed per product.`);

export const cartItemWriteSchema = z
  .object({
    qty: cartQuantitySchema,
  })
  .strict();

export const cartItemDocSchema = z
  .object({
    productId: documentIdSchema,
    qty: cartQuantitySchema,
    addedAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .strict();

export const wishlistItemDocSchema = z
  .object({
    productId: documentIdSchema,
    addedAt: z.string().min(1),
  })
  .strict();

export type CartItemDoc = z.infer<typeof cartItemDocSchema>;
export type WishlistItemDoc = z.infer<typeof wishlistItemDocSchema>;

// =============================================================================
// Checkout Quote & Payment Config Schemas
// =============================================================================

export const PAYMENT_MODES = ['disabled', 'test'] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const paymentPublicConfigSchema = z.object({
  provider: z.literal('razorpay'),
  paymentMode: z.enum(PAYMENT_MODES),
  providerConfigured: z.boolean(),
  testModeEnabled: z.boolean(),
  livePaymentsEnabled: z.literal(false),
  codEnabled: z.literal(false),
  statusMessage: z.string(),
});

export type PaymentPublicConfig = z.infer<typeof paymentPublicConfigSchema>;

export const checkoutQuoteRequestSchema = z
  .object({
    addressId: documentIdSchema.optional(),
  })
  .strict();

export const checkoutQuoteLineItemSchema = z.object({
  productId: documentIdSchema,
  slug: z.string(),
  sku: z.string(),
  name: z.string(),
  imageUrl: z.string(),
  unitPrice: moneyValueSchema,
  qty: cartQuantitySchema,
  lineTotal: moneyValueSchema,
  available: z.boolean(),
  unavailableReason: z.string().nullable(),
  inventoryState: z
    .enum([
      'available',
      'unavailable',
      'confirming',
      'tracking_disabled',
      'out_of_stock',
      'insufficient_stock',
      'unconfigured',
    ])
    .optional(),
});

export const checkoutQuoteSchema = z.object({
  quoteId: z.string().min(8).max(128),
  currency: z.enum(SUPPORTED_CURRENCIES),
  items: z.array(checkoutQuoteLineItemSchema),
  unavailableItems: z.array(
    z.object({
      productId: documentIdSchema,
      qty: z.number().int(),
      reason: z.string(),
    }),
  ),
  subtotal: moneyValueSchema,
  tax: z.number().nullable(),
  shipping: z.number().nullable(),
  total: z.number().nullable(),
  pricingConfigured: z.boolean(),
  missingConfiguration: z.array(z.string()),
  checkoutReady: z.boolean(),
  blockingReasons: z.array(z.string()),
  selectedAddressId: z.string().nullable(),
  addressValid: z.boolean(),
  paymentConfig: paymentPublicConfigSchema,
  createdAt: z.string().min(1),
  expiresAt: z.string().min(1),
  disclaimer: z.string(),
});

export type CheckoutQuoteLineItem = z.infer<typeof checkoutQuoteLineItemSchema>;
export type CheckoutQuote = z.infer<typeof checkoutQuoteSchema>;

export function isQuoteExpired(quote: Pick<CheckoutQuote, 'expiresAt'>, nowMs = Date.now()): boolean {
  const exp = Date.parse(quote.expiresAt);
  if (!Number.isFinite(exp)) return true;
  return nowMs >= exp;
}

// =============================================================================
// Order Architecture & Fulfilment State Machine (`orders/{orderId}`)
// Single authoritative orderStatus model extended cleanly in Phase 07 with `packed`.
// =============================================================================

export const ORDER_STATUSES = [
  'pending_payment',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_PAYMENT_STATUSES = [
  'unpaid',
  'pending',
  'authorized',
  'paid',
  'failed',
  'refunded',
] as const;
export type OrderPaymentStatus = (typeof ORDER_PAYMENT_STATUSES)[number];

export const ORDER_RESERVATION_STATUSES = [
  'none',
  'reserved',
  'fulfilled',
  'released',
] as const;
export type OrderReservationStatus = (typeof ORDER_RESERVATION_STATUSES)[number];

export const ALLOWED_ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_payment: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['packed', 'shipped', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return false;
  return ALLOWED_ORDER_STATUS_TRANSITIONS[from].includes(to);
}

export function isOrderPaymentEligibleForFulfilment(
  paymentStatus: OrderPaymentStatus,
): boolean {
  return paymentStatus === 'paid' || paymentStatus === 'authorized';
}

export const orderFulfilmentAuditEntrySchema = z.object({
  action: z.string().trim().min(1).max(80).optional().default('orders.status.update'),
  fromStatus: z.enum(ORDER_STATUSES),
  toStatus: z.enum(ORDER_STATUSES),
  actorUid: documentIdSchema,
  reason: z.string().trim().max(300).nullable().default(null),
  createdAt: z.string().min(1),
});

export const orderItemSnapshotSchema = z.object({
  productId: documentIdSchema,
  sku: skuSchema,
  productName: z.string().trim().min(1).max(160),
  selectedVariant: z.string().trim().max(120).nullable().default(null),
  unitPrice: moneyValueSchema,
  quantity: cartQuantitySchema,
  lineTotal: moneyValueSchema,
});

export const shippingAddressSnapshotSchema = z.object({
  label: z.string().trim().min(1).max(40),
  recipientName: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(INDIAN_PHONE_REGEX),
  addressLine1: z.string().trim().min(5).max(160),
  addressLine2: z.string().trim().max(160).default(''),
  landmark: z.string().trim().max(100).default(''),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(INDIAN_PINCODE_REGEX),
  countryCode: z.literal('IN'),
});

export const orderRecordSchema = z.object({
  id: documentIdSchema,
  orderNumber: z
    .string()
    .trim()
    .regex(/^VEY-[0-9]{8}-[A-Z0-9]{4,8}$/, 'Invalid order number format.'),
  ownerUid: documentIdSchema,
  idempotencyKey: z.string().trim().min(8).max(128),
  items: z.array(orderItemSnapshotSchema).min(1).max(50),
  subtotal: moneyValueSchema,
  tax: moneyValueSchema,
  shipping: moneyValueSchema,
  total: moneyValueSchema,
  currency: z.enum(SUPPORTED_CURRENCIES),
  shippingAddressSnapshot: shippingAddressSnapshotSchema,
  paymentStatus: z.enum(ORDER_PAYMENT_STATUSES),
  orderStatus: z.enum(ORDER_STATUSES),
  paymentProviderRef: z.string().max(128).nullable().default(null),
  inventoryReservationStatus: z.enum(ORDER_RESERVATION_STATUSES).optional(),
  fulfilmentHistory: z.array(orderFulfilmentAuditEntrySchema).max(50).optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const adminOrderStatusUpdateSchema = z
  .object({
    orderStatus: z.enum(ORDER_STATUSES),
    note: z.string().trim().max(300).optional(),
    reason: z.string().trim().max(300).optional(),
    idempotencyKey: z
      .string()
      .trim()
      .min(8)
      .max(128)
      .regex(/^[a-zA-Z0-9_:\-]+$/)
      .optional(),
  })
  .strict();

export const customerOrderViewSchema = z
  .object({
    id: documentIdSchema,
    orderNumber: z
      .string()
      .trim()
      .regex(/^VEY-[0-9]{8}-[A-Z0-9]{4,8}$/, 'Invalid order number format.'),
    ownerUid: documentIdSchema,
    items: z.array(orderItemSnapshotSchema).min(1).max(50),
    subtotal: moneyValueSchema,
    tax: moneyValueSchema,
    shipping: moneyValueSchema,
    total: moneyValueSchema,
    currency: z.enum(SUPPORTED_CURRENCIES),
    shippingAddressSnapshot: shippingAddressSnapshotSchema,
    paymentStatus: z.enum(ORDER_PAYMENT_STATUSES),
    orderStatus: z.enum(ORDER_STATUSES),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .strict();

export type OrderItemSnapshot = z.infer<typeof orderItemSnapshotSchema>;
export type ShippingAddressSnapshot = z.infer<typeof shippingAddressSnapshotSchema>;
export type OrderFulfilmentAuditEntry = z.infer<typeof orderFulfilmentAuditEntrySchema>;
export type OrderRecord = z.infer<typeof orderRecordSchema>;
export type CustomerOrderView = z.infer<typeof customerOrderViewSchema>;
export type AdminOrderStatusUpdateInput = z.infer<typeof adminOrderStatusUpdateSchema>;

/**
 * Strictly allowlists customer-safe order fields.
 * Strips internal operational notes (`fulfilmentHistory`, `actorUid`), `idempotencyKey`,
 * `paymentProviderRef`, and internal `inventoryReservationStatus`.
 */
export function toCustomerOrderView(order: OrderRecord): CustomerOrderView {
  return customerOrderViewSchema.parse({
    id: order.id,
    orderNumber: order.orderNumber,
    ownerUid: order.ownerUid,
    items: order.items,
    subtotal: order.subtotal,
    tax: order.tax,
    shipping: order.shipping,
    total: order.total,
    currency: order.currency,
    shippingAddressSnapshot: order.shippingAddressSnapshot,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  });
}

/**
 * Pure server-side monetary calculation helper for line items (2-decimal safe in paise).
 */
export function calculateCartSubtotalPaiseSafe(
  lines: ReadonlyArray<{ unitPrice: number; qty: number }>,
): number {
  const totalPaise = lines.reduce(
    (acc, line) => acc + Math.round(line.unitPrice * 100) * Math.trunc(line.qty),
    0,
  );
  return Number((totalPaise / 100).toFixed(2));
}

export function buildOrderItemSnapshot(input: {
  productId: string;
  sku: string;
  productName: string;
  selectedVariant?: string | null;
  unitPrice: number;
  quantity: number;
}): OrderItemSnapshot {
  const lineTotal = calculateCartSubtotalPaiseSafe([
    { unitPrice: input.unitPrice, qty: input.quantity },
  ]);
  return orderItemSnapshotSchema.parse({
    productId: input.productId,
    sku: input.sku,
    productName: input.productName,
    selectedVariant: input.selectedVariant ?? null,
    unitPrice: input.unitPrice,
    quantity: input.quantity,
    lineTotal,
  });
}

export function createShippingAddressSnapshot(
  address: Pick<
    AddressRecord,
    | 'label'
    | 'recipientName'
    | 'phone'
    | 'addressLine1'
    | 'addressLine2'
    | 'landmark'
    | 'city'
    | 'state'
    | 'pincode'
    | 'countryCode'
  >,
): ShippingAddressSnapshot {
  return shippingAddressSnapshotSchema.parse({
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2,
    landmark: address.landmark,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    countryCode: address.countryCode,
  });
}
