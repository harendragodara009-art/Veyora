import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { InMemoryCatalogueRepository } from './services/catalogueRepository.ts';
import { CatalogueService } from './services/catalogueService.ts';
import {
  generateOrderNumber,
  InMemoryCommerceRepository,
} from './services/commerceRepository.ts';
import { CommerceService } from './services/commerceService.ts';
import { InMemoryInventoryRepository } from './services/inventoryRepository.ts';
import { InventoryService } from './services/inventoryService.ts';
import { RazorpayPreparedAdapter } from './services/paymentProvider.ts';
import {
  createAdminInventoryRouter,
  createPublicInventoryRouter,
} from './routes/inventory.ts';
import { createAdminFulfilmentRouter } from './routes/fulfilment.ts';
import {
  createAdminOrdersRouter,
  createCheckoutRouter,
  createCustomerOrdersRouter,
  createPaymentPublicRouter,
} from './routes/commerce.ts';
import type { DecodedTokenMinimal, TokenVerifierFn } from './middleware/verifyFirebaseToken.ts';
import {
  buildOrderItemSnapshot,
  createShippingAddressSnapshot,
  type AddressRecord,
  type OrderRecord,
} from '../src/schemas/commerce.schema.ts';

const TOKENS: Record<string, DecodedTokenMinimal> = {
  'hdr.admin.sig': {
    uid: 'uid-admin-sec',
    email: 'admin@veyora.example',
    email_verified: true,
    admin: true,
    role: 'admin',
  },
  'hdr.editor.sig': {
    uid: 'uid-editor-sec',
    email: 'editor@veyora.example',
    email_verified: true,
    role: 'editor',
  },
  'hdr.support.sig': {
    uid: 'uid-support-sec',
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
  if (!found) throw new Error('Invalid or forged token');
  return found;
};

async function startSecurityAuditServer() {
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
  app.use('/api/payments', createPaymentPublicRouter(commerceService));
  app.use('/api/inventory', createPublicInventoryRouter(inventoryService));
  app.use('/api/admin/inventory', createAdminInventoryRouter(inventoryService, mockVerifier));
  app.use('/api/admin/fulfilment', createAdminFulfilmentRouter(commerceService, mockVerifier));
  app.use('/api/admin/orders', createAdminOrdersRouter(commerceService, mockVerifier));
  app.use('/api/checkout', createCheckoutRouter(commerceService, mockVerifier));
  app.use('/api/orders', createCustomerOrdersRouter(commerceService, mockVerifier));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const adminActor = {
    uid: 'uid-admin-sec',
    role: 'admin' as const,
    idToken: 'hdr.admin.sig',
  };

  const activeCategory = await catalogueService.createAdminCategory(
    {
      name: 'Fashion',
      slug: 'fashion',
      description: 'Active category.',
      isActive: true,
      displayOrder: 1,
    },
    adminActor,
  );

  const inactiveCategory = await catalogueService.createAdminCategory(
    {
      name: 'Hidden Archive',
      slug: 'hidden-archive',
      description: 'Inactive category.',
      isActive: false,
      displayOrder: 2,
    },
    adminActor,
  );

  const publishedProduct = await catalogueService.createAdminProduct(
    {
      name: 'Published Linen Jacket',
      slug: 'published-linen-jacket',
      shortDescription: 'Published linen jacket for security verification.',
      fullDescription:
        'Tailored Indian handloom linen jacket crafted in Bengaluru with durable natural fibres.',
      categoryId: activeCategory.id,
      sku: 'VEY-SEC-PUB1',
      imageUrls: ['https://cdn.veyora.example/pub-jacket.jpg'],
      sellingPrice: 5400,
      currency: 'INR',
      status: 'published',
      availability: 'in_stock',
    },
    adminActor,
  );

  const publishedProduct2 = await catalogueService.createAdminProduct(
    {
      name: 'Published Stoneware Carafe',
      slug: 'published-stoneware-carafe',
      shortDescription: 'Published stoneware carafe for multi-item order tests.',
      fullDescription:
        'Wheel-thrown stoneware carafe glazed in warm ivory and fired for everyday dining.',
      categoryId: activeCategory.id,
      sku: 'VEY-SEC-PUB2',
      imageUrls: ['https://cdn.veyora.example/pub-carafe.jpg'],
      sellingPrice: 2200,
      currency: 'INR',
      status: 'published',
      availability: 'in_stock',
    },
    adminActor,
  );

  const draftProduct = await catalogueService.createAdminProduct(
    {
      name: 'Draft Unreleased Coat',
      slug: 'draft-unreleased-coat',
      shortDescription: 'Internal draft product that must never leak publicly.',
      fullDescription:
        'Internal draft product stored in catalogue prior to launch and never visible to shoppers.',
      categoryId: activeCategory.id,
      sku: 'VEY-SEC-DRF1',
      imageUrls: ['https://cdn.veyora.example/draft-coat.jpg'],
      sellingPrice: 8900,
      currency: 'INR',
      status: 'draft',
      availability: 'in_stock',
    },
    adminActor,
  );

  const archivedProduct = await catalogueService.createAdminProduct(
    {
      name: 'Archived Ceramic Bowl',
      slug: 'archived-ceramic-bowl',
      shortDescription: 'Archived product that must never leak publicly.',
      fullDescription:
        'Discontinued archived ceramic bowl kept solely for historical order integrity.',
      categoryId: activeCategory.id,
      sku: 'VEY-SEC-ARC1',
      imageUrls: ['https://cdn.veyora.example/archived-bowl.jpg'],
      sellingPrice: 1400,
      currency: 'INR',
      status: 'archived',
      availability: 'in_stock',
    },
    adminActor,
  );

  const inactiveCatProduct = await catalogueService.createAdminProduct(
    {
      name: 'Inactive Category Lamp',
      slug: 'inactive-category-lamp',
      shortDescription: 'Published product in an inactive category.',
      fullDescription:
        'Published product assigned to an inactive category that must remain hidden publicly.',
      categoryId: inactiveCategory.id,
      sku: 'VEY-SEC-INC1',
      imageUrls: ['https://cdn.veyora.example/inactive-lamp.jpg'],
      sellingPrice: 3600,
      currency: 'INR',
      status: 'published',
      availability: 'in_stock',
    },
    adminActor,
  );

  const addressA: AddressRecord = {
    id: 'addr-sec-a',
    label: 'Home',
    recipientName: 'Meera Nair',
    phone: '9876543210',
    addressLine1: '21 Lavelle Road',
    addressLine2: 'Suite 3',
    landmark: 'Opposite Park',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560001',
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
    commerceService,
    publishedProduct,
    publishedProduct2,
    draftProduct,
    archivedProduct,
    inactiveCatProduct,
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
  options: { method?: string; token?: string; rawAuthHeader?: string; body?: unknown } = {},
) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.rawAuthHeader) headers.Authorization = options.rawAuthHeader;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, body: json };
}

test('Security Audit 1–5: Missing/forged tokens (401) and strict RBAC on inventory & fulfilment writes (403)', async () => {
  const ctx = await startSecurityAuditServer();
  try {
    // 1. Missing auth token -> 401
    for (const [method, path] of [
      ['GET', '/api/admin/inventory'],
      ['POST', `/api/admin/inventory/${ctx.publishedProduct.id}/initialize`],
      ['GET', '/api/admin/fulfilment'],
      ['PATCH', '/api/admin/fulfilment/ord-1/status'],
      ['GET', '/api/admin/orders'],
      ['GET', '/api/orders'],
      ['POST', '/api/checkout/quote'],
    ]) {
      const res = await apiFetch(ctx.baseUrl, path, { method });
      assert.equal(res.status, 401, `Expected 401 for missing token on ${method} ${path}`);
    }

    // 2. Invalid / forged / malformed bearer tokens -> 401
    for (const badHeader of ['Bearer forged.jwt.payload', 'Bearer not-a-jwt', 'Basic abc123']) {
      const res = await apiFetch(ctx.baseUrl, '/api/admin/inventory', {
        rawAuthHeader: badHeader,
      });
      assert.equal(res.status, 401, `Expected 401 for header "${badHeader}"`);
    }

    // 3–5. Customer, unverified admin, editor, and support denied all inventory/fulfilment writes -> 403
    for (const token of [
      'hdr.customerA.sig',
      'hdr.unverifiedAdmin.sig',
      'hdr.editor.sig',
      'hdr.support.sig',
    ]) {
      const initRes = await apiFetch(
        ctx.baseUrl,
        `/api/admin/inventory/${ctx.publishedProduct.id}/initialize`,
        {
          method: 'POST',
          token,
          body: {
            initialQuantity: 5,
            reason: 'Unauthorized write test',
            idempotencyKey: `unauth_init_${token.replace(/\W/g, '')}`,
          },
        },
      );
      assert.equal(initRes.status, 403, `Expected 403 on initialize for ${token}`);

      const recvRes = await apiFetch(
        ctx.baseUrl,
        `/api/admin/inventory/${ctx.publishedProduct.id}/receive`,
        {
          method: 'POST',
          token,
          body: {
            quantity: 5,
            reason: 'Unauthorized receive',
            idempotencyKey: `unauth_recv_${token.replace(/\W/g, '')}`,
          },
        },
      );
      assert.equal(recvRes.status, 403, `Expected 403 on receive for ${token}`);

      const adjustRes = await apiFetch(
        ctx.baseUrl,
        `/api/admin/inventory/${ctx.publishedProduct.id}/adjust`,
        {
          method: 'POST',
          token,
          body: {
            movementType: 'STOCK_ADJUSTMENT',
            quantityDelta: 2,
            reason: 'Unauthorized adjust',
            idempotencyKey: `unauth_adj_${token.replace(/\W/g, '')}`,
          },
        },
      );
      assert.equal(adjustRes.status, 403, `Expected 403 on adjust for ${token}`);

      const trackRes = await apiFetch(
        ctx.baseUrl,
        `/api/admin/inventory/${ctx.publishedProduct.id}/tracking`,
        {
          method: 'PATCH',
          token,
          body: {
            trackingEnabled: false,
            reason: 'Unauthorized tracking change',
            idempotencyKey: `unauth_trk_${token.replace(/\W/g, '')}`,
          },
        },
      );
      assert.equal(trackRes.status, 403, `Expected 403 on tracking for ${token}`);

      const reserveRes = await apiFetch(ctx.baseUrl, '/api/admin/fulfilment/ord-x/reserve', {
        method: 'POST',
        token,
        body: { reason: 'Unauthorized reserve', idempotencyKey: `unauth_res_${token.replace(/\W/g, '')}` },
      });
      assert.equal(reserveRes.status, 403, `Expected 403 on reserve for ${token}`);

      const releaseRes = await apiFetch(ctx.baseUrl, '/api/admin/fulfilment/ord-x/release', {
        method: 'POST',
        token,
        body: { reason: 'Unauthorized release', idempotencyKey: `unauth_rel_${token.replace(/\W/g, '')}` },
      });
      assert.equal(releaseRes.status, 403, `Expected 403 on release for ${token}`);
    }
  } finally {
    await ctx.close();
  }
});

test('Security Audit 6–7: Cross-user order access blocked (403) & customer order responses strip internal admin metadata', async () => {
  const ctx = await startSecurityAuditServer();
  try {
    const orderA: OrderRecord = {
      id: 'ord-sec-cust-a',
      orderNumber: generateOrderNumber(),
      ownerUid: 'uid-customer-a',
      idempotencyKey: 'secret_internal_idem_key_001',
      items: [
        buildOrderItemSnapshot({
          productId: ctx.publishedProduct.id,
          sku: ctx.publishedProduct.sku,
          productName: ctx.publishedProduct.name,
          unitPrice: ctx.publishedProduct.sellingPrice,
          quantity: 1,
        }),
      ],
      subtotal: 5400,
      tax: 0,
      shipping: 0,
      total: 5400,
      currency: 'INR',
      shippingAddressSnapshot: createShippingAddressSnapshot(ctx.addressA),
      paymentStatus: 'paid',
      orderStatus: 'processing',
      paymentProviderRef: 'pay_internal_ref_999',
      inventoryReservationStatus: 'reserved',
      fulfilmentHistory: [
        {
          action: 'orders.status.update',
          fromStatus: 'confirmed',
          toStatus: 'processing',
          actorUid: 'uid-admin-sec',
          reason: 'INTERNAL OPS NOTE: VIP customer check warehouse bin B4',
          createdAt: '2026-12-10T10:15:00.000Z',
        },
      ],
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:15:00.000Z',
    };
    await ctx.commerceRepo.createOrderIdempotent(orderA);

    // Cross-user access by customer B -> 403
    const crossRead = await apiFetch(ctx.baseUrl, `/api/orders/${orderA.id}`, {
      token: 'hdr.customerB.sig',
    });
    assert.equal(crossRead.status, 403);
    assert.equal(crossRead.body.code, 'orders/forbidden');

    // Customer B list returns empty (zero cross-user leakage)
    const listB = await apiFetch(ctx.baseUrl, '/api/orders', { token: 'hdr.customerB.sig' });
    assert.equal(listB.status, 200);
    assert.equal((listB.body.orders as unknown[]).length, 0);

    // Owner read succeeds AND strictly strips internal admin notes, actorUid, idempotencyKey, reservation status
    const ownerDetail = await apiFetch(ctx.baseUrl, `/api/orders/${orderA.id}`, {
      token: 'hdr.customerA.sig',
    });
    assert.equal(ownerDetail.status, 200);
    const sanitized = ownerDetail.body.order as Record<string, unknown>;
    assert.equal(sanitized.id, orderA.id);
    assert.equal('fulfilmentHistory' in sanitized, false);
    assert.equal('idempotencyKey' in sanitized, false);
    assert.equal('inventoryReservationStatus' in sanitized, false);
    assert.equal('paymentProviderRef' in sanitized, false);
    assert.equal(JSON.stringify(ownerDetail.body).includes('INTERNAL OPS NOTE'), false);
    assert.equal(JSON.stringify(ownerDetail.body).includes('uid-admin-sec'), false);

    // Owner list also strips internal fields
    const ownerList = await apiFetch(ctx.baseUrl, '/api/orders', { token: 'hdr.customerA.sig' });
    assert.equal(ownerList.status, 200);
    const listOrder = (ownerList.body.orders as Array<Record<string, unknown>>)[0];
    assert.equal('fulfilmentHistory' in listOrder, false);
    assert.equal('idempotencyKey' in listOrder, false);

    // Attempting to tamper with protected order fields via admin status endpoint -> 400
    for (const tamperedPayload of [
      { orderStatus: 'packed', total: 1 },
      { orderStatus: 'packed', subtotal: 10 },
      { orderStatus: 'packed', paymentStatus: 'refunded' },
      { orderStatus: 'packed', ownerUid: 'uid-attacker' },
      { orderStatus: 'packed', items: [] },
      { orderStatus: 'packed', shippingAddressSnapshot: {} },
    ]) {
      const res = await apiFetch(ctx.baseUrl, `/api/admin/fulfilment/${orderA.id}/status`, {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: tamperedPayload,
      });
      assert.equal(res.status, 400, `Expected 400 for tampered order update ${JSON.stringify(tamperedPayload)}`);
    }
  } finally {
    await ctx.close();
  }
});

test('Security Audit 8–13: Cross-action idempotency block, ship-requires-reservation, and true atomic order+inventory rollback on concurrent conflicts', async () => {
  const ctx = await startSecurityAuditServer();
  try {
    // Initialize both products with 10 units each
    await apiFetch(ctx.baseUrl, `/api/admin/inventory/${ctx.publishedProduct.id}/initialize`, {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        initialQuantity: 10,
        trackingEnabled: true,
        reason: 'Opening stock P1',
        idempotencyKey: 'sec_init_p1_0001',
      },
    });
    await apiFetch(ctx.baseUrl, `/api/admin/inventory/${ctx.publishedProduct2.id}/initialize`, {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        initialQuantity: 10,
        trackingEnabled: true,
        reason: 'Opening stock P2',
        idempotencyKey: 'sec_init_p2_0001',
      },
    });

    // Cross-action idempotency key reuse (reusing init key for receive) -> 409
    const crossActionReplay = await apiFetch(
      ctx.baseUrl,
      `/api/admin/inventory/${ctx.publishedProduct.id}/receive`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: {
          quantity: 5,
          reason: 'Reusing init key for receive',
          idempotencyKey: 'sec_init_p1_0001',
        },
      },
    );
    assert.equal(crossActionReplay.status, 409);
    assert.equal(crossActionReplay.body.code, 'inventory/idempotency-action-mismatch');
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.publishedProduct.id))?.record.onHand, 10);

    // Seed a paid multi-item order with reservationStatus = 'none'
    const orderMulti: OrderRecord = {
      id: 'ord-sec-multi',
      orderNumber: generateOrderNumber(),
      ownerUid: 'uid-customer-a',
      idempotencyKey: 'ord_idem_multi_001',
      items: [
        buildOrderItemSnapshot({
          productId: ctx.publishedProduct.id,
          sku: ctx.publishedProduct.sku,
          productName: ctx.publishedProduct.name,
          unitPrice: ctx.publishedProduct.sellingPrice,
          quantity: 2,
        }),
        buildOrderItemSnapshot({
          productId: ctx.publishedProduct2.id,
          sku: ctx.publishedProduct2.sku,
          productName: ctx.publishedProduct2.name,
          unitPrice: ctx.publishedProduct2.sellingPrice,
          quantity: 3,
        }),
      ],
      subtotal: 17400,
      tax: 0,
      shipping: 0,
      total: 17400,
      currency: 'INR',
      shippingAddressSnapshot: createShippingAddressSnapshot(ctx.addressA),
      paymentStatus: 'paid',
      orderStatus: 'packed',
      paymentProviderRef: 'pay_ok_1',
      inventoryReservationStatus: 'none',
      fulfilmentHistory: [],
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    };
    await ctx.commerceRepo.createOrderIdempotent(orderMulti);

    // Shipping without active reservation MUST be rejected (409) — never silently skips stock deduction!
    const shipWithoutResv = await apiFetch(
      ctx.baseUrl,
      `/api/admin/fulfilment/${orderMulti.id}/status`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: { orderStatus: 'shipped', reason: 'Attempt ship without reservation' },
      },
    );
    assert.equal(shipWithoutResv.status, 409);
    assert.equal(shipWithoutResv.body.code, 'orders/reservation-required-before-ship');

    // ATOMIC ROLLBACK PROOF: Simulate a concurrent order update (stale updateTime) during reserveForOrder
    const movementsBeforeConflict = ctx.inventoryRepo.movements.size;
    const staleOrderWrite = ctx.commerceRepo.prepareAtomicOrderFulfilmentWrite({
      existing: orderMulti,
      expectedUpdateTime: 'ord_v999_stale', // guaranteed conflict!
      nextStatus: orderMulti.orderStatus,
      nextReservationStatus: 'reserved',
      actorUid: 'uid-admin-sec',
      auditEntry: {
        action: 'orders.inventory.reserve',
        fromStatus: orderMulti.orderStatus,
        toStatus: orderMulti.orderStatus,
        actorUid: 'uid-admin-sec',
        reason: 'Atomic rollback test',
        createdAt: new Date().toISOString(),
      },
    });
    await assert.rejects(
      () =>
        ctx.inventoryService.reserveForOrder({
          order: orderMulti,
          actorUid: 'uid-admin-sec',
          adminBearerToken: 'hdr.admin.sig',
          idempotencyKey: 'atomic_fail_resv_001',
          reason: 'Atomic rollback verification',
          orderWrite: staleOrderWrite,
        }),
      (err: unknown) =>
        err instanceof Error && 'status' in err && (err as { status: number }).status === 409,
    );

    // Verify ZERO partial writes to inventory, movements, idempotency, OR order!
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.publishedProduct.id))?.record.reserved, 0);
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.publishedProduct2.id))?.record.reserved, 0);
    assert.equal(ctx.inventoryRepo.movements.size, movementsBeforeConflict);
    assert.equal((await ctx.commerceRepo.getOrderById(orderMulti.id))?.inventoryReservationStatus, 'none');

    // Now reserve cleanly -> BOTH products + order commit atomically together
    const reserveOk = await apiFetch(ctx.baseUrl, `/api/admin/fulfilment/${orderMulti.id}/reserve`, {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: { reason: 'Atomic multi-item reserve', idempotencyKey: 'atomic_ok_resv_001' },
    });
    assert.equal(reserveOk.status, 200);
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.publishedProduct.id))?.record.reserved, 2);
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.publishedProduct2.id))?.record.reserved, 3);
    assert.equal((await ctx.commerceRepo.getOrderById(orderMulti.id))?.inventoryReservationStatus, 'reserved');

    // Ship atomically -> deducts onHand & reserved together once for both items, sets orderStatus='shipped', reservationStatus='fulfilled'
    const shipOk = await apiFetch(ctx.baseUrl, `/api/admin/fulfilment/${orderMulti.id}/status`, {
      method: 'PATCH',
      token: 'hdr.admin.sig',
      body: { orderStatus: 'shipped', reason: 'Dispatched via courier' },
    });
    assert.equal(shipOk.status, 200);
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.publishedProduct.id))?.record.onHand, 8);
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.publishedProduct.id))?.record.reserved, 0);
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.publishedProduct2.id))?.record.onHand, 7);
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.publishedProduct2.id))?.record.reserved, 0);
    assert.equal((await ctx.commerceRepo.getOrderById(orderMulti.id))?.inventoryReservationStatus, 'fulfilled');

    // Duplicate fulfilment attempt rejected cleanly (400 invalid transition)
    const dupShip = await apiFetch(ctx.baseUrl, `/api/admin/fulfilment/${orderMulti.id}/status`, {
      method: 'PATCH',
      token: 'hdr.admin.sig',
      body: { orderStatus: 'shipped', reason: 'Duplicate dispatch' },
    });
    assert.equal(dupShip.status, 400);
    assert.equal((await ctx.inventoryRepo.getInventory(ctx.publishedProduct.id))?.record.onHand, 8);
  } finally {
    await ctx.close();
  }
});

test('Security Audit 14–16: Tampered fields, invalid quantities, and tracking-disabled checkout & reservation restrictions', async () => {
  const ctx = await startSecurityAuditServer();
  try {
    // Tampered computed/protected fields rejected (400)
    for (const tampered of [
      { initialQuantity: 5, reason: 'Tamper available', idempotencyKey: 'tamp_0001', available: 999 },
      { initialQuantity: 5, reason: 'Tamper version', idempotencyKey: 'tamp_0002', version: 10 },
      { initialQuantity: 5, reason: 'Tamper actor', idempotencyKey: 'tamp_0003', actorUid: 'spoof' },
      { initialQuantity: -1, reason: 'Negative initial', idempotencyKey: 'tamp_0004' },
      { initialQuantity: 1.5, reason: 'Float initial', idempotencyKey: 'tamp_0005' },
    ]) {
      const res = await apiFetch(
        ctx.baseUrl,
        `/api/admin/inventory/${ctx.publishedProduct.id}/initialize`,
        { method: 'POST', token: 'hdr.admin.sig', body: tampered },
      );
      assert.equal(res.status, 400);
    }

    // Tampered checkout quote request (client-supplied subtotal/total/price) -> 400
    const tamperedQuote = await apiFetch(ctx.baseUrl, '/api/checkout/quote', {
      method: 'POST',
      token: 'hdr.customerA.sig',
      body: { addressId: ctx.addressA.id, subtotal: 1, total: 1, discount: 5000 },
    });
    assert.equal(tamperedQuote.status, 400);

    // Initialize publishedProduct with trackingEnabled = false
    const initUntracked = await apiFetch(
      ctx.baseUrl,
      `/api/admin/inventory/${ctx.publishedProduct.id}/initialize`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: {
          initialQuantity: 0,
          trackingEnabled: false,
          reason: 'Tracking disabled pending policy',
          idempotencyKey: 'init_untracked_sec_01',
        },
      },
    );
    assert.equal(initUntracked.status, 201);

    // Checkout quote MUST block tracking_disabled item (never treated as unlimited stock)
    ctx.commerceRepo.seedCartItem('uid-customer-a', {
      productId: ctx.publishedProduct.id,
      qty: 1,
      addedAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    });
    const quoteRes = await apiFetch(ctx.baseUrl, '/api/checkout/quote', {
      method: 'POST',
      token: 'hdr.customerA.sig',
      body: { addressId: ctx.addressA.id },
    });
    assert.equal(quoteRes.status, 200);
    const quote = quoteRes.body.quote as {
      checkoutReady: boolean;
      items: Array<{ available: boolean; inventoryState?: string }>;
      unavailableItems: Array<{ productId: string }>;
    };
    assert.equal(quote.checkoutReady, false);
    assert.equal(quote.items[0].available, false);
    assert.equal(quote.items[0].inventoryState, 'tracking_disabled');
    assert.equal(quote.unavailableItems.length, 1);

    // Order reservation for tracking_disabled product MUST also be blocked (400)
    const paidUntrackedOrder: OrderRecord = {
      id: 'ord-sec-untracked',
      orderNumber: generateOrderNumber(),
      ownerUid: 'uid-customer-a',
      idempotencyKey: 'ord_idem_untracked_1',
      items: [
        buildOrderItemSnapshot({
          productId: ctx.publishedProduct.id,
          sku: ctx.publishedProduct.sku,
          productName: ctx.publishedProduct.name,
          unitPrice: ctx.publishedProduct.sellingPrice,
          quantity: 1,
        }),
      ],
      subtotal: 5400,
      tax: 0,
      shipping: 0,
      total: 5400,
      currency: 'INR',
      shippingAddressSnapshot: createShippingAddressSnapshot(ctx.addressA),
      paymentStatus: 'paid',
      orderStatus: 'confirmed',
      paymentProviderRef: 'pay_ok_2',
      inventoryReservationStatus: 'none',
      fulfilmentHistory: [],
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    };
    await ctx.commerceRepo.createOrderIdempotent(paidUntrackedOrder);
    const resvUntracked = await apiFetch(
      ctx.baseUrl,
      `/api/admin/fulfilment/${paidUntrackedOrder.id}/reserve`,
      {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: { reason: 'Try reserve untracked', idempotencyKey: 'resv_untracked_01' },
      },
    );
    assert.equal(resvUntracked.status, 400);
    assert.equal(resvUntracked.body.code, 'inventory/tracking-disabled-cannot-reserve');
  } finally {
    await ctx.close();
  }
});

test('Security Audit 17–18: Public availability hides draft/archived/inactive/missing products, exposes strict 4 fields only, and payment-disabled defaults hold', async () => {
  const ctx = await startSecurityAuditServer();
  try {
    // Initialize inventory on published, draft, archived, and inactive-category products
    for (const [idx, prod] of [
      ctx.publishedProduct,
      ctx.draftProduct,
      ctx.archivedProduct,
      ctx.inactiveCatProduct,
    ].entries()) {
      const r = await apiFetch(ctx.baseUrl, `/api/admin/inventory/${prod.id}/initialize`, {
        method: 'POST',
        token: 'hdr.admin.sig',
        body: {
          initialQuantity: 25,
          lowStockThreshold: 5,
          trackingEnabled: true,
          reason: `Seed stock ${idx}`,
          idempotencyKey: `pub_leak_init_${idx}_001`,
        },
      });
      assert.equal(r.status, 201);
    }

    // 1. Bulk map omits draft, archived, inactive-category, and nonexistent IDs
    const mapAll = await apiFetch(ctx.baseUrl, '/api/inventory/availability');
    assert.equal(mapAll.status, 200);
    const availMap = mapAll.body.availability as Record<string, Record<string, unknown>>;
    assert.equal(ctx.publishedProduct.id in availMap, true);
    assert.equal(ctx.publishedProduct2.id in availMap, true);
    assert.equal(ctx.draftProduct.id in availMap, false);
    assert.equal(ctx.archivedProduct.id in availMap, false);
    assert.equal(ctx.inactiveCatProduct.id in availMap, false);

    // Filtered query explicitly requesting draft/archived/inactive/missing IDs returns ONLY published active ones
    const mapFiltered = await apiFetch(
      ctx.baseUrl,
      `/api/inventory/availability?productIds=${[
        ctx.publishedProduct.id,
        ctx.draftProduct.id,
        ctx.archivedProduct.id,
        ctx.inactiveCatProduct.id,
        'nonexistent-prod-id',
      ].join(',')}`,
    );
    assert.equal(mapFiltered.status, 200);
    const filteredKeys = Object.keys(
      mapFiltered.body.availability as Record<string, unknown>,
    );
    assert.deepEqual(filteredKeys, [ctx.publishedProduct.id]);

    // 2. Single-product public availability returns 404 for draft, archived, inactive-category, and nonexistent IDs
    for (const hiddenId of [
      ctx.draftProduct.id,
      ctx.archivedProduct.id,
      ctx.inactiveCatProduct.id,
      'nonexistent-prod-id',
    ]) {
      const hiddenRes = await apiFetch(
        ctx.baseUrl,
        `/api/inventory/availability/${hiddenId}`,
      );
      assert.equal(hiddenRes.status, 404, `Expected 404 for hidden product ${hiddenId}`);
    }

    // 3. Published active product exposes STRICTLY 4 non-sensitive keys (zero stock/reserved/threshold/operator fields)
    const pubItem = availMap[ctx.publishedProduct.id];
    assert.deepEqual(Object.keys(pubItem).sort(), [
      'availabilityState',
      'productId',
      'trackingEnabled',
      'updatedAt',
    ]);
    assert.equal(pubItem.availabilityState, 'available');
    assert.equal(pubItem.trackingEnabled, true);
    for (const forbiddenKey of [
      'onHand',
      'reserved',
      'available',
      'lowStockThreshold',
      'updatedBy',
      'actorUid',
      'reason',
      'idempotencyKey',
      'supplier',
      'version',
    ]) {
      assert.equal(forbiddenKey in pubItem, false, `Forbidden field leaked: ${forbiddenKey}`);
    }

    // 4. Payment config remains safely disabled by default without Razorpay credentials
    const payRes = await apiFetch(ctx.baseUrl, '/api/payments/config');
    assert.equal(payRes.status, 200);
    const payment = payRes.body.payment as Record<string, unknown>;
    assert.equal(payment.paymentMode, 'disabled');
    assert.equal(payment.livePaymentsEnabled, false);
    assert.equal(payment.codEnabled, false);
    assert.equal(payment.providerConfigured, false);
  } finally {
    await ctx.close();
  }
});
