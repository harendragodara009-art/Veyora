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
import { CommerceService } from '../services/commerceService.ts';
import {
  buildInventoryIdempotencyDocId,
  InMemoryInventoryRepository,
  InventoryConflictError,
} from '../services/inventoryRepository.ts';
import { InventoryService } from '../services/inventoryService.ts';
import { RazorpayPreparedAdapter } from '../services/paymentProvider.ts';
import {
  createAdminInventoryRouter,
  createPublicInventoryRouter,
} from './inventory.ts';
import { createAdminFulfilmentRouter } from './fulfilment.ts';
import { createCheckoutRouter } from './commerce.ts';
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
};

const mockVerifier: TokenVerifierFn = async (token) => {
  const found = TOKENS[token];
  if (!found) throw new Error('Invalid token');
  return found;
};

async function startPhase07TestServer() {
  const catalogueRepo = new InMemoryCatalogueRepository();
  const catalogueService = new CatalogueService(catalogueRepo);
  const inventoryRepo = new InMemoryInventoryRepository();
  const inventoryService = new InventoryService({ inventoryRepo, catalogueRepo });
  const commerceRepo = new InMemoryCommerceRepository();
  const paymentAdapter = new RazorpayPreparedAdapter({});

  const commerceService = new CommerceService({
    commerceRepo,
    catalogueRepo,
    paymentAdapter,
    inventoryService,
    pricingConfigResolver: () => ({
      taxRatePercent: null,
      shippingFlatInr: null,
    }),
  });

  const app = express();
  app.use(express.json());
  app.use('/api/inventory', createPublicInventoryRouter(inventoryService));
  app.use('/api/admin/inventory', createAdminInventoryRouter(inventoryService, mockVerifier));
  app.use('/api/admin/fulfilment', createAdminFulfilmentRouter(commerceService, mockVerifier));
  app.use('/api/checkout', createCheckoutRouter(commerceService, mockVerifier));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const adminActor = {
    uid: 'uid-admin-1',
    role: 'admin' as const,
    idToken: 'hdr.admin.sig',
  };

  // Seed one active category and two published products
  const category = await catalogueService.createAdminCategory(
    {
      name: 'Fashion',
      slug: 'fashion',
      description: 'Contemporary Indian garments.',
      isActive: true,
      displayOrder: 1,
    },
    adminActor,
  );

  const productA = await catalogueService.createAdminProduct(
    {
      name: 'Handloom Linen Overshirt',
      slug: 'handloom-linen-overshirt',
      shortDescription: 'Breathable handloom linen overshirt tailored in Bengaluru.',
      fullDescription:
        'Crafted from medium-weight Indian handloom linen with mother-of-pearl buttons and relaxed tailoring for everyday living.',
      categoryId: category.id,
      sku: 'VEY-LINEN-001',
      imageUrls: ['https://cdn.veyora.example/linen-overshirt.jpg'],
      sellingPrice: 4200,
      currency: 'INR',
      status: 'published',
      availability: 'in_stock',
    },
    adminActor,
  );

  const productB = await catalogueService.createAdminProduct(
    {
      name: 'Stoneware Tea Vessel',
      slug: 'stoneware-tea-vessel',
      shortDescription: 'Hand-thrown stoneware tea vessel in matte warm ivory glaze.',
      fullDescription:
        'Wheel-thrown stoneware vessel finished in a tactile warm ivory mineral glaze, suitable for daily brewing and quiet table service.',
      categoryId: category.id,
      sku: 'VEY-STONE-002',
      imageUrls: ['https://cdn.veyora.example/stoneware-vessel.jpg'],
      sellingPrice: 1850,
      currency: 'INR',
      status: 'published',
      availability: 'in_stock',
    },
    adminActor,
  );

  const addressA: AddressRecord = {
    id: 'addr-a-1',
    label: 'Home',
    recipientName: 'Aarav Sharma',
    phone: '9876543210',
    addressLine1: '14 Indiranagar 100ft Road',
    addressLine2: 'Apt 4B',
    landmark: 'Near Metro Station',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    countryCode: 'IN',
    isDefault: true,
    createdAt: '2026-12-10T09:00:00.000Z',
    updatedAt: '2026-12-10T09:00:00.000Z',
  };
  commerceRepo.seedAddress('uid-customer-a', addressA);

  return {
    baseUrl,
    inventoryRepo,
    inventoryService,
    commerceRepo,
    productA,
    productB,
    addressA,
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
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, body: json };
}

test('Phase 07 Inventory: RBAC enforcement (unauth 401, customer 403, editor/support read-only 403 on writes)', async () => {
  const ctx = await startPhase07TestServer();
  try {
    // Unauthenticated blocked with 401
    assert.equal((await apiFetch(ctx.baseUrl, '/api/admin/inventory')).status, 401);
    assert.equal((await apiFetch(ctx.baseUrl, '/api/admin/inventory/movements')).status, 401);
    assert.equal((await apiFetch(ctx.baseUrl, '/api/admin/fulfilment')).status, 401);

    // Customer blocked with 403
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/admin/inventory', { token: 'hdr.customerA.sig' })).status,
      403,
    );
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/admin/fulfilment', { token: 'hdr.customerA.sig' })).status,
      403,
    );

    // Unverified admin blocked with 403
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/admin/inventory', { token: 'hdr.unverifiedAdmin.sig' }))
        .status,
      403,
    );

    // Editor & Support can read inventory and fulfilment, but are STRICTLY denied mutations (403)
    for (const staffToken of ['hdr.editor.sig', 'hdr.support.sig']) {
      assert.equal(
        (await apiFetch(ctx.baseUrl, '/api/admin/inventory', { token: staffToken })).status,
        200,
      );
      assert.equal(
        (await apiFetch(ctx.baseUrl, '/api/admin/inventory/movements', { token: staffToken }))
          .status,
        200,
      );
      assert.equal(
        (await apiFetch(ctx.baseUrl, '/api/admin/fulfilment', { token: staffToken })).status,
        200,
      );

      assert.equal(
        (
          await apiFetch(
            ctx.baseUrl,
            `/api/admin/inventory/${ctx.productA.id}/initialize`,
            {
              method: 'POST',
              token: staffToken,
              body: {
                initialQuantity: 10,
                reason: 'Unauthorized staff attempt',
                idempotencyKey: `staff_init_${staffToken.replace(/\W/g, '')}`,
              },
            },
          )
        ).status,
        403,
      );

      assert.equal(
        (
          await apiFetch(ctx.baseUrl, '/api/admin/fulfilment/ord-test/status', {
            method: 'PATCH',
            token: staffToken,
            body: { orderStatus: 'cancelled', reason: 'Staff cannot mutate' },
          })
        ).status,
        403,
      );
    }
  } finally {
    await ctx.close();
  }
});

test('Phase 07 Inventory: lifecycle, idempotency, negative/below-reserved rejection, ledger consistency & non-sensitive public projection', async () => {
  const ctx = await startPhase07TestServer();
  try {
    // 1. Newly created products start explicitly unconfigured (never silently zero or unlimited)
    const listBefore = await apiFetch(ctx.baseUrl, '/api/admin/inventory', {
      token: 'hdr.admin.sig',
    });
    assert.equal(listBefore.status, 200);
    const summaryBefore = listBefore.body.summary as Record<string, unknown>;
    assert.equal(summaryBefore.totalCatalogueProducts, 2);
    assert.equal(summaryBefore.inventoryConfiguredCount, 0);
    assert.equal(summaryBefore.inventoryUnconfiguredCount, 2);
    assert.equal(summaryBefore.inventoryConfiguredPercent, 0);

    // Public availability for unconfigured published product returns strict 4-field confirming projection
    const publicBefore = await apiFetch(
      ctx.baseUrl,
      `/api/inventory/availability/${ctx.productA.id}`,
    );
    assert.equal(publicBefore.status, 200);
    const pubAvailBefore = publicBefore.body.availability as Record<string, unknown>;
    assert.deepEqual(Object.keys(pubAvailBefore).sort(), [
      'availabilityState',
      'productId',
      'trackingEnabled',
      'updatedAt',
    ]);
    assert.equal(pubAvailBefore.availabilityState, 'confirming');
    assert.equal(pubAvailBefore.trackingEnabled, false);
    assert.equal('onHand' in pubAvailBefore, false);
    assert.equal('reserved' in pubAvailBefore, false);
    assert.equal('lowStockThreshold' in pubAvailBefore, false);

    // 2. Initialize stock for productA = 10, threshold = 4
    const initRes = await apiFetch(
      ctx.baseUrl,
      `/api/admin/inventory/${ctx.productA.id}/initialize`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: {
          initialQuantity: 10,
          lowStockThreshold: 4,
          trackingEnabled: true,
          reason: 'Initial physical warehouse intake verified',
          idempotencyKey: 'init_prodA_0001',
        },
      },
    );
    assert.equal(initRes.status, 201);
    assert.equal((initRes.body.inventory as Record<string, unknown>).onHand, 10);
    assert.equal((initRes.body.inventory as Record<string, unknown>).available, 10);
    assert.equal((initRes.body.inventory as Record<string, unknown>).status, 'in_stock');
    assert.equal(initRes.body.idempotentReplay, false);

    // 3. Idempotent retry with same key must NOT duplicate stock or ledger entry
    const replayRes = await apiFetch(
      ctx.baseUrl,
      `/api/admin/inventory/${ctx.productA.id}/initialize`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: {
          initialQuantity: 10,
          lowStockThreshold: 4,
          trackingEnabled: true,
          reason: 'Initial physical warehouse intake verified',
          idempotencyKey: 'init_prodA_0001',
        },
      },
    );
    assert.equal(replayRes.status, 200);
    assert.equal(replayRes.body.idempotentReplay, true);
    assert.equal(ctx.inventoryRepo.movements.size, 1);

    // 4. Receive +5 units -> onHand 15
    const recvRes = await apiFetch(
      ctx.baseUrl,
      `/api/admin/inventory/${ctx.productA.id}/receive`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: {
          quantity: 5,
          reason: 'Supplier replenishment batch GRN-101',
          referenceId: 'GRN-101',
          idempotencyKey: 'recv_prodA_0001',
        },
      },
    );
    assert.equal(recvRes.status, 200);
    assert.equal((recvRes.body.inventory as Record<string, unknown>).onHand, 15);
    assert.equal((recvRes.body.inventory as Record<string, unknown>).version, 2);

    // Duplicate receive retry with same idempotency key does NOT add +5 again
    const recvReplay = await apiFetch(
      ctx.baseUrl,
      `/api/admin/inventory/${ctx.productA.id}/receive`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: {
          quantity: 5,
          reason: 'Supplier replenishment batch GRN-101',
          referenceId: 'GRN-101',
          idempotencyKey: 'recv_prodA_0001',
        },
      },
    );
    assert.equal(recvReplay.status, 200);
    assert.equal(recvReplay.body.idempotentReplay, true);
    assert.equal((recvReplay.body.inventory as Record<string, unknown>).onHand, 15);
    assert.equal(ctx.inventoryRepo.movements.size, 2);

    // 5. Damage removal -12 -> onHand 3 -> triggers low_stock (<= threshold 4)
    const dmgRes = await apiFetch(
      ctx.baseUrl,
      `/api/admin/inventory/${ctx.productA.id}/adjust`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: {
          movementType: 'DAMAGE_REMOVAL',
          quantityDelta: -12,
          reason: 'Moisture damage discovered in storage audit',
          referenceId: 'DMG-09',
          idempotencyKey: 'dmg_prodA_0001',
        },
      },
    );
    assert.equal(dmgRes.status, 200);
    assert.equal((dmgRes.body.inventory as Record<string, unknown>).onHand, 3);
    assert.equal((dmgRes.body.inventory as Record<string, unknown>).status, 'low_stock');

    // 6. Reject negative stock adjustment (-4 when onHand is 3)
    const negRes = await apiFetch(
      ctx.baseUrl,
      `/api/admin/inventory/${ctx.productA.id}/adjust`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: {
          movementType: 'STOCK_ADJUSTMENT',
          quantityDelta: -4,
          reason: 'Attempting over-deduction',
          idempotencyKey: 'neg_prodA_0001',
        },
      },
    );
    assert.equal(negRes.status, 400);
    assert.equal(negRes.body.code, 'inventory/negative-stock');

    // 7. Public availability now returns `available` in strict 4-field projection (ZERO stock numbers)
    const pubAvailable = await apiFetch(
      ctx.baseUrl,
      `/api/inventory/availability/${ctx.productA.id}`,
    );
    assert.equal(pubAvailable.status, 200);
    const pubAvailObj = pubAvailable.body.availability as Record<string, unknown>;
    assert.deepEqual(Object.keys(pubAvailObj).sort(), [
      'availabilityState',
      'productId',
      'trackingEnabled',
      'updatedAt',
    ]);
    assert.equal(pubAvailObj.availabilityState, 'available');
    assert.equal(pubAvailObj.trackingEnabled, true);
    assert.equal('onHand' in pubAvailObj, false);

    // 8. Low-stock summary reflects real low_stock item and inactive notification service
    const sumRes = await apiFetch(ctx.baseUrl, '/api/admin/inventory/summary', {
      token: 'hdr.admin.sig',
    });
    assert.equal(sumRes.status, 200);
    assert.equal((sumRes.body.lowStockItems as unknown[]).length, 1);
    assert.equal((sumRes.body.notifications as Record<string, unknown>).enabled, false);
    // Verify no secret values leak
    assert.equal(JSON.stringify(sumRes.body).includes('RAZORPAY_'), false);

    // 9. Concurrency check: stale version rejected with InventoryConflictError (409)
    const latest = await ctx.inventoryRepo.getInventory(ctx.productA.id);
    assert.ok(latest);
    await assert.rejects(
      () =>
        ctx.inventoryRepo.commitAtomicMutation({
          isCreate: false,
          expectedVersion: latest.record.version - 1, // stale version!
          inventory: { ...latest.record, onHand: 99, version: latest.record.version },
          movement: {
            movementId: 'mov_stale_test',
            productId: ctx.productA.id,
            skuSnapshot: ctx.productA.sku,
            productNameSnapshot: ctx.productA.name,
            movementType: 'CORRECTION',
            quantityDelta: 1,
            onHandBefore: latest.record.onHand,
            onHandAfter: 99,
            reservedBefore: 0,
            reservedAfter: 0,
            reason: 'Stale concurrency test',
            referenceType: 'manual',
            referenceId: null,
            idempotencyKey: 'stale_key_0001',
            actorUid: 'uid-admin-1',
            createdAt: new Date().toISOString(),
          },
          publicAvailability: {
            productId: ctx.productA.id,
            availabilityState: 'available',
            trackingEnabled: true,
            updatedAt: new Date().toISOString(),
          },
          idempotencyDocId: buildInventoryIdempotencyDocId(ctx.productA.id, 'stale_key_0001'),
          idempotencyAction: 'inventory.correction',
          actorUid: 'uid-admin-1',
          adminBearerToken: 'hdr.admin.sig',
        }),
      (err) => err instanceof InventoryConflictError && err.status === 409,
    );
  } finally {
    await ctx.close();
  }
});

test('Phase 07 Checkout Quote: read-only server inventory validation rejects unconfigured, out-of-stock, and qty > available without mutating stock', async () => {
  const ctx = await startPhase07TestServer();
  try {
    // Seed cart with unconfigured productB (qty 1)
    ctx.commerceRepo.seedCartItem('uid-customer-a', {
      productId: ctx.productB.id,
      qty: 1,
      addedAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    });

    const unconfQuote = await apiFetch(ctx.baseUrl, '/api/checkout/quote', {
      method: 'POST',
      token: 'hdr.customerA.sig',
      body: { addressId: ctx.addressA.id },
    });
    assert.equal(unconfQuote.status, 200);
    const q1 = unconfQuote.body.quote as {
      unavailableItems: Array<{ productId: string; reason: string }>;
      items: Array<{ productId: string; available: boolean; inventoryState?: string }>;
      checkoutReady: boolean;
    };
    assert.equal(q1.unavailableItems.length, 1);
    assert.equal(q1.items[0].available, false);
    assert.equal(q1.items[0].inventoryState, 'unconfigured');
    assert.equal(q1.checkoutReady, false);

    // Initialize productA with 2 units; add qty 3 to cart -> exceeds available!
    await apiFetch(ctx.baseUrl, `/api/admin/inventory/${ctx.productA.id}/initialize`, {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        initialQuantity: 2,
        trackingEnabled: true,
        reason: 'Small batch intake',
        idempotencyKey: 'init_quote_prodA',
      },
    });
    ctx.commerceRepo.carts.delete('uid-customer-a');
    ctx.commerceRepo.seedCartItem('uid-customer-a', {
      productId: ctx.productA.id,
      qty: 3,
      addedAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    });

    const overQuote = await apiFetch(ctx.baseUrl, '/api/checkout/quote', {
      method: 'POST',
      token: 'hdr.customerA.sig',
      body: { addressId: ctx.addressA.id },
    });
    assert.equal(overQuote.status, 200);
    const q2 = overQuote.body.quote as {
      unavailableItems: Array<{ productId: string; reason: string }>;
      items: Array<{ available: boolean; inventoryState?: string; unavailableReason: string | null }>;
    };
    assert.equal(q2.items[0].available, false);
    assert.equal(q2.items[0].inventoryState, 'insufficient_stock');
    // Must NEVER leak exact numeric stock count ("2") in customer reason
    assert.equal(q2.items[0].unavailableReason?.includes('2'), false);

    // Reduce cart qty to 2 -> allowed; verify stock was NOT reserved or decremented (read-only!)
    ctx.commerceRepo.seedCartItem('uid-customer-a', {
      productId: ctx.productA.id,
      qty: 2,
      addedAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    });
    const okQuote = await apiFetch(ctx.baseUrl, '/api/checkout/quote', {
      method: 'POST',
      token: 'hdr.customerA.sig',
      body: { addressId: ctx.addressA.id },
    });
    assert.equal(okQuote.status, 200);
    const q3 = okQuote.body.quote as {
      items: Array<{ available: boolean; inventoryState?: string }>;
      subtotal: number;
    };
    assert.equal(q3.items[0].available, true);
    assert.equal(q3.items[0].inventoryState, 'available');
    assert.equal(q3.subtotal, 8400);

    const invAfterQuote = await ctx.inventoryRepo.getInventory(ctx.productA.id);
    assert.equal(invAfterQuote?.record.onHand, 2);
    assert.equal(invAfterQuote?.record.reserved, 0);

    // Tracking explicitly disabled -> NEVER treated as unlimited stock; blocked cleanly pending store policy
    await apiFetch(ctx.baseUrl, `/api/admin/inventory/${ctx.productB.id}/initialize`, {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        initialQuantity: 0,
        trackingEnabled: false,
        reason: 'Made-to-order untracked piece',
        idempotencyKey: 'init_untracked_prodB',
      },
    });
    ctx.commerceRepo.carts.delete('uid-customer-a');
    ctx.commerceRepo.seedCartItem('uid-customer-a', {
      productId: ctx.productB.id,
      qty: 2,
      addedAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    });
    const untrackedQuote = await apiFetch(ctx.baseUrl, '/api/checkout/quote', {
      method: 'POST',
      token: 'hdr.customerA.sig',
      body: { addressId: ctx.addressA.id },
    });
    assert.equal(untrackedQuote.status, 200);
    const untrackedBody = untrackedQuote.body.quote as {
      items: Array<{ available: boolean; inventoryState?: string }>;
      unavailableItems: Array<{ productId: string; reason: string }>;
      checkoutReady: boolean;
    };
    assert.equal(untrackedBody.items[0].inventoryState, 'tracking_disabled');
    assert.equal(untrackedBody.items[0].available, false);
    assert.equal(untrackedBody.unavailableItems.length, 1);
    assert.equal(untrackedBody.checkoutReady, false);
  } finally {
    await ctx.close();
  }
});

test('Phase 07 Order Fulfilment: payment gating, single reservation->fulfilment accounting (zero double deduction), release on cancellation, and immutable snapshots', async () => {
  const ctx = await startPhase07TestServer();
  try {
    // Initialize productA with 10 units
    await apiFetch(ctx.baseUrl, `/api/admin/inventory/${ctx.productA.id}/initialize`, {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        initialQuantity: 10,
        lowStockThreshold: 3,
        trackingEnabled: true,
        reason: 'Opening balance for fulfilment test',
        idempotencyKey: 'init_fulfil_prodA',
      },
    });

    const itemSnap = buildOrderItemSnapshot({
      productId: ctx.productA.id,
      sku: ctx.productA.sku,
      productName: ctx.productA.name,
      unitPrice: ctx.productA.sellingPrice,
      quantity: 3,
    });
    const addrSnap = createShippingAddressSnapshot(ctx.addressA);

    // Seed an UNPAID order
    const unpaidOrder: OrderRecord = {
      id: 'ord-unpaid-1',
      orderNumber: generateOrderNumber(),
      ownerUid: 'uid-customer-a',
      idempotencyKey: 'ord_idem_unpaid_1',
      items: [itemSnap],
      subtotal: 12600,
      tax: 0,
      shipping: 0,
      total: 12600,
      currency: 'INR',
      shippingAddressSnapshot: addrSnap,
      paymentStatus: 'unpaid',
      orderStatus: 'pending_payment',
      paymentProviderRef: null,
      inventoryReservationStatus: 'none',
      fulfilmentHistory: [],
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    };
    await ctx.commerceRepo.createOrderIdempotent(unpaidOrder);

    // 1. Unpaid order CANNOT enter fulfilment or reserve stock
    const unpaidConfirm = await apiFetch(
      ctx.baseUrl,
      `/api/admin/fulfilment/${unpaidOrder.id}/status`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: { orderStatus: 'confirmed' },
      },
    );
    assert.equal(unpaidConfirm.status, 400);
    assert.equal(unpaidConfirm.body.code, 'orders/payment-required');

    const unpaidReserve = await apiFetch(
      ctx.baseUrl,
      `/api/admin/fulfilment/${unpaidOrder.id}/reserve`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: { reason: 'Should fail', idempotencyKey: 'resv_unpaid_001' },
      },
    );
    assert.equal(unpaidReserve.status, 400);
    assert.equal(unpaidReserve.body.code, 'orders/payment-required');

    // 2. Seed a PAID order -> reserve stock (3 units) -> onHand 10, reserved 3, available 7
    const paidOrder: OrderRecord = {
      ...unpaidOrder,
      id: 'ord-paid-1',
      orderNumber: generateOrderNumber(),
      idempotencyKey: 'ord_idem_paid_1',
      paymentStatus: 'paid',
      orderStatus: 'confirmed',
    };
    await ctx.commerceRepo.createOrderIdempotent(paidOrder);

    const resv1 = await apiFetch(ctx.baseUrl, `/api/admin/fulfilment/${paidOrder.id}/reserve`, {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        reason: 'Reserve paid order for packing',
        idempotencyKey: 'resv_paid_001',
      },
    });
    assert.equal(resv1.status, 200);
    assert.equal((resv1.body.order as OrderRecord).inventoryReservationStatus, 'reserved');

    const afterReserve = await ctx.inventoryRepo.getInventory(ctx.productA.id);
    assert.equal(afterReserve?.record.onHand, 10);
    assert.equal(afterReserve?.record.reserved, 3);

    // Duplicate reservation must be rejected (no double reservation)
    const resvDup = await apiFetch(ctx.baseUrl, `/api/admin/fulfilment/${paidOrder.id}/reserve`, {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        reason: 'Duplicate attempt',
        idempotencyKey: 'resv_paid_002',
      },
    });
    assert.equal(resvDup.status, 409);

    // Cannot reduce onHand below reserved (3) or disable tracking while reserved > 0
    const belowRes = await apiFetch(
      ctx.baseUrl,
      `/api/admin/inventory/${ctx.productA.id}/adjust`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: {
          movementType: 'STOCK_ADJUSTMENT',
          quantityDelta: -8, // 10 - 8 = 2 < reserved 3
          reason: 'Should fail below reserved',
          idempotencyKey: 'below_resv_001',
        },
      },
    );
    assert.equal(belowRes.status, 400);
    assert.equal(belowRes.body.code, 'inventory/below-reserved');

    const disableTracking = await apiFetch(
      ctx.baseUrl,
      `/api/admin/inventory/${ctx.productA.id}/tracking`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: {
          trackingEnabled: false,
          reason: 'Should block disable while reserved',
          idempotencyKey: 'disable_while_resv_001',
        },
      },
    );
    assert.equal(disableTracking.status, 400);
    assert.equal(disableTracking.body.code, 'inventory/active-reservations-block-disable');

    // 3. Cannot mutate immutable order fields via status endpoint
    const tamperRes = await apiFetch(
      ctx.baseUrl,
      `/api/admin/fulfilment/${paidOrder.id}/status`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: { orderStatus: 'processing', total: 1, paymentStatus: 'refunded' },
      },
    );
    assert.equal(tamperRes.status, 400);

    // 4. Progress paid order: confirmed -> processing -> packed -> shipped
    assert.equal(
      (
        await apiFetch(ctx.baseUrl, `/api/admin/fulfilment/${paidOrder.id}/status`, {
          method: 'PATCH',
          token: 'hdr.admin.sig',
          body: { orderStatus: 'processing', reason: 'Picked from rack A' },
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await apiFetch(ctx.baseUrl, `/api/admin/fulfilment/${paidOrder.id}/status`, {
          method: 'PATCH',
          token: 'hdr.admin.sig',
          body: { orderStatus: 'packed', reason: 'Quality checked & sealed' },
        })
      ).status,
      200,
    );

    const shipRes = await apiFetch(
      ctx.baseUrl,
      `/api/admin/fulfilment/${paidOrder.id}/status`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: { orderStatus: 'shipped', reason: 'Handed over to courier' },
      },
    );
    assert.equal(shipRes.status, 200);
    const shippedOrder = shipRes.body.order as OrderRecord;
    assert.equal(shippedOrder.orderStatus, 'shipped');
    assert.equal(shippedOrder.inventoryReservationStatus, 'fulfilled');
    assert.equal(shippedOrder.total, 12600); // immutable financial snapshot preserved

    // Verify SINGLE accounting deduction: onHand 10 -> 7, reserved 3 -> 0 (available stays 7, zero double deduction!)
    const afterShip = await ctx.inventoryRepo.getInventory(ctx.productA.id);
    assert.equal(afterShip?.record.onHand, 7);
    assert.equal(afterShip?.record.reserved, 0);

    // Invalid transition after shipped (cannot go back to packed)
    const invalidBack = await apiFetch(
      ctx.baseUrl,
      `/api/admin/fulfilment/${paidOrder.id}/status`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: { orderStatus: 'packed' },
      },
    );
    assert.equal(invalidBack.status, 400);
    assert.equal(invalidBack.body.code, 'orders/invalid-transition');

    // 5. Cancellation of a reserved paid order requires reason & releases reserved stock once
    const paidOrder2: OrderRecord = {
      ...paidOrder,
      id: 'ord-paid-2',
      orderNumber: generateOrderNumber(),
      idempotencyKey: 'ord_idem_paid_2',
      orderStatus: 'confirmed',
      inventoryReservationStatus: 'none',
      fulfilmentHistory: [],
    };
    await ctx.commerceRepo.createOrderIdempotent(paidOrder2);

    await apiFetch(ctx.baseUrl, `/api/admin/fulfilment/${paidOrder2.id}/reserve`, {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: { reason: 'Reserve second paid order', idempotencyKey: 'resv_paid2_001' },
    });
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.productA.id))?.record.reserved, 3);

    // Cancellation without reason is rejected
    const cancelNoReason = await apiFetch(
      ctx.baseUrl,
      `/api/admin/fulfilment/${paidOrder2.id}/status`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: { orderStatus: 'cancelled' },
      },
    );
    assert.equal(cancelNoReason.status, 400);
    assert.equal(cancelNoReason.body.code, 'orders/cancellation-reason-required');

    // Cancellation with reason releases reserved stock back to 0 (onHand remains 7!)
    const cancelOk = await apiFetch(
      ctx.baseUrl,
      `/api/admin/fulfilment/${paidOrder2.id}/status`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: { orderStatus: 'cancelled', reason: 'Customer requested cancellation prior to dispatch' },
      },
    );
    assert.equal(cancelOk.status, 200);
    assert.equal((cancelOk.body.order as OrderRecord).inventoryReservationStatus, 'released');

    const afterCancel = await ctx.inventoryRepo.getInventory(ctx.productA.id);
    assert.equal(afterCancel?.record.onHand, 7);
    assert.equal(afterCancel?.record.reserved, 0);

    // Duplicate release is rejected
    const dupRelease = await apiFetch(
      ctx.baseUrl,
      `/api/admin/fulfilment/${paidOrder2.id}/release`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: { reason: 'Duplicate release attempt', idempotencyKey: 'rel_dup_001' },
      },
    );
    assert.equal(dupRelease.status, 409);
  } finally {
    await ctx.close();
  }
});
