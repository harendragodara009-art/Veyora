import crypto from 'node:crypto';
import {
  addressRecordSchema,
  cartItemDocSchema,
  orderRecordSchema,
  type AddressRecord,
  type CartItemDoc,
  type OrderFulfilmentAuditEntry,
  type OrderRecord,
  type OrderReservationStatus,
  type OrderStatus,
} from '../../src/schemas/commerce.schema.ts';
import {
  FirestoreRestError,
  firestoreRestCommitWrites,
  firestoreRestGetDocument,
  firestoreRestGetDocumentWithMeta,
  firestoreRestRunQuery,
  toFirestoreValue,
  type FirestoreRestValue,
} from './firestoreRestClient.ts';

export interface OrderAuditEvent {
  actorUid: string;
  actorRole: 'admin';
  action: string;
  orderId: string;
  fromStatus: OrderStatus;
  toStatus: OrderStatus;
  note?: string;
  createdAt: string;
}

export interface OrderWithMeta {
  order: OrderRecord;
  updateTime?: string;
}

export interface UpdateOrderFulfilmentParams {
  orderId: string;
  nextStatus: OrderStatus;
  nextReservationStatus?: OrderReservationStatus;
  auditEntry: OrderFulfilmentAuditEntry;
  actorUid: string;
  adminBearerToken?: string;
  note?: string;
  expectedUpdateTime?: string;
}

export interface AtomicOrderFulfilmentWrite {
  orderId: string;
  expectedUpdateTime?: string;
  updatedOrder: OrderRecord;
  auditAction: string;
  validateInMemory?: () => void;
  applyInMemory?: (commitTime: string) => OrderRecord;
}

export class OrderConflictError extends Error {
  status = 409;
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'OrderConflictError';
    this.code = code;
  }
}

export interface CommerceRepository {
  listUserCartItems(uid: string, bearerToken: string): Promise<CartItemDoc[]>;
  getUserAddress(uid: string, addressId: string, bearerToken: string): Promise<AddressRecord | null>;
  listUserOrders(uid: string, bearerToken: string): Promise<OrderRecord[]>;
  getOrderById(orderId: string, bearerToken: string): Promise<OrderRecord | null>;
  getOrderWithMeta(orderId: string, bearerToken: string): Promise<OrderWithMeta | null>;
  listAllOrders(adminBearerToken: string): Promise<OrderRecord[]>;
  createOrderIdempotent(order: OrderRecord): Promise<{ order: OrderRecord; created: boolean }>;
  prepareAtomicOrderFulfilmentWrite(params: {
    existing: OrderRecord;
    expectedUpdateTime?: string;
    nextStatus: OrderStatus;
    nextReservationStatus?: OrderReservationStatus;
    auditEntry: OrderFulfilmentAuditEntry;
    actorUid: string;
    note?: string;
  }): AtomicOrderFulfilmentWrite;
  updateOrderFulfilment(params: UpdateOrderFulfilmentParams): Promise<OrderRecord>;
  /** @deprecated Kept for Phase 06 compatibility; delegates to updateOrderFulfilment */
  updateOrderStatus(params: {
    orderId: string;
    nextStatus: OrderStatus;
    actorUid: string;
    note?: string;
    adminBearerToken?: string;
  }): Promise<OrderRecord>;
}

function safeParseCartItem(raw: Record<string, unknown>): CartItemDoc | null {
  const parsed = cartItemDocSchema.safeParse({
    productId: raw.id,
    qty: raw.qty,
    addedAt: typeof raw.addedAt === 'string' ? raw.addedAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  });
  return parsed.success ? parsed.data : null;
}

function safeParseAddress(raw: Record<string, unknown>): AddressRecord | null {
  const parsed = addressRecordSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

function safeParseOrder(raw: Record<string, unknown>): OrderRecord | null {
  const parsed = orderRecordSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function serializeOrderFieldsForFulfilmentUpdate(
  order: OrderRecord,
): Record<string, FirestoreRestValue> {
  const fields: Record<string, FirestoreRestValue> = {
    orderNumber: toFirestoreValue(order.orderNumber),
    ownerUid: toFirestoreValue(order.ownerUid),
    idempotencyKey: toFirestoreValue(order.idempotencyKey),
    items: toFirestoreValue(order.items),
    subtotal: toFirestoreValue(order.subtotal),
    tax: toFirestoreValue(order.tax),
    shipping: toFirestoreValue(order.shipping),
    total: toFirestoreValue(order.total),
    currency: toFirestoreValue(order.currency),
    shippingAddressSnapshot: toFirestoreValue(order.shippingAddressSnapshot),
    paymentStatus: toFirestoreValue(order.paymentStatus),
    orderStatus: toFirestoreValue(order.orderStatus),
    inventoryReservationStatus: toFirestoreValue(order.inventoryReservationStatus ?? 'none'),
    fulfilmentHistory: toFirestoreValue(order.fulfilmentHistory ?? []),
    createdAt: toFirestoreValue(order.createdAt, { asTimestamp: true }),
  };

  if (order.paymentProviderRef !== undefined) {
    fields.paymentProviderRef = toFirestoreValue(order.paymentProviderRef);
  }
  return fields;
}

export class ServerOrderWriteUnavailableError extends Error {
  status = 503;
  code = 'orders/server-write-unavailable';

  constructor(message: string) {
    super(message);
    this.name = 'ServerOrderWriteUnavailableError';
  }
}

export class FirestoreRestCommerceRepository implements CommerceRepository {
  async listUserCartItems(uid: string, bearerToken: string): Promise<CartItemDoc[]> {
    const rows = await firestoreRestRunQuery({
      parentPath: `carts/${uid}`,
      collectionId: 'items',
      limit: 50,
      bearerToken,
    });
    return rows.map(safeParseCartItem).filter((item): item is CartItemDoc => item !== null);
  }

  async getUserAddress(
    uid: string,
    addressId: string,
    bearerToken: string,
  ): Promise<AddressRecord | null> {
    const raw = await firestoreRestGetDocument({
      parentPath: `users/${uid}`,
      collectionId: 'addresses',
      docId: addressId,
      bearerToken,
    });
    return raw ? safeParseAddress(raw) : null;
  }

  async listUserOrders(uid: string, bearerToken: string): Promise<OrderRecord[]> {
    const rows = await firestoreRestRunQuery({
      collectionId: 'orders',
      whereField: 'ownerUid',
      whereValue: uid,
      limit: 100,
      bearerToken,
    });
    return rows
      .map(safeParseOrder)
      .filter((order): order is OrderRecord => order !== null)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async getOrderById(orderId: string, bearerToken: string): Promise<OrderRecord | null> {
    const raw = await firestoreRestGetDocument({
      collectionId: 'orders',
      docId: orderId,
      bearerToken,
    });
    return raw ? safeParseOrder(raw) : null;
  }

  async getOrderWithMeta(orderId: string, bearerToken: string): Promise<OrderWithMeta | null> {
    const raw = await firestoreRestGetDocumentWithMeta({
      collectionId: 'orders',
      docId: orderId,
      bearerToken,
    });
    if (!raw) return null;
    const order = safeParseOrder(raw.data);
    return order ? { order, updateTime: raw.updateTime } : null;
  }

  async listAllOrders(adminBearerToken: string): Promise<OrderRecord[]> {
    const rows = await firestoreRestRunQuery({
      collectionId: 'orders',
      limit: 200,
      bearerToken: adminBearerToken,
    });
    return rows
      .map(safeParseOrder)
      .filter((order): order is OrderRecord => order !== null)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async createOrderIdempotent(): Promise<{ order: OrderRecord; created: boolean }> {
    throw new ServerOrderWriteUnavailableError(
      'Production order creation remains disabled until an approved payment provider and server payment webhook verification are activated.',
    );
  }

  prepareAtomicOrderFulfilmentWrite(params: {
    existing: OrderRecord;
    expectedUpdateTime?: string;
    nextStatus: OrderStatus;
    nextReservationStatus?: OrderReservationStatus;
    auditEntry: OrderFulfilmentAuditEntry;
    actorUid: string;
    note?: string;
  }): AtomicOrderFulfilmentWrite {
    const nextHistory = [...(params.existing.fulfilmentHistory ?? []), params.auditEntry].slice(-50);
    const updatedOrder: OrderRecord = {
      ...params.existing,
      orderStatus: params.nextStatus,
      inventoryReservationStatus:
        params.nextReservationStatus ?? params.existing.inventoryReservationStatus ?? 'none',
      fulfilmentHistory: nextHistory,
      updatedAt: new Date().toISOString(),
    };
    return {
      orderId: params.existing.id,
      expectedUpdateTime: params.expectedUpdateTime,
      updatedOrder,
      auditAction: params.auditEntry.action,
    };
  }

  async updateOrderFulfilment(params: UpdateOrderFulfilmentParams): Promise<OrderRecord> {
    if (!params.adminBearerToken) {
      throw new ServerOrderWriteUnavailableError(
        'Verified administrator token is required to commit order fulfilment updates.',
      );
    }

    const existingMeta = await firestoreRestGetDocumentWithMeta({
      collectionId: 'orders',
      docId: params.orderId,
      bearerToken: params.adminBearerToken,
    });
    if (!existingMeta) {
      throw new Error('Order not found.');
    }

    const existing = safeParseOrder(existingMeta.data);
    if (!existing) {
      throw new Error('Stored order document failed schema validation.');
    }

    const preconditionTime = params.expectedUpdateTime ?? existingMeta.updateTime;
    const prepared = this.prepareAtomicOrderFulfilmentWrite({
      existing,
      expectedUpdateTime: preconditionTime,
      nextStatus: params.nextStatus,
      nextReservationStatus: params.nextReservationStatus,
      auditEntry: params.auditEntry,
      actorUid: params.actorUid,
      note: params.note,
    });

    const logId = `ord_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    try {
      const { commitTime } = await firestoreRestCommitWrites({
        bearerToken: params.adminBearerToken,
        writes: [
          {
            collectionId: 'orders',
            docId: params.orderId,
            fields: serializeOrderFieldsForFulfilmentUpdate(prepared.updatedOrder),
            serverTimestampFields: ['updatedAt'],
            ...(preconditionTime
              ? { updateTimePrecondition: preconditionTime }
              : { existsPrecondition: true }),
          },
          {
            collectionId: 'adminAuditLogs',
            docId: logId,
            existsPrecondition: false,
            fields: {
              actorUid: toFirestoreValue(params.actorUid),
              actorRole: toFirestoreValue('admin'),
              action: toFirestoreValue(params.auditEntry.action),
              targetPath: toFirestoreValue(`orders/${params.orderId}`),
            },
            serverTimestampFields: ['createdAt'],
          },
        ],
      });

      return {
        ...prepared.updatedOrder,
        updatedAt: commitTime,
      };
    } catch (err) {
      if (
        err instanceof FirestoreRestError &&
        (err.code === 'FAILED_PRECONDITION' ||
          err.code === 'ABORTED' ||
          err.code === 'ALREADY_EXISTS' ||
          err.status === 409)
      ) {
        throw new OrderConflictError(
          'orders/concurrent-modification',
          'Order record changed concurrently. Refresh order details before retrying.',
        );
      }
      throw err;
    }
  }

  async updateOrderStatus(params: {
    orderId: string;
    nextStatus: OrderStatus;
    actorUid: string;
    note?: string;
    adminBearerToken?: string;
  }): Promise<OrderRecord> {
    const existing = params.adminBearerToken
      ? await this.getOrderById(params.orderId, params.adminBearerToken)
      : null;
    if (!existing) {
      throw new ServerOrderWriteUnavailableError(
        'Order fulfilment updates require an authenticated administrator session.',
      );
    }
    return this.updateOrderFulfilment({
      orderId: params.orderId,
      nextStatus: params.nextStatus,
      actorUid: params.actorUid,
      adminBearerToken: params.adminBearerToken,
      note: params.note,
      auditEntry: {
        action: 'orders.status.update',
        fromStatus: existing.orderStatus,
        toStatus: params.nextStatus,
        actorUid: params.actorUid,
        reason: params.note?.trim() || null,
        createdAt: new Date().toISOString(),
      },
    });
  }
}

/**
 * Deterministic in-memory repository for automated unit & Express API tests.
 * Never used in production runtime.
 */
export class InMemoryCommerceRepository implements CommerceRepository {
  carts = new Map<string, Map<string, CartItemDoc>>();
  addresses = new Map<string, Map<string, AddressRecord>>();
  orders = new Map<string, OrderRecord>();
  orderVersions = new Map<string, number>();
  idempotencyIndex = new Map<string, string>();
  auditEvents: OrderAuditEvent[] = [];

  seedCartItem(uid: string, item: CartItemDoc): void {
    const userCart = this.carts.get(uid) ?? new Map<string, CartItemDoc>();
    userCart.set(item.productId, item);
    this.carts.set(uid, userCart);
  }

  seedAddress(uid: string, address: AddressRecord): void {
    const userAddrs = this.addresses.get(uid) ?? new Map<string, AddressRecord>();
    userAddrs.set(address.id, address);
    this.addresses.set(uid, userAddrs);
  }

  async listUserCartItems(uid: string): Promise<CartItemDoc[]> {
    return Array.from(this.carts.get(uid)?.values() ?? []);
  }

  async getUserAddress(uid: string, addressId: string): Promise<AddressRecord | null> {
    return this.addresses.get(uid)?.get(addressId) ?? null;
  }

  async listUserOrders(uid: string): Promise<OrderRecord[]> {
    return Array.from(this.orders.values())
      .filter((o) => o.ownerUid === uid)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async getOrderById(orderId: string): Promise<OrderRecord | null> {
    const existing = this.orders.get(orderId);
    return existing ? structuredClone(existing) : null;
  }

  async getOrderWithMeta(orderId: string): Promise<OrderWithMeta | null> {
    const existing = this.orders.get(orderId);
    if (!existing) return null;
    const ver = this.orderVersions.get(orderId) ?? 1;
    return { order: structuredClone(existing), updateTime: `ord_v${ver}` };
  }

  async listAllOrders(): Promise<OrderRecord[]> {
    return Array.from(this.orders.values())
      .map((o) => structuredClone(o))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async createOrderIdempotent(
    order: OrderRecord,
  ): Promise<{ order: OrderRecord; created: boolean }> {
    const existingId = this.idempotencyIndex.get(order.idempotencyKey);
    if (existingId) {
      const existing = this.orders.get(existingId);
      if (existing) {
        return { order: structuredClone(existing), created: false };
      }
    }
    const stored: OrderRecord = structuredClone(order);
    this.orders.set(stored.id, stored);
    this.orderVersions.set(stored.id, 1);
    this.idempotencyIndex.set(stored.idempotencyKey, stored.id);
    return { order: structuredClone(stored), created: true };
  }

  prepareAtomicOrderFulfilmentWrite(params: {
    existing: OrderRecord;
    expectedUpdateTime?: string;
    nextStatus: OrderStatus;
    nextReservationStatus?: OrderReservationStatus;
    auditEntry: OrderFulfilmentAuditEntry;
    actorUid: string;
    note?: string;
  }): AtomicOrderFulfilmentWrite {
    const orderId = params.existing.id;
    const nextHistory = [...(params.existing.fulfilmentHistory ?? []), params.auditEntry].slice(-50);
    const updatedOrder: OrderRecord = {
      ...params.existing,
      orderStatus: params.nextStatus,
      inventoryReservationStatus:
        params.nextReservationStatus ?? params.existing.inventoryReservationStatus ?? 'none',
      fulfilmentHistory: nextHistory,
      updatedAt: new Date().toISOString(),
    };

    const validateInMemory = () => {
      const current = this.orders.get(orderId);
      if (!current) {
        throw new OrderConflictError('orders/not-found', 'Order no longer exists.');
      }
      if (params.expectedUpdateTime) {
        const currentVer = this.orderVersions.get(orderId) ?? 1;
        if (`ord_v${currentVer}` !== params.expectedUpdateTime) {
          throw new OrderConflictError(
            'orders/concurrent-modification',
            'Order record changed concurrently. Refresh order details before retrying.',
          );
        }
      }
    };

    const applyInMemory = (commitTime: string): OrderRecord => {
      const currentVer = this.orderVersions.get(orderId) ?? 1;
      const stored: OrderRecord = {
        ...structuredClone(updatedOrder),
        updatedAt: commitTime,
      };
      this.orders.set(orderId, stored);
      this.orderVersions.set(orderId, currentVer + 1);
      this.auditEvents.push({
        actorUid: params.actorUid,
        actorRole: 'admin',
        action: params.auditEntry.action,
        orderId,
        fromStatus: params.existing.orderStatus,
        toStatus: params.nextStatus,
        note: params.note ?? params.auditEntry.reason ?? undefined,
        createdAt: commitTime,
      });
      return structuredClone(stored);
    };

    return {
      orderId,
      expectedUpdateTime: params.expectedUpdateTime,
      updatedOrder,
      auditAction: params.auditEntry.action,
      validateInMemory,
      applyInMemory,
    };
  }

  async updateOrderFulfilment(params: UpdateOrderFulfilmentParams): Promise<OrderRecord> {
    const existing = this.orders.get(params.orderId);
    if (!existing) {
      throw new Error('Order not found.');
    }
    const prepared = this.prepareAtomicOrderFulfilmentWrite({
      existing,
      expectedUpdateTime: params.expectedUpdateTime,
      nextStatus: params.nextStatus,
      nextReservationStatus: params.nextReservationStatus,
      auditEntry: params.auditEntry,
      actorUid: params.actorUid,
      note: params.note,
    });
    prepared.validateInMemory!();
    return prepared.applyInMemory!(new Date().toISOString());
  }

  async updateOrderStatus(params: {
    orderId: string;
    nextStatus: OrderStatus;
    actorUid: string;
    note?: string;
  }): Promise<OrderRecord> {
    const existing = this.orders.get(params.orderId);
    if (!existing) {
      throw new Error('Order not found.');
    }
    return this.updateOrderFulfilment({
      orderId: params.orderId,
      nextStatus: params.nextStatus,
      actorUid: params.actorUid,
      note: params.note,
      auditEntry: {
        action: 'orders.status.update',
        fromStatus: existing.orderStatus,
        toStatus: params.nextStatus,
        actorUid: params.actorUid,
        reason: params.note?.trim() || null,
        createdAt: new Date().toISOString(),
      },
    });
  }
}

export function generateOrderNumber(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `VEY-${y}${m}${d}-${suffix}`;
}
