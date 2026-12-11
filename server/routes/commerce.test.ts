import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { InMemoryCatalogueRepository } from '../services/catalogueRepository.ts';
import { CatalogueService } from '../services/catalogueService.ts';
import {
  generateOrderNumber,
  InMemoryCommerceRepository,
} from '../services/commerceRepository.ts';
import { CommerceService, resolveServerPricingConfig } from '../services/commerceService.ts';
import { RazorpayPreparedAdapter } from '../services/paymentProvider.ts';
import {
  createAdminOrdersRouter,
  createCheckoutRouter,
  createCustomerOrdersRouter,
  createPaymentPublicRouter,
} from './commerce.ts';
import type { DecodedTokenMinimal, TokenVerifierFn } from '../middleware/verifyFirebaseToken.ts';
import {
  buildOrderItemSnapshot,
  createShippingAddressSnapshot,
  type AddressRecord,
  type OrderRecord,
} from '../../src/schemas/commerce.schema.ts';

const TOKENS: Record<string, DecodedTokenMinimal> = {
  'hdr.admin.sig': {
    uid: 'uid-admin-1',
    email: 'admin@veyora.example',
    email_verified: true,
    admin: true,
    role: 'admin',
  },
  'hdr.editor.sig': {
    uid: 'uid-editor-1',
    email: 'editor@veyora.example',
    email_verified: true,
    role: 'editor',
  },
  'hdr.support.sig': {
    uid: 'uid-support-1',
    email: 'support@veyora.example',
    email_verified: true,
    role: 'support',
  },
  'hdr.unverifiedAdmin.sig': {
    uid: 'uid-admin-unverified',
    email: 'unverified@veyora.example',
    email_verified: false,
    admin: true,
    role: 'admin',
  },
  'hdr.customerA.sig': {
    uid: 'uid-customer-a',
    email: 'customer-a@veyora.example',
    email_verified: true,
    role: 'customer',
  },
  'hdr.customerB.sig': {
    uid: 'uid-customer-b',
    email: 'customer-b@veyora.example',
    email_verified: true,
    role: 'customer',
  },
};

const mockVerifier: TokenVerifierFn = async (token) => {
  const found = TOKENS[token];
  if (!found) throw new Error('Invalid token');
  return found;
};

async function startCommerceTestServer(pricingEnv?: {
  taxRatePercent?: number | null;
  shippingFlatInr?: number | null;
}) {
  const catalogueRepo = new InMemoryCatalogueRepository();
  const catalogueService = new CatalogueService(catalogueRepo);
  const commerceRepo = new InMemoryCommerceRepository();
  const paymentAdapter = new RazorpayPreparedAdapter({});

  const commerceService = new CommerceService({
    commerceRepo,
    catalogueRepo,
    paymentAdapter,
    pricingConfigResolver: () => ({
      taxRatePercent: pricingEnv?.taxRatePercent ?? null,
      shippingFlatInr: pricingEnv?.shippingFlatInr ?? null,
    }),
  });

  const app = express();
  app.use(express.json());
  app.use('/api/payments', createPaymentPublicRouter(commerceService));
  app.use('/api/checkout', createCheckoutRouter(commerceService, mockVerifier));
  app.use('/api/orders', createCustomerOrdersRouter(commerceService, mockVerifier));
  app.use('/api/admin/orders', createAdminOrdersRouter(commerceService, mockVerifier));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    catalogueService,
    commerceRepo,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

async function apiFetch(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {},
) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { status: res.status, json };
}

function sampleIndianAddress(id = 'addr_home_1'): AddressRecord {
  return {
    id,
    label: 'Home',
    recipientName: 'Meera Nair',
    phone: '9876543210',
    addressLine1: '42 Indiranagar 12th Main',
    addressLine2: 'HAL 2nd Stage',
    landmark: 'Near Park',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    countryCode: 'IN',
    isDefault: true,
    createdAt: '2026-12-10T09:00:00.000Z',
    updatedAt: '2026-12-10T09:00:00.000Z',
  };
}

test('resolveServerPricingConfig never invents tax or shipping charges when env vars are absent or invalid', () => {
  assert.deepEqual(resolveServerPricingConfig({}), {
    taxRatePercent: null,
    shippingFlatInr: null,
  });
  assert.deepEqual(
    resolveServerPricingConfig({
      CHECKOUT_TAX_RATE_PERCENT: '   ',
      CHECKOUT_SHIPPING_FLAT_INR: '',
    }),
    {
      taxRatePercent: null,
      shippingFlatInr: null,
    },
  );
  assert.deepEqual(
    resolveServerPricingConfig({
      CHECKOUT_TAX_RATE_PERCENT: '-5',
      CHECKOUT_SHIPPING_FLAT_INR: 'placeholder',
    }),
    {
      taxRatePercent: null,
      shippingFlatInr: null,
    },
  );
  assert.deepEqual(
    resolveServerPricingConfig({
      CHECKOUT_TAX_RATE_PERCENT: '18',
      CHECKOUT_SHIPPING_FLAT_INR: '0',
    }),
    {
      taxRatePercent: 18,
      shippingFlatInr: 0,
    },
  );
});

test('GET /api/payments/config returns honest disabled status without leaking secrets', async () => {
  const ctx = await startCommerceTestServer();
  try {
    const res = await apiFetch(ctx.baseUrl, '/api/payments/config');
    assert.equal(res.status, 200);
    const payment = res.json?.payment as Record<string, unknown>;
    assert.equal(payment.paymentMode, 'disabled');
    assert.equal(payment.livePaymentsEnabled, false);
    assert.equal(payment.codEnabled, false);
    assert.equal('keySecret' in payment, false);
  } finally {
    await ctx.close();
  }
});

test('POST /api/checkout/quote enforces auth, rejects client price tampering, recalculates server-side, and flags unavailable items', async () => {
  const ctx = await startCommerceTestServer();
  try {
    // 1. Unauthenticated -> 401
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/checkout/quote', { method: 'POST', body: {} })).status,
      401,
    );

    // 2. Tampered client fields rejected -> 400
    assert.equal(
      (
        await apiFetch(ctx.baseUrl, '/api/checkout/quote', {
          method: 'POST',
          token: 'hdr.customerA.sig',
          body: { subtotal: 1, total: 1, unitPrice: 1 },
        })
      ).status,
      400,
    );

    // Seed active category + published product + draft product
    const adminActor = {
      uid: 'uid-admin-1',
      role: 'admin' as const,
      idToken: 'hdr.admin.sig',
    };
    const cat = await ctx.catalogueService.createAdminCategory(
      { name: 'Fashion', slug: 'fashion', displayOrder: 1, isActive: true },
      adminActor,
    );
    const publishedProd = await ctx.catalogueService.createAdminProduct(
      {
        name: 'Handloom Linen Kurta',
        slug: 'handloom-linen-kurta',
        shortDescription: 'Breathable handloom linen kurta woven in small batches.',
        fullDescription: 'Minimal everyday kurta cut from breathable handloom linen with subtle mother-of-pearl buttons.',
        categoryId: cat.id,
        sku: 'VEY-FSH-201',
        imageUrls: ['https://cdn.veyora.in/products/kurta.jpg'],
        sellingPrice: 4200,
        currency: 'INR',
        status: 'published',
        availability: 'in_stock',
      },
      adminActor,
    );
    const draftProd = await ctx.catalogueService.createAdminProduct(
      {
        name: 'Draft Silk Stole',
        slug: 'draft-silk-stole',
        shortDescription: 'Unpublished draft product used to verify checkout blocking.',
        fullDescription: 'This product remains in draft status and must never be purchasable in a checkout quote.',
        categoryId: cat.id,
        sku: 'VEY-FSH-202',
        imageUrls: [],
        sellingPrice: 1800,
        currency: 'INR',
        status: 'draft',
        availability: 'in_stock',
      },
      adminActor,
    );

    ctx.commerceRepo.seedAddress('uid-customer-a', sampleIndianAddress('addr_home_1'));
    ctx.commerceRepo.seedCartItem('uid-customer-a', {
      productId: publishedProd.id,
      qty: 2,
      addedAt: '2026-12-10T09:00:00.000Z',
      updatedAt: '2026-12-10T09:00:00.000Z',
    });
    ctx.commerceRepo.seedCartItem('uid-customer-a', {
      productId: draftProd.id,
      qty: 1,
      addedAt: '2026-12-10T09:01:00.000Z',
      updatedAt: '2026-12-10T09:01:00.000Z',
    });

    const quoteRes = await apiFetch(ctx.baseUrl, '/api/checkout/quote', {
      method: 'POST',
      token: 'hdr.customerA.sig',
      body: { addressId: 'addr_home_1' },
    });
    assert.equal(quoteRes.status, 200);
    const quote = quoteRes.json?.quote as {
      subtotal: number;
      tax: number | null;
      shipping: number | null;
      total: number | null;
      pricingConfigured: boolean;
      checkoutReady: boolean;
      addressValid: boolean;
      unavailableItems: Array<{ productId: string }>;
    };

    // Subtotal reflects ONLY available published product: 4200 * 2 = 8400
    assert.equal(quote.subtotal, 8400);
    // Does not invent tax or shipping when unconfigured
    assert.equal(quote.tax, null);
    assert.equal(quote.shipping, null);
    assert.equal(quote.total, null);
    assert.equal(quote.pricingConfigured, false);
    assert.equal(quote.addressValid, true);
    assert.equal(quote.unavailableItems.length, 1);
    assert.equal(quote.unavailableItems[0]?.productId, draftProd.id);
    assert.equal(quote.checkoutReady, false);
  } finally {
    await ctx.close();
  }
});

test('POST /api/checkout/quote works cleanly without any Razorpay credentials and respects approved tax/shipping policy without inventing charges', async () => {
  const ctx = await startCommerceTestServer({
    taxRatePercent: 12,
    shippingFlatInr: 150,
  });
  try {
    const adminActor = {
      uid: 'uid-admin-1',
      role: 'admin' as const,
      idToken: 'hdr.admin.sig',
    };
    const cat = await ctx.catalogueService.createAdminCategory(
      { name: 'Home', slug: 'home', displayOrder: 2, isActive: true },
      adminActor,
    );
    const prod = await ctx.catalogueService.createAdminProduct(
      {
        name: 'Stoneware Pour-Over Carafe',
        slug: 'stoneware-pour-over-carafe',
        shortDescription: 'Hand-thrown stoneware coffee carafe finished in matte bone glaze.',
        fullDescription: 'Minimal everyday stoneware carafe suitable for slow morning brews.',
        categoryId: cat.id,
        sku: 'VEY-HOM-301',
        imageUrls: ['https://cdn.veyora.in/products/carafe.jpg'],
        sellingPrice: 2500,
        currency: 'INR',
        status: 'published',
        availability: 'in_stock',
      },
      adminActor,
    );

    ctx.commerceRepo.seedAddress('uid-customer-a', sampleIndianAddress('addr_home_2'));
    ctx.commerceRepo.seedCartItem('uid-customer-a', {
      productId: prod.id,
      qty: 1,
      addedAt: '2026-12-10T09:00:00.000Z',
      updatedAt: '2026-12-10T09:00:00.000Z',
    });

    const quoteRes = await apiFetch(ctx.baseUrl, '/api/checkout/quote', {
      method: 'POST',
      token: 'hdr.customerA.sig',
      body: { addressId: 'addr_home_2' },
    });
    assert.equal(quoteRes.status, 200);
    const quote = quoteRes.json?.quote as {
      subtotal: number;
      tax: number | null;
      shipping: number | null;
      total: number | null;
      pricingConfigured: boolean;
      checkoutReady: boolean;
      paymentConfig: {
        paymentMode: string;
        livePaymentsEnabled: boolean;
        codEnabled: boolean;
      };
    };

    assert.equal(quote.subtotal, 2500);
    assert.equal(quote.tax, 300);
    assert.equal(quote.shipping, 150);
    assert.equal(quote.total, 2950);
    assert.equal(quote.pricingConfigured, true);
    assert.equal(quote.paymentConfig.paymentMode, 'disabled');
    assert.equal(quote.paymentConfig.livePaymentsEnabled, false);
    assert.equal(quote.paymentConfig.codEnabled, false);
    // Remains not checkoutReady because online payment is disabled by default
    assert.equal(quote.checkoutReady, false);
  } finally {
    await ctx.close();
  }
});

test('Customer & Admin Orders enforce owner isolation, RBAC matrix, valid state transitions, payment gating, and idempotency', async () => {
  const ctx = await startCommerceTestServer();
  try {
    const addrSnap = createShippingAddressSnapshot(sampleIndianAddress());
    const itemSnap = buildOrderItemSnapshot({
      productId: 'prod_1',
      sku: 'VEY-FSH-201',
      productName: 'Handloom Linen Kurta',
      unitPrice: 4200,
      quantity: 2,
    });

    const paidOrder: OrderRecord = {
      id: 'ord_paid_1',
      orderNumber: generateOrderNumber(),
      ownerUid: 'uid-customer-a',
      idempotencyKey: 'idem_paid_order_0001',
      items: [itemSnap],
      subtotal: 8400,
      tax: 0,
      shipping: 0,
      total: 8400,
      currency: 'INR',
      shippingAddressSnapshot: addrSnap,
      paymentStatus: 'paid',
      orderStatus: 'pending_payment',
      paymentProviderRef: 'pay_test_1',
      createdAt: '2026-12-10T09:30:00.000Z',
      updatedAt: '2026-12-10T09:30:00.000Z',
    };

    const unpaidOrder: OrderRecord = {
      ...paidOrder,
      id: 'ord_unpaid_2',
      orderNumber: generateOrderNumber(),
      idempotencyKey: 'idem_unpaid_order_0002',
      paymentStatus: 'unpaid',
      paymentProviderRef: null,
    };

    // Idempotent order creation prevents duplicates on repeated idempotencyKey
    const firstCreate = await ctx.commerceRepo.createOrderIdempotent(paidOrder);
    const secondCreate = await ctx.commerceRepo.createOrderIdempotent({
      ...paidOrder,
      id: 'ord_dup_ignored',
    });
    assert.equal(firstCreate.created, true);
    assert.equal(secondCreate.created, false);
    assert.equal(secondCreate.order.id, 'ord_paid_1');
    await ctx.commerceRepo.createOrderIdempotent(unpaidOrder);

    // Unauthenticated customer order access rejected (401)
    assert.equal((await apiFetch(ctx.baseUrl, '/api/orders')).status, 401);
    assert.equal((await apiFetch(ctx.baseUrl, '/api/orders/ord_paid_1')).status, 401);

    // Customer A can read own orders (200)
    const custAList = await apiFetch(ctx.baseUrl, '/api/orders', { token: 'hdr.customerA.sig' });
    assert.equal(custAList.status, 200);
    assert.equal((custAList.json?.orders as unknown[]).length, 2);

    const custADetail = await apiFetch(ctx.baseUrl, '/api/orders/ord_paid_1', {
      token: 'hdr.customerA.sig',
    });
    assert.equal(custADetail.status, 200);

    // Customer B cannot read Customer A's order (403) and gets empty list for own orders
    const custBList = await apiFetch(ctx.baseUrl, '/api/orders', { token: 'hdr.customerB.sig' });
    assert.equal(custBList.status, 200);
    assert.equal((custBList.json?.orders as unknown[]).length, 0);

    const custBCross = await apiFetch(ctx.baseUrl, '/api/orders/ord_paid_1', {
      token: 'hdr.customerB.sig',
    });
    assert.equal(custBCross.status, 403);

    // Admin RBAC matrix
    assert.equal((await apiFetch(ctx.baseUrl, '/api/admin/orders')).status, 401);
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/admin/orders', { token: 'hdr.customerA.sig' })).status,
      403,
    );
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/admin/orders', { token: 'hdr.unverifiedAdmin.sig' }))
        .status,
      403,
    );

    // Support & Editor can inspect orders (200) but CANNOT mutate status (403)
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/admin/orders', { token: 'hdr.support.sig' })).status,
      200,
    );
    assert.equal(
      (
        await apiFetch(ctx.baseUrl, '/api/admin/orders/ord_paid_1/status', {
          method: 'PATCH',
          token: 'hdr.support.sig',
          body: { orderStatus: 'confirmed' },
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await apiFetch(ctx.baseUrl, '/api/admin/orders/ord_paid_1/status', {
          method: 'PATCH',
          token: 'hdr.editor.sig',
          body: { orderStatus: 'confirmed' },
        })
      ).status,
      403,
    );

    // Unpaid order cannot be confirmed/fulfilled (400)
    const unpaidConfirm = await apiFetch(ctx.baseUrl, '/api/admin/orders/ord_unpaid_2/status', {
      method: 'PATCH',
      token: 'hdr.admin.sig',
      body: { orderStatus: 'confirmed' },
    });
    assert.equal(unpaidConfirm.status, 400);

    // Invalid jump pending_payment -> delivered rejected (400)
    const badJump = await apiFetch(ctx.baseUrl, '/api/admin/orders/ord_paid_1/status', {
      method: 'PATCH',
      token: 'hdr.admin.sig',
      body: { orderStatus: 'delivered' },
    });
    assert.equal(badJump.status, 400);

    // Valid transition pending_payment -> confirmed succeeds (200), preserves immutable totals, logs audit
    const goodUpdate = await apiFetch(ctx.baseUrl, '/api/admin/orders/ord_paid_1/status', {
      method: 'PATCH',
      token: 'hdr.admin.sig',
      body: { orderStatus: 'confirmed', note: 'Verified payment settlement' },
    });
    assert.equal(goodUpdate.status, 200);
    const updatedOrder = goodUpdate.json?.order as OrderRecord;
    assert.equal(updatedOrder.orderStatus, 'confirmed');
    assert.equal(updatedOrder.total, 8400);
    assert.equal(ctx.commerceRepo.auditEvents.length, 1);
    assert.equal(ctx.commerceRepo.auditEvents[0]?.toStatus, 'confirmed');
  } finally {
    await ctx.close();
  }
});
