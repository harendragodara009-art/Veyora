import crypto from 'node:crypto';
import { z } from 'zod';
import { paginateItems } from '../../src/schemas/catalogue.schema.ts';
import {
  adminOrderStatusUpdateSchema,
  calculateCartSubtotalPaiseSafe,
  canTransitionOrderStatus,
  cartQuantitySchema,
  checkoutQuoteRequestSchema,
  isOrderPaymentEligibleForFulfilment,
  ORDER_RESERVATION_STATUSES,
  ORDER_STATUSES,
  toCustomerOrderView,
  type CheckoutQuote,
  type CheckoutQuoteLineItem,
  type CustomerOrderView,
  type OrderRecord,
  type OrderReservationStatus,
  type OrderStatus,
} from '../../src/schemas/commerce.schema.ts';
import {
  inventoryIdempotencyKeySchema,
  inventoryReasonSchema,
} from '../../src/schemas/inventory.schema.ts';
import type { CatalogueRepository } from './catalogueRepository.ts';
import {
  OrderConflictError,
  ServerOrderWriteUnavailableError,
  type CommerceRepository,
} from './commerceRepository.ts';
import { InventoryServiceError, type InventoryService } from './inventoryService.ts';
import type { PaymentProviderAdapter } from './paymentProvider.ts';

export class CommerceServiceError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'CommerceServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface ServerPricingConfig {
  taxRatePercent: number | null;
  shippingFlatInr: number | null;
}

export function resolveServerPricingConfig(
  env: Record<string, string | undefined> = process.env,
): ServerPricingConfig {
  const rawTax = env.CHECKOUT_TAX_RATE_PERCENT?.trim() ?? '';
  const rawShipping = env.CHECKOUT_SHIPPING_FLAT_INR?.trim() ?? '';

  const parsedTax = rawTax !== '' ? Number(rawTax) : NaN;
  const parsedShipping = rawShipping !== '' ? Number(rawShipping) : NaN;

  return {
    taxRatePercent:
      Number.isFinite(parsedTax) && parsedTax >= 0 && parsedTax <= 100 ? parsedTax : null,
    shippingFlatInr:
      Number.isFinite(parsedShipping) && parsedShipping >= 0 && parsedShipping <= 100_000
        ? parsedShipping
        : null,
  };
}

const orderReservationActionSchema = z
  .object({
    reason: inventoryReasonSchema,
    idempotencyKey: inventoryIdempotencyKeySchema,
  })
  .strict();

export interface FulfilmentOperationalSummary {
  totalOrders: number;
  byStatus: Record<OrderStatus, number>;
  byReservationStatus: Record<OrderReservationStatus, number>;
}

const QUOTE_TTL_MS = 15 * 60 * 1000;

export class CommerceService {
  private readonly commerceRepo: CommerceRepository;
  private readonly catalogueRepo: CatalogueRepository;
  private readonly paymentAdapter: PaymentProviderAdapter;
  private readonly pricingConfigResolver: () => ServerPricingConfig;
  private readonly inventoryService?: InventoryService;

  constructor(params: {
    commerceRepo: CommerceRepository;
    catalogueRepo: CatalogueRepository;
    paymentAdapter: PaymentProviderAdapter;
    pricingConfigResolver?: () => ServerPricingConfig;
    inventoryService?: InventoryService;
  }) {
    this.commerceRepo = params.commerceRepo;
    this.catalogueRepo = params.catalogueRepo;
    this.paymentAdapter = params.paymentAdapter;
    this.pricingConfigResolver =
      params.pricingConfigResolver ?? (() => resolveServerPricingConfig());
    this.inventoryService = params.inventoryService;
  }

  getPaymentPublicConfig() {
    return this.paymentAdapter.getPublicConfig();
  }

  /**
   * Generates a server-validated checkout quote strictly from:
   * 1. Verified Firebase token UID
   * 2. Persisted cart items in `carts/{uid}/items`
   * 3. Live published products & active categories from the catalogue repository
   * 4. Authoritative read-only inventory availability check (NEVER reserves or decrements stock)
   * 5. Explicit server pricing configuration (never invents GST or shipping rates)
   */
  async generateCheckoutQuote(params: {
    uid: string;
    bearerToken: string;
    rawBody: unknown;
    nowMs?: number;
  }): Promise<CheckoutQuote> {
    const parsedBody = checkoutQuoteRequestSchema.safeParse(params.rawBody ?? {});
    if (!parsedBody.success) {
      throw new CommerceServiceError(
        400,
        'checkout/invalid-request',
        parsedBody.error.issues[0]?.message ??
          'Invalid checkout quote request. Client-supplied pricing or unexpected fields are not permitted.',
      );
    }

    const [cartItems, activeCategories, publishedProducts] = await Promise.all([
      this.commerceRepo.listUserCartItems(params.uid, params.bearerToken),
      this.catalogueRepo.listActiveCategories(200),
      this.catalogueRepo.listPublishedProducts(200),
    ]);

    if (cartItems.length === 0) {
      throw new CommerceServiceError(
        400,
        'checkout/empty-cart',
        'Your shopping bag is empty. Add published items before requesting a checkout quote.',
      );
    }

    const activeCategoryIds = new Set(activeCategories.map((c) => c.id));
    const publishedById = new Map(
      publishedProducts
        .filter((p) => p.status === 'published' && activeCategoryIds.has(p.categoryId))
        .map((p) => [p.id, p]),
    );

    const lineItems: CheckoutQuoteLineItem[] = [];
    const unavailableItems: Array<{ productId: string; qty: number; reason: string }> = [];

    for (const cartItem of cartItems) {
      const qtyCheck = cartQuantitySchema.safeParse(cartItem.qty);
      if (!qtyCheck.success) {
        throw new CommerceServiceError(
          400,
          'checkout/invalid-quantity',
          `Invalid quantity for item ${cartItem.productId}. Quantities must be whole numbers between 1 and 99.`,
        );
      }

      const product = publishedById.get(cartItem.productId);
      if (!product) {
        unavailableItems.push({
          productId: cartItem.productId,
          qty: qtyCheck.data,
          reason: 'This product is no longer published or its category is inactive.',
        });
        continue;
      }

      const lineTotal = calculateCartSubtotalPaiseSafe([
        { unitPrice: product.sellingPrice, qty: qtyCheck.data },
      ]);

      // Phase 07 authoritative read-only inventory validation (never mutates stock)
      if (this.inventoryService) {
        const evalResult = await this.inventoryService.evaluateCartItemInventory({
          product,
          qty: qtyCheck.data,
          callerBearerToken: params.bearerToken,
        });

        if (!evalResult.allowed) {
          unavailableItems.push({
            productId: product.id,
            qty: qtyCheck.data,
            reason: evalResult.reason ?? `${product.name} is currently unavailable.`,
          });
          lineItems.push({
            productId: product.id,
            slug: product.slug,
            sku: product.sku,
            name: product.name,
            imageUrl: product.imageUrls[0] ?? '',
            unitPrice: product.sellingPrice,
            qty: qtyCheck.data,
            lineTotal,
            available: false,
            unavailableReason: evalResult.reason ?? 'Currently unavailable.',
            inventoryState: evalResult.inventoryState,
          });
          continue;
        }

        lineItems.push({
          productId: product.id,
          slug: product.slug,
          sku: product.sku,
          name: product.name,
          imageUrl: product.imageUrls[0] ?? '',
          unitPrice: product.sellingPrice,
          qty: qtyCheck.data,
          lineTotal,
          available: true,
          unavailableReason: null,
          inventoryState: evalResult.inventoryState,
        });
        continue;
      }

      // Legacy fallback when no inventoryService is injected (Phase 06 isolated unit tests)
      if (product.availability === 'out_of_stock') {
        unavailableItems.push({
          productId: product.id,
          qty: qtyCheck.data,
          reason: `${product.name} is currently out of stock.`,
        });
        lineItems.push({
          productId: product.id,
          slug: product.slug,
          sku: product.sku,
          name: product.name,
          imageUrl: product.imageUrls[0] ?? '',
          unitPrice: product.sellingPrice,
          qty: qtyCheck.data,
          lineTotal,
          available: false,
          unavailableReason: 'Currently out of stock.',
          inventoryState: 'out_of_stock',
        });
        continue;
      }

      lineItems.push({
        productId: product.id,
        slug: product.slug,
        sku: product.sku,
        name: product.name,
        imageUrl: product.imageUrls[0] ?? '',
        unitPrice: product.sellingPrice,
        qty: qtyCheck.data,
        lineTotal,
        available: true,
        unavailableReason: null,
      });
    }

    let selectedAddressId: string | null = null;
    let addressValid = false;
    if (parsedBody.data.addressId) {
      const addr = await this.commerceRepo.getUserAddress(
        params.uid,
        parsedBody.data.addressId,
        params.bearerToken,
      );
      if (!addr) {
        throw new CommerceServiceError(
          404,
          'checkout/address-not-found',
          'Selected shipping address was not found in your account.',
        );
      }
      selectedAddressId = addr.id;
      addressValid = true;
    }

    const availableLines = lineItems.filter((item) => item.available);
    const subtotal = calculateCartSubtotalPaiseSafe(
      availableLines.map((item) => ({ unitPrice: item.unitPrice, qty: item.qty })),
    );

    const pricing = this.pricingConfigResolver();
    const missingConfiguration: string[] = [];

    if (pricing.taxRatePercent === null) {
      missingConfiguration.push(
        'Tax rate is pending an approved store tax policy (CHECKOUT_TAX_RATE_PERCENT not configured).',
      );
    }
    if (pricing.shippingFlatInr === null) {
      missingConfiguration.push(
        'Shipping charge is pending an approved store shipping policy (CHECKOUT_SHIPPING_FLAT_INR not configured).',
      );
    }

    const paymentConfig = this.paymentAdapter.getPublicConfig();
    if (paymentConfig.paymentMode === 'disabled' || !paymentConfig.providerConfigured) {
      missingConfiguration.push(paymentConfig.statusMessage);
    }

    const pricingConfigured =
      pricing.taxRatePercent !== null && pricing.shippingFlatInr !== null;

    const tax =
      pricing.taxRatePercent !== null
        ? Number(((Math.round(subtotal * 100) * pricing.taxRatePercent) / 10_000).toFixed(2))
        : null;
    const shipping = pricing.shippingFlatInr !== null ? pricing.shippingFlatInr : null;
    const total =
      tax !== null && shipping !== null
        ? Number(
            (
              (Math.round(subtotal * 100) + Math.round(tax * 100) + Math.round(shipping * 100)) /
              100
            ).toFixed(2),
          )
        : null;

    const blockingReasons: string[] = [];
    if (unavailableItems.length > 0) {
      blockingReasons.push(
        'Remove or adjust unavailable or unconfigured products in your shopping bag before continuing.',
      );
    }
    if (!addressValid) {
      blockingReasons.push('Select or save a valid Indian shipping address.');
    }
    if (!pricingConfigured) {
      blockingReasons.push(
        'Store tax and shipping rules are pending policy configuration; VEYORA does not invent tax or shipping charges.',
      );
    }
    if (!paymentConfig.providerConfigured || paymentConfig.paymentMode === 'disabled') {
      blockingReasons.push('Online payment processing is currently disabled.');
    }

    const nowMs = params.nowMs ?? Date.now();
    const createdAt = new Date(nowMs).toISOString();
    const expiresAt = new Date(nowMs + QUOTE_TTL_MS).toISOString();
    const quoteId = `qt_${crypto.randomBytes(10).toString('hex')}`;

    return {
      quoteId,
      currency: 'INR',
      items: lineItems,
      unavailableItems,
      subtotal,
      tax,
      shipping,
      total,
      pricingConfigured,
      missingConfiguration,
      checkoutReady: blockingReasons.length === 0,
      blockingReasons,
      selectedAddressId,
      addressValid,
      paymentConfig,
      createdAt,
      expiresAt,
      disclaimer:
        'This server-generated quote is valid for 15 minutes and is an estimate only. It does not reserve stock, guarantee product availability, or create an order.',
    };
  }

  // ===========================================================================
  // Customer Order History (Strictly Owner-Scoped)
  // ===========================================================================

  async listCustomerOrders(
    uid: string,
    bearerToken: string,
  ): Promise<{ orders: CustomerOrderView[] }> {
    const orders = await this.commerceRepo.listUserOrders(uid, bearerToken);
    return {
      orders: orders.filter((order) => order.ownerUid === uid).map(toCustomerOrderView),
    };
  }

  async getCustomerOrderById(
    uid: string,
    orderId: string,
    bearerToken: string,
  ): Promise<CustomerOrderView> {
    const order = await this.commerceRepo.getOrderById(orderId, bearerToken);
    if (!order) {
      throw new CommerceServiceError(404, 'orders/not-found', 'Order not found.');
    }
    if (order.ownerUid !== uid) {
      throw new CommerceServiceError(
        403,
        'orders/forbidden',
        'You do not have permission to view this order.',
      );
    }
    return toCustomerOrderView(order);
  }

  // ===========================================================================
  // Admin Orders & Fulfilment Foundation (RBAC-Protected)
  // ===========================================================================

  private buildFulfilmentSummary(orders: OrderRecord[]): FulfilmentOperationalSummary {
    const byStatus: Record<OrderStatus, number> = {
      pending_payment: 0,
      confirmed: 0,
      processing: 0,
      packed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    const byReservationStatus: Record<OrderReservationStatus, number> = {
      none: 0,
      reserved: 0,
      fulfilled: 0,
      released: 0,
    };
    for (const order of orders) {
      byStatus[order.orderStatus] = (byStatus[order.orderStatus] ?? 0) + 1;
      const resStatus = order.inventoryReservationStatus ?? 'none';
      byReservationStatus[resStatus] = (byReservationStatus[resStatus] ?? 0) + 1;
    }
    return {
      totalOrders: orders.length,
      byStatus,
      byReservationStatus,
    };
  }

  async listAdminOrders(
    adminBearerToken: string,
    filters: {
      q?: string;
      status?: string;
      reservationStatus?: string;
      fromDate?: string;
      toDate?: string;
      page?: number;
      pageSize?: number;
    },
  ) {
    const allOrders = await this.commerceRepo.listAllOrders(adminBearerToken);
    const summary = this.buildFulfilmentSummary(allOrders);
    const q = filters.q?.trim().toLowerCase() ?? '';
    const statusFilter =
      filters.status && ORDER_STATUSES.includes(filters.status as OrderStatus)
        ? (filters.status as OrderStatus)
        : null;
    const reservationFilter =
      filters.reservationStatus &&
      ORDER_RESERVATION_STATUSES.includes(filters.reservationStatus as OrderReservationStatus)
        ? (filters.reservationStatus as OrderReservationStatus)
        : null;
    const fromMs = filters.fromDate ? Date.parse(filters.fromDate) : NaN;
    const toMs = filters.toDate ? Date.parse(filters.toDate) : NaN;

    const filtered = allOrders.filter((order) => {
      if (statusFilter && order.orderStatus !== statusFilter) return false;
      if (reservationFilter && (order.inventoryReservationStatus ?? 'none') !== reservationFilter) {
        return false;
      }
      if (q) {
        const hay = `${order.orderNumber} ${order.id} ${order.shippingAddressSnapshot.city} ${order.shippingAddressSnapshot.pincode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const createdMs = Date.parse(order.createdAt);
      if (Number.isFinite(fromMs) && createdMs < fromMs) return false;
      if (Number.isFinite(toMs) && createdMs > toMs + 86_400_000) return false;
      return true;
    });

    const paginated = paginateItems(filtered, filters.page ?? 1, filters.pageSize ?? 20, 50);
    return {
      orders: paginated.items,
      summary,
      pagination: paginated.pagination,
    };
  }

  async getAdminOrderById(orderId: string, adminBearerToken: string): Promise<OrderRecord> {
    const order = await this.commerceRepo.getOrderById(orderId, adminBearerToken);
    if (!order) {
      throw new CommerceServiceError(404, 'orders/not-found', 'Order not found.');
    }
    return order;
  }

  async reserveOrderInventory(params: {
    orderId: string;
    rawBody: unknown;
    actorUid: string;
    adminBearerToken: string;
  }): Promise<{ order: OrderRecord; reservedItemCount: number }> {
    if (!this.inventoryService) {
      throw new CommerceServiceError(
        503,
        'fulfilment/inventory-unavailable',
        'Inventory service is not attached to fulfilment operations.',
      );
    }

    const parsed = orderReservationActionSchema.safeParse(params.rawBody);
    if (!parsed.success) {
      throw new CommerceServiceError(
        400,
        'fulfilment/invalid-reservation-payload',
        parsed.error.issues[0]?.message ?? 'Invalid stock reservation request.',
      );
    }

    const existingMeta = await this.commerceRepo.getOrderWithMeta(
      params.orderId,
      params.adminBearerToken,
    );
    if (!existingMeta) {
      throw new CommerceServiceError(404, 'orders/not-found', 'Order not found.');
    }
    const existing = existingMeta.order;

    if (!isOrderPaymentEligibleForFulfilment(existing.paymentStatus)) {
      throw new CommerceServiceError(
        400,
        'orders/payment-required',
        'Cannot reserve stock for an order without verified paid or authorized payment status.',
      );
    }

    if (
      existing.orderStatus === 'cancelled' ||
      existing.orderStatus === 'delivered' ||
      existing.orderStatus === 'shipped'
    ) {
      throw new CommerceServiceError(
        400,
        'fulfilment/invalid-state-for-reservation',
        `Cannot reserve stock for an order in "${existing.orderStatus}" status.`,
      );
    }

    const orderWrite = this.commerceRepo.prepareAtomicOrderFulfilmentWrite({
      existing,
      expectedUpdateTime: existingMeta.updateTime,
      nextStatus: existing.orderStatus,
      nextReservationStatus: 'reserved',
      actorUid: params.actorUid,
      note: parsed.data.reason,
      auditEntry: {
        action: 'orders.inventory.reserve',
        fromStatus: existing.orderStatus,
        toStatus: existing.orderStatus,
        actorUid: params.actorUid,
        reason: parsed.data.reason,
        createdAt: new Date().toISOString(),
      },
    });

    try {
      const result = await this.inventoryService.reserveForOrder({
        order: existing,
        actorUid: params.actorUid,
        adminBearerToken: params.adminBearerToken,
        idempotencyKey: parsed.data.idempotencyKey,
        reason: parsed.data.reason,
        orderWrite,
      });

      return {
        order: result.order ?? orderWrite.updatedOrder,
        reservedItemCount: result.reservedItemCount,
      };
    } catch (err) {
      if (err instanceof InventoryServiceError) {
        throw new CommerceServiceError(err.status, err.code, err.message);
      }
      if (err instanceof OrderConflictError) {
        throw new CommerceServiceError(err.status, err.code, err.message);
      }
      if (err instanceof ServerOrderWriteUnavailableError) {
        throw new CommerceServiceError(err.status, err.code, err.message);
      }
      throw err;
    }
  }

  async releaseOrderInventory(params: {
    orderId: string;
    rawBody: unknown;
    actorUid: string;
    adminBearerToken: string;
  }): Promise<{ order: OrderRecord; releasedItemCount: number }> {
    if (!this.inventoryService) {
      throw new CommerceServiceError(
        503,
        'fulfilment/inventory-unavailable',
        'Inventory service is not attached to fulfilment operations.',
      );
    }

    const parsed = orderReservationActionSchema.safeParse(params.rawBody);
    if (!parsed.success) {
      throw new CommerceServiceError(
        400,
        'fulfilment/invalid-release-payload',
        parsed.error.issues[0]?.message ?? 'Invalid stock release request.',
      );
    }

    const existingMeta = await this.commerceRepo.getOrderWithMeta(
      params.orderId,
      params.adminBearerToken,
    );
    if (!existingMeta) {
      throw new CommerceServiceError(404, 'orders/not-found', 'Order not found.');
    }
    const existing = existingMeta.order;

    if (existing.orderStatus === 'shipped' || existing.orderStatus === 'delivered') {
      throw new CommerceServiceError(
        400,
        'fulfilment/cannot-release-shipped-order',
        `Cannot release reservation for an order already marked "${existing.orderStatus}".`,
      );
    }

    const orderWrite = this.commerceRepo.prepareAtomicOrderFulfilmentWrite({
      existing,
      expectedUpdateTime: existingMeta.updateTime,
      nextStatus: existing.orderStatus,
      nextReservationStatus: 'released',
      actorUid: params.actorUid,
      note: parsed.data.reason,
      auditEntry: {
        action: 'orders.inventory.release',
        fromStatus: existing.orderStatus,
        toStatus: existing.orderStatus,
        actorUid: params.actorUid,
        reason: parsed.data.reason,
        createdAt: new Date().toISOString(),
      },
    });

    try {
      const result = await this.inventoryService.releaseForOrder({
        order: existing,
        actorUid: params.actorUid,
        adminBearerToken: params.adminBearerToken,
        idempotencyKey: parsed.data.idempotencyKey,
        reason: parsed.data.reason,
        orderWrite,
      });

      return {
        order: result.order ?? orderWrite.updatedOrder,
        releasedItemCount: result.releasedItemCount,
      };
    } catch (err) {
      if (err instanceof InventoryServiceError) {
        throw new CommerceServiceError(err.status, err.code, err.message);
      }
      if (err instanceof OrderConflictError) {
        throw new CommerceServiceError(err.status, err.code, err.message);
      }
      if (err instanceof ServerOrderWriteUnavailableError) {
        throw new CommerceServiceError(err.status, err.code, err.message);
      }
      throw err;
    }
  }

  async updateAdminOrderStatus(params: {
    orderId: string;
    rawBody: unknown;
    actorUid: string;
    adminBearerToken: string;
  }): Promise<OrderRecord> {
    const parsed = adminOrderStatusUpdateSchema.safeParse(params.rawBody);
    if (!parsed.success) {
      throw new CommerceServiceError(
        400,
        'orders/invalid-status-update',
        parsed.error.issues[0]?.message ??
          'Invalid status update payload. Totals, payment status, and snapshots cannot be modified here.',
      );
    }

    const existingMeta = await this.commerceRepo.getOrderWithMeta(
      params.orderId,
      params.adminBearerToken,
    );
    if (!existingMeta) {
      throw new CommerceServiceError(404, 'orders/not-found', 'Order not found.');
    }
    const existing = existingMeta.order;

    const nextStatus = parsed.data.orderStatus;
    if (!canTransitionOrderStatus(existing.orderStatus, nextStatus)) {
      throw new CommerceServiceError(
        400,
        'orders/invalid-transition',
        `Cannot transition order from "${existing.orderStatus}" to "${nextStatus}".`,
      );
    }

    const reasonText = (parsed.data.reason ?? parsed.data.note ?? '').trim();
    if (nextStatus === 'cancelled' && reasonText.length < 3) {
      throw new CommerceServiceError(
        400,
        'orders/cancellation-reason-required',
        'A clear reason (at least 3 characters) is required when cancelling an order.',
      );
    }

    // Preserve payment-state integrity: unpaid/pending orders cannot enter fulfilment states
    if (
      (nextStatus === 'confirmed' ||
        nextStatus === 'processing' ||
        nextStatus === 'packed' ||
        nextStatus === 'shipped' ||
        nextStatus === 'delivered') &&
      !isOrderPaymentEligibleForFulfilment(existing.paymentStatus)
    ) {
      throw new CommerceServiceError(
        400,
        'orders/payment-required',
        'Order cannot move into fulfilment states without verified payment evidence.',
      );
    }

    // Deterministic idempotency key ensures duplicate status requests can never double-mutate stock
    const effectiveIdemKey =
      parsed.data.idempotencyKey ?? `fulfil_${existing.id}_${nextStatus}`;

    const auditEntry = {
      action: 'orders.status.update',
      fromStatus: existing.orderStatus,
      toStatus: nextStatus,
      actorUid: params.actorUid,
      reason: reasonText || null,
      createdAt: new Date().toISOString(),
    };

    try {
      // Single accounting model coordination (ATOMIC single-commit batch with order + inventory):
      // 1) Shipping requires an active stock reservation; deducts onHand AND reserved together once
      if (nextStatus === 'shipped' && this.inventoryService) {
        if (existing.inventoryReservationStatus !== 'reserved') {
          throw new CommerceServiceError(
            409,
            'orders/reservation-required-before-ship',
            `Order ${existing.orderNumber} cannot be marked shipped without active reserved stock (current reservation status: "${existing.inventoryReservationStatus ?? 'none'}").`,
          );
        }

        const orderWrite = this.commerceRepo.prepareAtomicOrderFulfilmentWrite({
          existing,
          expectedUpdateTime: existingMeta.updateTime,
          nextStatus,
          nextReservationStatus: 'fulfilled',
          actorUid: params.actorUid,
          note: reasonText || undefined,
          auditEntry,
        });

        const result = await this.inventoryService.fulfilForOrder({
          order: existing,
          actorUid: params.actorUid,
          adminBearerToken: params.adminBearerToken,
          idempotencyKey: effectiveIdemKey,
          reason:
            reasonText || `Order ${existing.orderNumber} marked shipped — fulfilling reserved stock.`,
          orderWrite,
        });

        return result.order ?? orderWrite.updatedOrder;
      }

      // 2) Cancelling a reserved order atomically releases reserved units AND updates order status
      if (
        nextStatus === 'cancelled' &&
        existing.inventoryReservationStatus === 'reserved' &&
        this.inventoryService
      ) {
        const orderWrite = this.commerceRepo.prepareAtomicOrderFulfilmentWrite({
          existing,
          expectedUpdateTime: existingMeta.updateTime,
          nextStatus,
          nextReservationStatus: 'released',
          actorUid: params.actorUid,
          note: reasonText || undefined,
          auditEntry,
        });

        const result = await this.inventoryService.releaseForOrder({
          order: existing,
          actorUid: params.actorUid,
          adminBearerToken: params.adminBearerToken,
          idempotencyKey: effectiveIdemKey,
          reason:
            reasonText || `Order ${existing.orderNumber} cancelled — releasing reserved stock.`,
          orderWrite,
        });

        return result.order ?? orderWrite.updatedOrder;
      }

      // 3) Non-inventory status transitions commit with optimistic updateTime precondition
      return await this.commerceRepo.updateOrderFulfilment({
        orderId: params.orderId,
        expectedUpdateTime: existingMeta.updateTime,
        nextStatus,
        nextReservationStatus: existing.inventoryReservationStatus ?? 'none',
        actorUid: params.actorUid,
        adminBearerToken: params.adminBearerToken,
        note: reasonText || undefined,
        auditEntry,
      });
    } catch (err) {
      if (err instanceof CommerceServiceError) {
        throw err;
      }
      if (err instanceof InventoryServiceError) {
        throw new CommerceServiceError(err.status, err.code, err.message);
      }
      if (err instanceof OrderConflictError) {
        throw new CommerceServiceError(err.status, err.code, err.message);
      }
      if (err instanceof ServerOrderWriteUnavailableError) {
        throw new CommerceServiceError(err.status, err.code, err.message);
      }
      throw err;
    }
  }
}
