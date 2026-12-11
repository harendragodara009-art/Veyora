import crypto from 'node:crypto';
import {
  inventoryMovementRecordSchema,
  inventoryRecordSchema,
  publicAvailabilityRecordSchema,
  type InventoryMovementRecord,
  type InventoryRecord,
  type PublicAvailabilityRecord,
} from '../../src/schemas/inventory.schema.ts';
import type { OrderRecord } from '../../src/schemas/commerce.schema.ts';
import {
  OrderConflictError,
  serializeOrderFieldsForFulfilmentUpdate,
  type AtomicOrderFulfilmentWrite,
} from './commerceRepository.ts';
import {
  FirestoreRestError,
  firestoreRestCommitWrites,
  firestoreRestGetDocument,
  firestoreRestGetDocumentWithMeta,
  firestoreRestRunQuery,
  toFirestoreValue,
  type FirestoreCommitWriteSpec,
  type FirestoreRestValue,
} from './firestoreRestClient.ts';

export interface InventoryWithMeta {
  record: InventoryRecord;
  updateTime?: string;
}

export interface InventoryIdempotencyRecord {
  id: string;
  idempotencyKey: string;
  productId: string;
  movementId: string;
  action: string;
  actorUid: string;
  createdAt: string;
}

export interface AtomicInventoryMutationPayload {
  isCreate: boolean;
  expectedVersion: number;
  expectedUpdateTime?: string;
  inventory: InventoryRecord;
  movement: InventoryMovementRecord;
  publicAvailability: PublicAvailabilityRecord;
  idempotencyDocId: string;
  idempotencyAction: string;
  actorUid: string;
  adminBearerToken: string;
}

export interface AtomicBatchOrderInventoryItem {
  expectedVersion: number;
  expectedUpdateTime?: string;
  inventory: InventoryRecord;
  movement: InventoryMovementRecord;
  publicAvailability: PublicAvailabilityRecord;
  idempotencyDocId: string;
  idempotencyAction: string;
}

export class InventoryConflictError extends Error {
  status = 409;
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'InventoryConflictError';
    this.code = code;
  }
}

export interface InventoryRepository {
  getInventory(productId: string, adminBearerToken: string): Promise<InventoryWithMeta | null>;
  listInventory(adminBearerToken: string, limit?: number): Promise<InventoryRecord[]>;
  listMovements(adminBearerToken: string, limit?: number): Promise<InventoryMovementRecord[]>;
  getMovementById(
    movementId: string,
    adminBearerToken: string,
  ): Promise<InventoryMovementRecord | null>;
  getIdempotencyRecord(
    idempotencyDocId: string,
    adminBearerToken: string,
  ): Promise<InventoryIdempotencyRecord | null>;
  listPublicAvailability(limit?: number): Promise<PublicAvailabilityRecord[]>;
  getPublicAvailability(productId: string): Promise<PublicAvailabilityRecord | null>;
  commitAtomicMutation(
    payload: AtomicInventoryMutationPayload,
  ): Promise<{ inventory: InventoryRecord; movement: InventoryMovementRecord }>;
  commitAtomicBatchOrderMutation(params: {
    orderId: string;
    action: string;
    actorUid: string;
    adminBearerToken: string;
    items: AtomicBatchOrderInventoryItem[];
    orderWrite?: AtomicOrderFulfilmentWrite;
  }): Promise<{
    inventories: InventoryRecord[];
    movements: InventoryMovementRecord[];
    order?: OrderRecord;
  }>;
}

export function buildInventoryIdempotencyDocId(productId: string, idempotencyKey: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${productId}:${idempotencyKey}`)
    .digest('hex')
    .slice(0, 40);
  return `idem_${hash}`;
}

function safeParseInventory(raw: Record<string, unknown>): InventoryRecord | null {
  const parsed = inventoryRecordSchema.safeParse({
    ...raw,
    productId: typeof raw.productId === 'string' ? raw.productId : raw.id,
  });
  return parsed.success ? parsed.data : null;
}

function safeParseMovement(raw: Record<string, unknown>): InventoryMovementRecord | null {
  const parsed = inventoryMovementRecordSchema.safeParse({
    ...raw,
    movementId: typeof raw.movementId === 'string' ? raw.movementId : raw.id,
  });
  return parsed.success ? parsed.data : null;
}

function safeParsePublicAvailability(
  raw: Record<string, unknown>,
): PublicAvailabilityRecord | null {
  const parsed = publicAvailabilityRecordSchema.safeParse({
    ...raw,
    productId: typeof raw.productId === 'string' ? raw.productId : raw.id,
  });
  return parsed.success ? parsed.data : null;
}

function safeParseIdempotency(raw: Record<string, unknown>): InventoryIdempotencyRecord | null {
  if (
    typeof raw.id !== 'string' ||
    typeof raw.idempotencyKey !== 'string' ||
    typeof raw.productId !== 'string' ||
    typeof raw.movementId !== 'string' ||
    typeof raw.action !== 'string' ||
    typeof raw.actorUid !== 'string'
  ) {
    return null;
  }
  return {
    id: raw.id,
    idempotencyKey: raw.idempotencyKey,
    productId: raw.productId,
    movementId: raw.movementId,
    action: raw.action,
    actorUid: raw.actorUid,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
  };
}

function serializeInventoryFields(record: InventoryRecord): Record<string, FirestoreRestValue> {
  return {
    productId: toFirestoreValue(record.productId),
    skuSnapshot: toFirestoreValue(record.skuSnapshot),
    trackingEnabled: toFirestoreValue(record.trackingEnabled),
    onHand: toFirestoreValue(record.onHand, { asInteger: true }),
    reserved: toFirestoreValue(record.reserved, { asInteger: true }),
    lowStockThreshold:
      record.lowStockThreshold === null
        ? { nullValue: null }
        : toFirestoreValue(record.lowStockThreshold, { asInteger: true }),
    updatedBy: toFirestoreValue(record.updatedBy),
    version: toFirestoreValue(record.version, { asInteger: true }),
  };
}

function serializeMovementFields(
  movement: InventoryMovementRecord,
): Record<string, FirestoreRestValue> {
  return {
    movementId: toFirestoreValue(movement.movementId),
    productId: toFirestoreValue(movement.productId),
    skuSnapshot: toFirestoreValue(movement.skuSnapshot),
    productNameSnapshot: toFirestoreValue(movement.productNameSnapshot),
    movementType: toFirestoreValue(movement.movementType),
    quantityDelta: toFirestoreValue(movement.quantityDelta, { asInteger: true }),
    onHandBefore: toFirestoreValue(movement.onHandBefore, { asInteger: true }),
    onHandAfter: toFirestoreValue(movement.onHandAfter, { asInteger: true }),
    reservedBefore: toFirestoreValue(movement.reservedBefore, { asInteger: true }),
    reservedAfter: toFirestoreValue(movement.reservedAfter, { asInteger: true }),
    reason: toFirestoreValue(movement.reason),
    referenceType: toFirestoreValue(movement.referenceType),
    referenceId:
      movement.referenceId === null ? { nullValue: null } : toFirestoreValue(movement.referenceId),
    idempotencyKey: toFirestoreValue(movement.idempotencyKey),
    actorUid: toFirestoreValue(movement.actorUid),
  };
}

function serializePublicAvailabilityFields(
  record: PublicAvailabilityRecord,
): Record<string, FirestoreRestValue> {
  return {
    productId: toFirestoreValue(record.productId),
    availabilityState: toFirestoreValue(record.availabilityState),
    trackingEnabled: toFirestoreValue(record.trackingEnabled),
  };
}

function buildAuditWrite(params: {
  actorUid: string;
  action: string;
  targetPath: string;
}): FirestoreCommitWriteSpec {
  const logId = `inv_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  return {
    collectionId: 'adminAuditLogs',
    docId: logId,
    existsPrecondition: false,
    fields: {
      actorUid: toFirestoreValue(params.actorUid),
      actorRole: toFirestoreValue('admin'),
      action: toFirestoreValue(params.action),
      targetPath: toFirestoreValue(params.targetPath),
    },
    serverTimestampFields: ['createdAt'],
  };
}

export class FirestoreRestInventoryRepository implements InventoryRepository {
  async getInventory(
    productId: string,
    adminBearerToken: string,
  ): Promise<InventoryWithMeta | null> {
    const raw = await firestoreRestGetDocumentWithMeta({
      collectionId: 'inventory',
      docId: productId,
      bearerToken: adminBearerToken,
    });
    if (!raw) return null;
    const record = safeParseInventory(raw.data);
    return record ? { record, updateTime: raw.updateTime } : null;
  }

  async listInventory(adminBearerToken: string, limit = 200): Promise<InventoryRecord[]> {
    const rows = await firestoreRestRunQuery({
      collectionId: 'inventory',
      limit,
      bearerToken: adminBearerToken,
    });
    return rows
      .map(safeParseInventory)
      .filter((r): r is InventoryRecord => r !== null);
  }

  async listMovements(
    adminBearerToken: string,
    limit = 200,
  ): Promise<InventoryMovementRecord[]> {
    const rows = await firestoreRestRunQuery({
      collectionId: 'inventoryMovements',
      limit,
      bearerToken: adminBearerToken,
    });
    return rows
      .map(safeParseMovement)
      .filter((m): m is InventoryMovementRecord => m !== null)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async getMovementById(
    movementId: string,
    adminBearerToken: string,
  ): Promise<InventoryMovementRecord | null> {
    const raw = await firestoreRestGetDocument({
      collectionId: 'inventoryMovements',
      docId: movementId,
      bearerToken: adminBearerToken,
    });
    return raw ? safeParseMovement(raw) : null;
  }

  async getIdempotencyRecord(
    idempotencyDocId: string,
    adminBearerToken: string,
  ): Promise<InventoryIdempotencyRecord | null> {
    const raw = await firestoreRestGetDocument({
      collectionId: 'inventoryIdempotency',
      docId: idempotencyDocId,
      bearerToken: adminBearerToken,
    });
    return raw ? safeParseIdempotency(raw) : null;
  }

  async listPublicAvailability(limit = 200): Promise<PublicAvailabilityRecord[]> {
    const rows = await firestoreRestRunQuery({
      collectionId: 'productAvailability',
      limit,
    });
    return rows
      .map(safeParsePublicAvailability)
      .filter((r): r is PublicAvailabilityRecord => r !== null);
  }

  async getPublicAvailability(productId: string): Promise<PublicAvailabilityRecord | null> {
    const raw = await firestoreRestGetDocument({
      collectionId: 'productAvailability',
      docId: productId,
    });
    return raw ? safeParsePublicAvailability(raw) : null;
  }

  async commitAtomicMutation(
    payload: AtomicInventoryMutationPayload,
  ): Promise<{ inventory: InventoryRecord; movement: InventoryMovementRecord }> {
    const inventoryWrite: FirestoreCommitWriteSpec = {
      collectionId: 'inventory',
      docId: payload.inventory.productId,
      fields: serializeInventoryFields(payload.inventory),
      serverTimestampFields: ['updatedAt'],
      ...(payload.isCreate
        ? { existsPrecondition: false }
        : payload.expectedUpdateTime
          ? { updateTimePrecondition: payload.expectedUpdateTime }
          : { existsPrecondition: true }),
    };

    const movementWrite: FirestoreCommitWriteSpec = {
      collectionId: 'inventoryMovements',
      docId: payload.movement.movementId,
      fields: serializeMovementFields(payload.movement),
      serverTimestampFields: ['createdAt'],
      existsPrecondition: false,
    };

    const idempotencyWrite: FirestoreCommitWriteSpec = {
      collectionId: 'inventoryIdempotency',
      docId: payload.idempotencyDocId,
      fields: {
        idempotencyKey: toFirestoreValue(payload.movement.idempotencyKey),
        productId: toFirestoreValue(payload.inventory.productId),
        movementId: toFirestoreValue(payload.movement.movementId),
        action: toFirestoreValue(payload.idempotencyAction),
        actorUid: toFirestoreValue(payload.actorUid),
      },
      serverTimestampFields: ['createdAt'],
      existsPrecondition: false,
    };

    const publicAvailabilityWrite: FirestoreCommitWriteSpec = {
      collectionId: 'productAvailability',
      docId: payload.publicAvailability.productId,
      fields: serializePublicAvailabilityFields(payload.publicAvailability),
      serverTimestampFields: ['updatedAt'],
    };

    const auditWrite = buildAuditWrite({
      actorUid: payload.actorUid,
      action: payload.idempotencyAction,
      targetPath: `inventory/${payload.inventory.productId}`,
    });

    try {
      const { commitTime } = await firestoreRestCommitWrites({
        bearerToken: payload.adminBearerToken,
        writes: [
          inventoryWrite,
          movementWrite,
          idempotencyWrite,
          publicAvailabilityWrite,
          auditWrite,
        ],
      });

      return {
        inventory: { ...payload.inventory, updatedAt: commitTime },
        movement: { ...payload.movement, createdAt: commitTime },
      };
    } catch (err) {
      if (
        err instanceof FirestoreRestError &&
        (err.code === 'FAILED_PRECONDITION' ||
          err.code === 'ALREADY_EXISTS' ||
          err.code === 'ABORTED' ||
          err.status === 409)
      ) {
        throw new InventoryConflictError(
          'inventory/concurrent-modification',
          'Inventory record changed concurrently or this idempotency key was already processed. Reload and verify the latest stock balance.',
        );
      }
      throw err;
    }
  }

  async commitAtomicBatchOrderMutation(params: {
    orderId: string;
    action: string;
    actorUid: string;
    adminBearerToken: string;
    items: AtomicBatchOrderInventoryItem[];
    orderWrite?: AtomicOrderFulfilmentWrite;
  }): Promise<{
    inventories: InventoryRecord[];
    movements: InventoryMovementRecord[];
    order?: OrderRecord;
  }> {
    if (params.items.length === 0 && !params.orderWrite) {
      return { inventories: [], movements: [] };
    }

    const writes: FirestoreCommitWriteSpec[] = [];
    for (const item of params.items) {
      writes.push({
        collectionId: 'inventory',
        docId: item.inventory.productId,
        fields: serializeInventoryFields(item.inventory),
        serverTimestampFields: ['updatedAt'],
        ...(item.expectedUpdateTime
          ? { updateTimePrecondition: item.expectedUpdateTime }
          : { existsPrecondition: true }),
      });
      writes.push({
        collectionId: 'inventoryMovements',
        docId: item.movement.movementId,
        fields: serializeMovementFields(item.movement),
        serverTimestampFields: ['createdAt'],
        existsPrecondition: false,
      });
      writes.push({
        collectionId: 'inventoryIdempotency',
        docId: item.idempotencyDocId,
        fields: {
          idempotencyKey: toFirestoreValue(item.movement.idempotencyKey),
          productId: toFirestoreValue(item.inventory.productId),
          movementId: toFirestoreValue(item.movement.movementId),
          action: toFirestoreValue(item.idempotencyAction),
          actorUid: toFirestoreValue(params.actorUid),
        },
        serverTimestampFields: ['createdAt'],
        existsPrecondition: false,
      });
      writes.push({
        collectionId: 'productAvailability',
        docId: item.publicAvailability.productId,
        fields: serializePublicAvailabilityFields(item.publicAvailability),
        serverTimestampFields: ['updatedAt'],
      });
    }

    if (params.orderWrite) {
      writes.push({
        collectionId: 'orders',
        docId: params.orderWrite.orderId,
        fields: serializeOrderFieldsForFulfilmentUpdate(params.orderWrite.updatedOrder),
        serverTimestampFields: ['updatedAt'],
        ...(params.orderWrite.expectedUpdateTime
          ? { updateTimePrecondition: params.orderWrite.expectedUpdateTime }
          : { existsPrecondition: true }),
      });
    }

    writes.push(
      buildAuditWrite({
        actorUid: params.actorUid,
        action: params.orderWrite?.auditAction ?? params.action,
        targetPath: `orders/${params.orderId}`,
      }),
    );

    try {
      const { commitTime } = await firestoreRestCommitWrites({
        bearerToken: params.adminBearerToken,
        writes,
      });

      return {
        inventories: params.items.map((item) => ({ ...item.inventory, updatedAt: commitTime })),
        movements: params.items.map((item) => ({ ...item.movement, createdAt: commitTime })),
        ...(params.orderWrite
          ? { order: { ...params.orderWrite.updatedOrder, updatedAt: commitTime } }
          : {}),
      };
    } catch (err) {
      if (
        err instanceof FirestoreRestError &&
        (err.code === 'FAILED_PRECONDITION' ||
          err.code === 'ALREADY_EXISTS' ||
          err.code === 'ABORTED' ||
          err.status === 409)
      ) {
        throw new InventoryConflictError(
          'inventory/concurrent-modification',
          'Order and inventory operation conflicted with a concurrent update. Refresh order and inventory status before retrying.',
        );
      }
      throw err;
    }
  }
}

/**
 * Deterministic in-memory repository with true optimistic concurrency checks,
 * atomic batch commit/rollback semantics, and idempotency enforcement for automated tests.
 */
export class InMemoryInventoryRepository implements InventoryRepository {
  inventory = new Map<string, InventoryRecord>();
  movements = new Map<string, InventoryMovementRecord>();
  idempotency = new Map<string, InventoryIdempotencyRecord>();
  publicAvailability = new Map<string, PublicAvailabilityRecord>();
  auditEvents: Array<{ actorUid: string; action: string; targetPath: string; createdAt: string }> = [];

  async getInventory(productId: string): Promise<InventoryWithMeta | null> {
    const rec = this.inventory.get(productId);
    if (!rec) return null;
    return { record: structuredClone(rec), updateTime: `v${rec.version}` };
  }

  async listInventory(): Promise<InventoryRecord[]> {
    return Array.from(this.inventory.values()).map((rec) => structuredClone(rec));
  }

  async listMovements(_token: string, limit = 200): Promise<InventoryMovementRecord[]> {
    return Array.from(this.movements.values())
      .map((m) => structuredClone(m))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, limit);
  }

  async getMovementById(movementId: string): Promise<InventoryMovementRecord | null> {
    const m = this.movements.get(movementId);
    return m ? structuredClone(m) : null;
  }

  async getIdempotencyRecord(idempotencyDocId: string): Promise<InventoryIdempotencyRecord | null> {
    const rec = this.idempotency.get(idempotencyDocId);
    return rec ? structuredClone(rec) : null;
  }

  async listPublicAvailability(): Promise<PublicAvailabilityRecord[]> {
    return Array.from(this.publicAvailability.values()).map((r) => structuredClone(r));
  }

  async getPublicAvailability(productId: string): Promise<PublicAvailabilityRecord | null> {
    const r = this.publicAvailability.get(productId);
    return r ? structuredClone(r) : null;
  }

  async commitAtomicMutation(
    payload: AtomicInventoryMutationPayload,
  ): Promise<{ inventory: InventoryRecord; movement: InventoryMovementRecord }> {
    if (this.idempotency.has(payload.idempotencyDocId)) {
      throw new InventoryConflictError(
        'inventory/idempotency-conflict',
        'Idempotency key was already processed.',
      );
    }

    const current = this.inventory.get(payload.inventory.productId);
    if (payload.isCreate) {
      if (current) {
        throw new InventoryConflictError(
          'inventory/already-initialized',
          'Inventory has already been initialized for this product.',
        );
      }
    } else {
      if (!current || current.version !== payload.expectedVersion) {
        throw new InventoryConflictError(
          'inventory/concurrent-modification',
          'Inventory version mismatch due to concurrent update.',
        );
      }
    }

    const now = new Date().toISOString();
    const storedInventory: InventoryRecord = { ...structuredClone(payload.inventory), updatedAt: now };
    const storedMovement: InventoryMovementRecord = { ...structuredClone(payload.movement), createdAt: now };
    const storedPublic: PublicAvailabilityRecord = {
      ...structuredClone(payload.publicAvailability),
      updatedAt: now,
    };

    this.inventory.set(storedInventory.productId, storedInventory);
    this.movements.set(storedMovement.movementId, storedMovement);
    this.publicAvailability.set(storedPublic.productId, storedPublic);
    this.idempotency.set(payload.idempotencyDocId, {
      id: payload.idempotencyDocId,
      idempotencyKey: storedMovement.idempotencyKey,
      productId: storedInventory.productId,
      movementId: storedMovement.movementId,
      action: payload.idempotencyAction,
      actorUid: payload.actorUid,
      createdAt: now,
    });
    this.auditEvents.push({
      actorUid: payload.actorUid,
      action: payload.idempotencyAction,
      targetPath: `inventory/${storedInventory.productId}`,
      createdAt: now,
    });

    return {
      inventory: structuredClone(storedInventory),
      movement: structuredClone(storedMovement),
    };
  }

  async commitAtomicBatchOrderMutation(params: {
    orderId: string;
    action: string;
    actorUid: string;
    adminBearerToken: string;
    items: AtomicBatchOrderInventoryItem[];
    orderWrite?: AtomicOrderFulfilmentWrite;
  }): Promise<{
    inventories: InventoryRecord[];
    movements: InventoryMovementRecord[];
    order?: OrderRecord;
  }> {
    // Phase 1: Validate ALL inventory AND order preconditions atomically before mutating anything
    if (params.orderWrite?.validateInMemory) {
      try {
        params.orderWrite.validateInMemory();
      } catch (err) {
        if (err instanceof OrderConflictError) {
          throw new InventoryConflictError(err.code, err.message);
        }
        throw err;
      }
    }

    for (const item of params.items) {
      if (this.idempotency.has(item.idempotencyDocId)) {
        throw new InventoryConflictError(
          'inventory/idempotency-conflict',
          `Idempotency key already used for product ${item.inventory.productId}.`,
        );
      }
      const current = this.inventory.get(item.inventory.productId);
      if (!current || current.version !== item.expectedVersion) {
        throw new InventoryConflictError(
          'inventory/concurrent-modification',
          `Concurrent stock change detected for product ${item.inventory.productId}.`,
        );
      }
    }

    // Phase 2: Apply ALL inventory + order writes atomically (zero partial mutation possible)
    const now = new Date().toISOString();
    const inventories: InventoryRecord[] = [];
    const movements: InventoryMovementRecord[] = [];

    for (const item of params.items) {
      const storedInventory: InventoryRecord = { ...structuredClone(item.inventory), updatedAt: now };
      const storedMovement: InventoryMovementRecord = { ...structuredClone(item.movement), createdAt: now };
      const storedPublic: PublicAvailabilityRecord = {
        ...structuredClone(item.publicAvailability),
        updatedAt: now,
      };
      this.inventory.set(storedInventory.productId, storedInventory);
      this.movements.set(storedMovement.movementId, storedMovement);
      this.publicAvailability.set(storedPublic.productId, storedPublic);
      this.idempotency.set(item.idempotencyDocId, {
        id: item.idempotencyDocId,
        idempotencyKey: storedMovement.idempotencyKey,
        productId: storedInventory.productId,
        movementId: storedMovement.movementId,
        action: item.idempotencyAction,
        actorUid: params.actorUid,
        createdAt: now,
      });
      inventories.push(structuredClone(storedInventory));
      movements.push(structuredClone(storedMovement));
    }

    let committedOrder: OrderRecord | undefined;
    if (params.orderWrite) {
      committedOrder = params.orderWrite.applyInMemory
        ? params.orderWrite.applyInMemory(now)
        : { ...structuredClone(params.orderWrite.updatedOrder), updatedAt: now };
    }

    this.auditEvents.push({
      actorUid: params.actorUid,
      action: params.orderWrite?.auditAction ?? params.action,
      targetPath: `orders/${params.orderId}`,
      createdAt: now,
    });

    return {
      inventories,
      movements,
      ...(committedOrder ? { order: committedOrder } : {}),
    };
  }
}
