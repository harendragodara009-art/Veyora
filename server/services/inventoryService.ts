import crypto from 'node:crypto';
import {
  paginateItems,
  type ProductRecord,
} from '../../src/schemas/catalogue.schema.ts';
import {
  isOrderPaymentEligibleForFulfilment,
  type OrderRecord,
} from '../../src/schemas/commerce.schema.ts';
import {
  adjustStockInputSchema,
  computeAvailableQuantity,
  deriveInventoryStatus,
  derivePublicAvailabilityState,
  initializeInventoryInputSchema,
  INVENTORY_MOVEMENT_TYPES,
  INVENTORY_STATUSES,
  MAX_INVENTORY_UNITS,
  receiveStockInputSchema,
  summarizeInventoryMetrics,
  toInventoryRecordView,
  toPublicAvailabilityApiItem,
  updateInventoryTrackingInputSchema,
  type InventoryMovementRecord,
  type InventoryMovementType,
  type InventoryOperationalSummary,
  type InventoryRecord,
  type InventoryRecordView,
  type InventoryStatus,
  type PublicAvailabilityRecord,
} from '../../src/schemas/inventory.schema.ts';
import type { CatalogueRepository } from './catalogueRepository.ts';
import type { AtomicOrderFulfilmentWrite } from './commerceRepository.ts';
import { FirestoreRestError } from './firestoreRestClient.ts';
import {
  buildInventoryIdempotencyDocId,
  InventoryConflictError,
  type AtomicBatchOrderInventoryItem,
  type InventoryRepository,
} from './inventoryRepository.ts';
import {
  DisabledLowStockNotificationService,
  type LowStockNotificationService,
} from './lowStockNotificationService.ts';

export class InventoryServiceError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'InventoryServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface AdminInventoryRow {
  productId: string;
  productName: string;
  slug: string;
  sku: string;
  productStatus: ProductRecord['status'];
  categoryId: string;
  categoryName: string;
  imageUrl: string;
  sellingPrice: number;
  status: InventoryStatus;
  trackingEnabled: boolean | null;
  onHand: number | null;
  reserved: number | null;
  available: number | null;
  lowStockThreshold: number | null;
  version: number | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface CartItemInventoryEvaluation {
  allowed: boolean;
  inventoryState: 'available' | 'out_of_stock' | 'insufficient_stock' | 'unconfigured' | 'tracking_disabled';
  reason: string | null;
}

function generateMovementId(): string {
  return `mov_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
}

function aggregateOrderItemQuantities(order: OrderRecord): Array<{
  productId: string;
  sku: string;
  name: string;
  qty: number;
}> {
  const byProduct = new Map<string, { productId: string; sku: string; name: string; qty: number }>();
  for (const item of order.items) {
    const existing = byProduct.get(item.productId);
    if (existing) {
      existing.qty += item.quantity;
    } else {
      byProduct.set(item.productId, {
        productId: item.productId,
        sku: item.sku,
        name: item.productName,
        qty: item.quantity,
      });
    }
  }
  return Array.from(byProduct.values());
}

export class InventoryService {
  private readonly inventoryRepo: InventoryRepository;
  private readonly catalogueRepo: CatalogueRepository;
  private readonly notificationService: LowStockNotificationService;

  constructor(params: {
    inventoryRepo: InventoryRepository;
    catalogueRepo: CatalogueRepository;
    notificationService?: LowStockNotificationService;
  }) {
    this.inventoryRepo = params.inventoryRepo;
    this.catalogueRepo = params.catalogueRepo;
    this.notificationService =
      params.notificationService ?? new DisabledLowStockNotificationService();
  }

  // ===========================================================================
  // Public Non-Sensitive Availability (Storefront & Product Detail)
  // Strictly filtered to published products in active categories;
  // strictly allowlists 4 non-sensitive fields: productId, availabilityState, trackingEnabled, updatedAt.
  // ===========================================================================

  async getPublicAvailabilityMap(
    productIds?: string[],
  ): Promise<Record<string, PublicAvailabilityRecord>> {
    const [publishedProducts, activeCategories, records] = await Promise.all([
      this.catalogueRepo.listPublishedProducts(200),
      this.catalogueRepo.listActiveCategories(200),
      this.inventoryRepo.listPublicAvailability(200),
    ]);

    const activeCategoryIds = new Set(activeCategories.map((c) => c.id));
    const publishedById = new Map(
      publishedProducts
        .filter((p) => p.status === 'published' && activeCategoryIds.has(p.categoryId))
        .map((p) => [p.id, p]),
    );
    const availById = new Map(records.map((r) => [r.productId, r]));
    const result: Record<string, PublicAvailabilityRecord> = {};

    const targetIds =
      productIds && productIds.length > 0
        ? productIds.filter((id) => publishedById.has(id))
        : Array.from(publishedById.keys());

    for (const productId of targetIds) {
      const product = publishedById.get(productId)!;
      const rec = availById.get(productId);
      result[productId] = toPublicAvailabilityApiItem(
        rec ?? {
          productId,
          availabilityState: 'confirming',
          trackingEnabled: false,
          updatedAt: product.updatedAt,
        },
      );
    }

    return result;
  }

  async getPublicAvailabilityForProduct(productId: string): Promise<PublicAvailabilityRecord> {
    const [publishedProducts, activeCategories, rec] = await Promise.all([
      this.catalogueRepo.listPublishedProducts(200),
      this.catalogueRepo.listActiveCategories(200),
      this.inventoryRepo.getPublicAvailability(productId),
    ]);

    const activeCategoryIds = new Set(activeCategories.map((c) => c.id));
    const product = publishedProducts.find(
      (p) => p.id === productId && p.status === 'published' && activeCategoryIds.has(p.categoryId),
    );
    if (!product) {
      throw new InventoryServiceError(
        404,
        'inventory/product-not-found',
        'Product availability not found.',
      );
    }

    return toPublicAvailabilityApiItem(
      rec ?? {
        productId: product.id,
        availabilityState: 'confirming',
        trackingEnabled: false,
        updatedAt: product.updatedAt,
      },
    );
  }

  // ===========================================================================
  // Read-Only Checkout Quote Inventory Validation (NEVER reserves or mutates)
  // ===========================================================================

  async evaluateCartItemInventory(params: {
    product: ProductRecord;
    qty: number;
    callerBearerToken: string;
  }): Promise<CartItemInventoryEvaluation> {
    const { product, qty } = params;

    // Step 1: Attempt authoritative private inventory read (available in tests & server-IAM contexts)
    try {
      const existing = await this.inventoryRepo.getInventory(
        product.id,
        params.callerBearerToken,
      );

      if (existing) {
        const rec = existing.record;
        if (!rec.trackingEnabled) {
          if (product.availability === 'out_of_stock') {
            return {
              allowed: false,
              inventoryState: 'out_of_stock',
              reason: `${product.name} is currently unavailable.`,
            };
          }
          return {
            allowed: false,
            inventoryState: 'tracking_disabled',
            reason: `${product.name} cannot be checked out while inventory tracking is disabled pending store availability policy.`,
          };
        }

        const available = computeAvailableQuantity(rec);
        if (available <= 0) {
          return {
            allowed: false,
            inventoryState: 'out_of_stock',
            reason: `${product.name} is currently unavailable.`,
          };
        }
        if (qty > available) {
          // Intentionally never leaks exact internal stock count to customers
          return {
            allowed: false,
            inventoryState: 'insufficient_stock',
            reason: `Requested quantity for ${product.name} is currently not available. Please adjust the quantity in your bag.`,
          };
        }
        return {
          allowed: true,
          inventoryState: 'available',
          reason: null,
        };
      }

      // No authoritative inventory record exists -> explicitly unconfigured (never assumed in-stock)
      return {
        allowed: false,
        inventoryState: 'unconfigured',
        reason: `Availability for ${product.name} is being confirmed before checkout.`,
      };
    } catch (err) {
      // On Starter Tier runtime with a customer token, private inventory/{productId} denies read (403);
      // fall back safely to the atomically maintained non-sensitive public projection.
      if (
        !(err instanceof FirestoreRestError) ||
        (err.status !== 403 && err.code !== 'PERMISSION_DENIED')
      ) {
        throw err;
      }
    }

    const publicRec = await this.inventoryRepo.getPublicAvailability(product.id);
    if (!publicRec || publicRec.availabilityState === 'confirming') {
      return {
        allowed: false,
        inventoryState: 'unconfigured',
        reason: `Availability for ${product.name} is being confirmed before checkout.`,
      };
    }
    if (publicRec.availabilityState === 'unavailable') {
      return {
        allowed: false,
        inventoryState: 'out_of_stock',
        reason: `${product.name} is currently unavailable.`,
      };
    }
    if (publicRec.availabilityState === 'tracking_disabled') {
      if (product.availability === 'out_of_stock') {
        return {
          allowed: false,
          inventoryState: 'out_of_stock',
          reason: `${product.name} is currently unavailable.`,
        };
      }
      return {
        allowed: false,
        inventoryState: 'tracking_disabled',
        reason: `${product.name} cannot be checked out while inventory tracking is disabled pending store availability policy.`,
      };
    }
    return {
      allowed: true,
      inventoryState: 'available',
      reason: null,
    };
  }

  // ===========================================================================
  // Admin Inventory Dashboard, Detail, Ledger & Operational Summary
  // ===========================================================================

  async listAdminInventory(
    adminBearerToken: string,
    filters: {
      q?: string;
      categoryId?: string;
      status?: string;
      tracking?: string;
      sort?: string;
      page?: number;
      pageSize?: number;
    },
  ): Promise<{
    items: AdminInventoryRow[];
    summary: InventoryOperationalSummary;
    categories: Array<{ id: string; name: string }>;
    pagination: ReturnType<typeof paginateItems<AdminInventoryRow>>['pagination'];
  }> {
    const [products, categories, inventoryRecords] = await Promise.all([
      this.catalogueRepo.listAllProducts(adminBearerToken, 200),
      this.catalogueRepo.listAllCategories(adminBearerToken, 200),
      this.inventoryRepo.listInventory(adminBearerToken, 200),
    ]);

    const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
    const inventoryByProductId = new Map(inventoryRecords.map((r) => [r.productId, r]));

    const summary = summarizeInventoryMetrics(
      products.map((p) => p.id),
      inventoryByProductId,
    );

    const rows: AdminInventoryRow[] = products.map((product) => {
      const rec = inventoryByProductId.get(product.id) ?? null;
      const view = rec ? toInventoryRecordView(rec) : null;
      return {
        productId: product.id,
        productName: product.name,
        slug: product.slug,
        sku: product.sku,
        productStatus: product.status,
        categoryId: product.categoryId,
        categoryName: categoryNameById.get(product.categoryId) ?? 'Uncategorized',
        imageUrl: product.imageUrls[0] ?? '',
        sellingPrice: product.sellingPrice,
        status: view ? view.status : 'unconfigured',
        trackingEnabled: view ? view.trackingEnabled : null,
        onHand: view ? view.onHand : null,
        reserved: view ? view.reserved : null,
        available: view ? view.available : null,
        lowStockThreshold: view ? view.lowStockThreshold : null,
        version: view ? view.version : null,
        updatedAt: view ? view.updatedAt : null,
        updatedBy: view ? view.updatedBy : null,
      };
    });

    const q = filters.q?.trim().toLowerCase() ?? '';
    const statusFilter =
      filters.status && INVENTORY_STATUSES.includes(filters.status as InventoryStatus)
        ? (filters.status as InventoryStatus)
        : null;

    const filtered = rows.filter((row) => {
      if (q) {
        const hay = `${row.productName} ${row.sku} ${row.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.categoryId && filters.categoryId !== 'all') {
        if (row.categoryId !== filters.categoryId) return false;
      }
      if (statusFilter && row.status !== statusFilter) {
        return false;
      }
      if (filters.tracking === 'enabled' && row.trackingEnabled !== true) return false;
      if (filters.tracking === 'disabled' && row.trackingEnabled !== false) return false;
      if (filters.tracking === 'unconfigured' && row.trackingEnabled !== null) return false;
      return true;
    });

    const sortKey = filters.sort ?? 'updated_desc';
    filtered.sort((a, b) => {
      switch (sortKey) {
        case 'name_asc':
          return a.productName.localeCompare(b.productName);
        case 'name_desc':
          return b.productName.localeCompare(a.productName);
        case 'available_asc': {
          const avA = a.available ?? Number.POSITIVE_INFINITY;
          const avB = b.available ?? Number.POSITIVE_INFINITY;
          return avA - avB || a.productName.localeCompare(b.productName);
        }
        case 'available_desc': {
          const avA = a.available ?? -1;
          const avB = b.available ?? -1;
          return avB - avA || a.productName.localeCompare(b.productName);
        }
        case 'updated_desc':
        default: {
          const tA = a.updatedAt ? Date.parse(a.updatedAt) : 0;
          const tB = b.updatedAt ? Date.parse(b.updatedAt) : 0;
          return tB - tA || a.productName.localeCompare(b.productName);
        }
      }
    });

    const paginated = paginateItems(filtered, filters.page ?? 1, filters.pageSize ?? 20, 50);

    return {
      items: paginated.items,
      summary,
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
      pagination: paginated.pagination,
    };
  }

  async getAdminInventoryDetail(
    productId: string,
    adminBearerToken: string,
  ): Promise<{
    product: ProductRecord;
    categoryName: string;
    inventory: InventoryRecordView | null;
    status: InventoryStatus;
    movements: InventoryMovementRecord[];
  }> {
    const [product, categories, inventoryMeta, allMovements] = await Promise.all([
      this.catalogueRepo.getProductById(productId, adminBearerToken),
      this.catalogueRepo.listAllCategories(adminBearerToken, 200),
      this.inventoryRepo.getInventory(productId, adminBearerToken),
      this.inventoryRepo.listMovements(adminBearerToken, 200),
    ]);

    if (!product) {
      throw new InventoryServiceError(
        404,
        'inventory/product-not-found',
        'Product not found in catalogue.',
      );
    }

    const categoryName =
      categories.find((c) => c.id === product.categoryId)?.name ?? 'Uncategorized';
    const inventoryView = inventoryMeta ? toInventoryRecordView(inventoryMeta.record) : null;
    const productMovements = allMovements.filter((m) => m.productId === productId);

    return {
      product,
      categoryName,
      inventory: inventoryView,
      status: inventoryView ? inventoryView.status : 'unconfigured',
      movements: productMovements,
    };
  }

  async listInventoryMovements(
    adminBearerToken: string,
    filters: {
      q?: string;
      productId?: string;
      movementType?: string;
      fromDate?: string;
      toDate?: string;
      page?: number;
      pageSize?: number;
    },
  ) {
    const allMovements = await this.inventoryRepo.listMovements(adminBearerToken, 200);
    const q = filters.q?.trim().toLowerCase() ?? '';
    const typeFilter =
      filters.movementType &&
      INVENTORY_MOVEMENT_TYPES.includes(filters.movementType as InventoryMovementType)
        ? (filters.movementType as InventoryMovementType)
        : null;
    const fromMs = filters.fromDate ? Date.parse(filters.fromDate) : NaN;
    const toMs = filters.toDate ? Date.parse(filters.toDate) : NaN;

    const filtered = allMovements.filter((m) => {
      if (filters.productId && m.productId !== filters.productId) return false;
      if (typeFilter && m.movementType !== typeFilter) return false;
      if (q) {
        const hay = `${m.productNameSnapshot} ${m.skuSnapshot} ${m.reason} ${m.referenceId ?? ''} ${m.movementId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const createdMs = Date.parse(m.createdAt);
      if (Number.isFinite(fromMs) && createdMs < fromMs) return false;
      if (Number.isFinite(toMs) && createdMs > toMs + 86_400_000) return false;
      return true;
    });

    const paginated = paginateItems(filtered, filters.page ?? 1, filters.pageSize ?? 25, 50);
    return {
      movements: paginated.items,
      pagination: paginated.pagination,
    };
  }

  async getLowStockSummary(adminBearerToken: string) {
    const [listResult, movements] = await Promise.all([
      this.listAdminInventory(adminBearerToken, { page: 1, pageSize: 200 }),
      this.inventoryRepo.listMovements(adminBearerToken, 200),
    ]);

    const lowStockItems = listResult.items.filter((row) => row.status === 'low_stock');
    const outOfStockItems = listResult.items.filter((row) => row.status === 'out_of_stock');

    const recentAdjustmentTypes = new Set<InventoryMovementType>([
      'STOCK_ADJUSTMENT',
      'DAMAGE_REMOVAL',
      'CORRECTION',
      'STOCK_RECEIVED',
      'INITIAL_STOCK',
    ]);
    const recentlyAdjustedProductIds = new Set<string>();
    const recentlyAdjusted: Array<{
      productId: string;
      sku: string;
      productName: string;
      movementType: InventoryMovementType;
      quantityDelta: number;
      createdAt: string;
    }> = [];

    for (const m of movements) {
      if (!recentAdjustmentTypes.has(m.movementType)) continue;
      if (recentlyAdjustedProductIds.has(m.productId)) continue;
      recentlyAdjustedProductIds.add(m.productId);
      recentlyAdjusted.push({
        productId: m.productId,
        sku: m.skuSnapshot,
        productName: m.productNameSnapshot,
        movementType: m.movementType,
        quantityDelta: m.quantityDelta,
        createdAt: m.createdAt,
      });
      if (recentlyAdjusted.length >= 10) break;
    }

    return {
      summary: listResult.summary,
      lowStockItems,
      outOfStockItems,
      recentMovements: movements.slice(0, 15),
      recentlyAdjusted,
      notifications: this.notificationService.getStatus(),
    };
  }

  // ===========================================================================
  // Strict Admin Stock Mutations (Atomic, Idempotent, Optimistically Concurrent)
  // ===========================================================================

  private async checkIdempotentReplay(params: {
    productId: string;
    idempotencyKey: string;
    expectedAction: string;
    adminBearerToken: string;
  }): Promise<{
    inventory: InventoryRecordView;
    movement: InventoryMovementRecord;
    idempotentReplay: true;
  } | null> {
    const docId = buildInventoryIdempotencyDocId(params.productId, params.idempotencyKey);
    const existingIdem = await this.inventoryRepo.getIdempotencyRecord(
      docId,
      params.adminBearerToken,
    );
    if (!existingIdem) return null;

    if (existingIdem.action !== params.expectedAction) {
      throw new InventoryServiceError(
        409,
        'inventory/idempotency-action-mismatch',
        'This idempotency key was already used for a different inventory operation. Generate a fresh idempotency key.',
      );
    }

    const [invMeta, mov] = await Promise.all([
      this.inventoryRepo.getInventory(params.productId, params.adminBearerToken),
      this.inventoryRepo.getMovementById(existingIdem.movementId, params.adminBearerToken),
    ]);

    if (!invMeta || !mov) {
      throw new InventoryServiceError(
        409,
        'inventory/idempotency-conflict',
        'This idempotency key was already processed.',
      );
    }

    return {
      inventory: toInventoryRecordView(invMeta.record),
      movement: mov,
      idempotentReplay: true,
    };
  }

  private async maybeEmitLowStockHook(
    product: ProductRecord,
    inventory: InventoryRecordView,
  ): Promise<void> {
    if (inventory.status === 'low_stock' || inventory.status === 'out_of_stock') {
      await this.notificationService.notify({
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        status: inventory.status,
        available: inventory.available,
        lowStockThreshold: inventory.lowStockThreshold,
        occurredAt: inventory.updatedAt,
      });
    }
  }

  async initializeInventory(params: {
    productId: string;
    rawBody: unknown;
    actorUid: string;
    adminBearerToken: string;
  }): Promise<{
    inventory: InventoryRecordView;
    movement: InventoryMovementRecord;
    idempotentReplay: boolean;
  }> {
    const parsed = initializeInventoryInputSchema.safeParse(params.rawBody);
    if (!parsed.success) {
      throw new InventoryServiceError(
        400,
        'inventory/invalid-payload',
        parsed.error.issues[0]?.message ?? 'Invalid initial stock payload.',
      );
    }

    const replay = await this.checkIdempotentReplay({
      productId: params.productId,
      idempotencyKey: parsed.data.idempotencyKey,
      expectedAction: 'inventory.initialize',
      adminBearerToken: params.adminBearerToken,
    });
    if (replay) return replay;

    const [product, existing] = await Promise.all([
      this.catalogueRepo.getProductById(params.productId, params.adminBearerToken),
      this.inventoryRepo.getInventory(params.productId, params.adminBearerToken),
    ]);

    if (!product) {
      throw new InventoryServiceError(
        404,
        'inventory/product-not-found',
        'Cannot initialize inventory: product does not exist in catalogue.',
      );
    }
    if (existing) {
      throw new InventoryServiceError(
        409,
        'inventory/already-initialized',
        'Inventory is already configured for this product. Use stock receipt or controlled adjustment instead.',
      );
    }

    const now = new Date().toISOString();
    const nextRecord: InventoryRecord = {
      productId: product.id,
      skuSnapshot: product.sku,
      trackingEnabled: parsed.data.trackingEnabled,
      onHand: parsed.data.initialQuantity,
      reserved: 0,
      lowStockThreshold: parsed.data.lowStockThreshold,
      updatedAt: now,
      updatedBy: params.actorUid,
      version: 1,
    };

    const movement: InventoryMovementRecord = {
      movementId: generateMovementId(),
      productId: product.id,
      skuSnapshot: product.sku,
      productNameSnapshot: product.name,
      movementType: 'INITIAL_STOCK',
      quantityDelta: parsed.data.initialQuantity,
      onHandBefore: 0,
      onHandAfter: parsed.data.initialQuantity,
      reservedBefore: 0,
      reservedAfter: 0,
      reason: parsed.data.reason,
      referenceType: 'manual',
      referenceId: null,
      idempotencyKey: parsed.data.idempotencyKey,
      actorUid: params.actorUid,
      createdAt: now,
    };

    const publicAvailability = {
      productId: product.id,
      availabilityState: derivePublicAvailabilityState(nextRecord),
      trackingEnabled: nextRecord.trackingEnabled,
      updatedAt: now,
    };

    try {
      const committed = await this.inventoryRepo.commitAtomicMutation({
        isCreate: true,
        expectedVersion: 0,
        inventory: nextRecord,
        movement,
        publicAvailability,
        idempotencyDocId: buildInventoryIdempotencyDocId(
          product.id,
          parsed.data.idempotencyKey,
        ),
        idempotencyAction: 'inventory.initialize',
        actorUid: params.actorUid,
        adminBearerToken: params.adminBearerToken,
      });

      const view = toInventoryRecordView(committed.inventory);
      await this.maybeEmitLowStockHook(product, view);
      return {
        inventory: view,
        movement: committed.movement,
        idempotentReplay: false,
      };
    } catch (err) {
      if (err instanceof InventoryConflictError) {
        throw new InventoryServiceError(409, err.code, err.message);
      }
      throw err;
    }
  }

  async receiveStock(params: {
    productId: string;
    rawBody: unknown;
    actorUid: string;
    adminBearerToken: string;
  }): Promise<{
    inventory: InventoryRecordView;
    movement: InventoryMovementRecord;
    idempotentReplay: boolean;
  }> {
    const parsed = receiveStockInputSchema.safeParse(params.rawBody);
    if (!parsed.success) {
      throw new InventoryServiceError(
        400,
        'inventory/invalid-payload',
        parsed.error.issues[0]?.message ?? 'Invalid stock receipt payload.',
      );
    }

    const replay = await this.checkIdempotentReplay({
      productId: params.productId,
      idempotencyKey: parsed.data.idempotencyKey,
      expectedAction: 'inventory.receive',
      adminBearerToken: params.adminBearerToken,
    });
    if (replay) return replay;

    const [product, existing] = await Promise.all([
      this.catalogueRepo.getProductById(params.productId, params.adminBearerToken),
      this.inventoryRepo.getInventory(params.productId, params.adminBearerToken),
    ]);

    if (!product) {
      throw new InventoryServiceError(404, 'inventory/product-not-found', 'Product not found.');
    }
    if (!existing) {
      throw new InventoryServiceError(
        400,
        'inventory/not-initialized',
        'Inventory is unconfigured for this product. Initialize stock explicitly first.',
      );
    }

    const nextOnHand = existing.record.onHand + parsed.data.quantity;
    if (nextOnHand > MAX_INVENTORY_UNITS) {
      throw new InventoryServiceError(
        400,
        'inventory/max-exceeded',
        `Resulting on-hand stock cannot exceed ${MAX_INVENTORY_UNITS.toLocaleString('en-IN')} units.`,
      );
    }

    const now = new Date().toISOString();
    const nextRecord: InventoryRecord = {
      ...existing.record,
      skuSnapshot: product.sku,
      onHand: nextOnHand,
      updatedAt: now,
      updatedBy: params.actorUid,
      version: existing.record.version + 1,
    };

    const movement: InventoryMovementRecord = {
      movementId: generateMovementId(),
      productId: product.id,
      skuSnapshot: product.sku,
      productNameSnapshot: product.name,
      movementType: 'STOCK_RECEIVED',
      quantityDelta: parsed.data.quantity,
      onHandBefore: existing.record.onHand,
      onHandAfter: nextOnHand,
      reservedBefore: existing.record.reserved,
      reservedAfter: existing.record.reserved,
      reason: parsed.data.reason,
      referenceType: 'manual',
      referenceId: parsed.data.referenceId?.trim() || null,
      idempotencyKey: parsed.data.idempotencyKey,
      actorUid: params.actorUid,
      createdAt: now,
    };

    const publicAvailability = {
      productId: product.id,
      availabilityState: derivePublicAvailabilityState(nextRecord),
      trackingEnabled: nextRecord.trackingEnabled,
      updatedAt: now,
    };

    try {
      const committed = await this.inventoryRepo.commitAtomicMutation({
        isCreate: false,
        expectedVersion: existing.record.version,
        expectedUpdateTime: existing.updateTime,
        inventory: nextRecord,
        movement,
        publicAvailability,
        idempotencyDocId: buildInventoryIdempotencyDocId(
          product.id,
          parsed.data.idempotencyKey,
        ),
        idempotencyAction: 'inventory.receive',
        actorUid: params.actorUid,
        adminBearerToken: params.adminBearerToken,
      });

      const view = toInventoryRecordView(committed.inventory);
      await this.maybeEmitLowStockHook(product, view);
      return {
        inventory: view,
        movement: committed.movement,
        idempotentReplay: false,
      };
    } catch (err) {
      if (err instanceof InventoryConflictError) {
        throw new InventoryServiceError(409, err.code, err.message);
      }
      throw err;
    }
  }

  async adjustStock(params: {
    productId: string;
    rawBody: unknown;
    actorUid: string;
    adminBearerToken: string;
  }): Promise<{
    inventory: InventoryRecordView;
    movement: InventoryMovementRecord;
    idempotentReplay: boolean;
  }> {
    const parsed = adjustStockInputSchema.safeParse(params.rawBody);
    if (!parsed.success) {
      throw new InventoryServiceError(
        400,
        'inventory/invalid-payload',
        parsed.error.issues[0]?.message ?? 'Invalid stock adjustment payload.',
      );
    }

    const replay = await this.checkIdempotentReplay({
      productId: params.productId,
      idempotencyKey: parsed.data.idempotencyKey,
      expectedAction: `inventory.${parsed.data.movementType.toLowerCase()}`,
      adminBearerToken: params.adminBearerToken,
    });
    if (replay) return replay;

    const [product, existing] = await Promise.all([
      this.catalogueRepo.getProductById(params.productId, params.adminBearerToken),
      this.inventoryRepo.getInventory(params.productId, params.adminBearerToken),
    ]);

    if (!product) {
      throw new InventoryServiceError(404, 'inventory/product-not-found', 'Product not found.');
    }
    if (!existing) {
      throw new InventoryServiceError(
        400,
        'inventory/not-initialized',
        'Inventory is unconfigured for this product. Initialize stock explicitly first.',
      );
    }

    const nextOnHand = existing.record.onHand + parsed.data.quantityDelta;
    if (nextOnHand < 0) {
      throw new InventoryServiceError(
        400,
        'inventory/negative-stock',
        `Adjustment rejected: on-hand stock cannot become negative (current on-hand: ${existing.record.onHand}, requested delta: ${parsed.data.quantityDelta}).`,
      );
    }
    if (nextOnHand < existing.record.reserved) {
      throw new InventoryServiceError(
        400,
        'inventory/below-reserved',
        `Adjustment rejected: on-hand stock (${nextOnHand}) cannot drop below active reserved stock (${existing.record.reserved}).`,
      );
    }
    if (nextOnHand > MAX_INVENTORY_UNITS) {
      throw new InventoryServiceError(
        400,
        'inventory/max-exceeded',
        `Resulting on-hand stock cannot exceed ${MAX_INVENTORY_UNITS.toLocaleString('en-IN')} units.`,
      );
    }

    const now = new Date().toISOString();
    const nextRecord: InventoryRecord = {
      ...existing.record,
      skuSnapshot: product.sku,
      onHand: nextOnHand,
      updatedAt: now,
      updatedBy: params.actorUid,
      version: existing.record.version + 1,
    };

    const referenceType =
      parsed.data.movementType === 'DAMAGE_REMOVAL'
        ? 'damage_report'
        : parsed.data.referenceType;

    const movement: InventoryMovementRecord = {
      movementId: generateMovementId(),
      productId: product.id,
      skuSnapshot: product.sku,
      productNameSnapshot: product.name,
      movementType: parsed.data.movementType,
      quantityDelta: parsed.data.quantityDelta,
      onHandBefore: existing.record.onHand,
      onHandAfter: nextOnHand,
      reservedBefore: existing.record.reserved,
      reservedAfter: existing.record.reserved,
      reason: parsed.data.reason,
      referenceType,
      referenceId: parsed.data.referenceId?.trim() || null,
      idempotencyKey: parsed.data.idempotencyKey,
      actorUid: params.actorUid,
      createdAt: now,
    };

    const publicAvailability = {
      productId: product.id,
      availabilityState: derivePublicAvailabilityState(nextRecord),
      trackingEnabled: nextRecord.trackingEnabled,
      updatedAt: now,
    };

    try {
      const committed = await this.inventoryRepo.commitAtomicMutation({
        isCreate: false,
        expectedVersion: existing.record.version,
        expectedUpdateTime: existing.updateTime,
        inventory: nextRecord,
        movement,
        publicAvailability,
        idempotencyDocId: buildInventoryIdempotencyDocId(
          product.id,
          parsed.data.idempotencyKey,
        ),
        idempotencyAction: `inventory.${parsed.data.movementType.toLowerCase()}`,
        actorUid: params.actorUid,
        adminBearerToken: params.adminBearerToken,
      });

      const view = toInventoryRecordView(committed.inventory);
      await this.maybeEmitLowStockHook(product, view);
      return {
        inventory: view,
        movement: committed.movement,
        idempotentReplay: false,
      };
    } catch (err) {
      if (err instanceof InventoryConflictError) {
        throw new InventoryServiceError(409, err.code, err.message);
      }
      throw err;
    }
  }

  async updateTrackingConfig(params: {
    productId: string;
    rawBody: unknown;
    actorUid: string;
    adminBearerToken: string;
  }): Promise<{
    inventory: InventoryRecordView;
    movement: InventoryMovementRecord;
    idempotentReplay: boolean;
  }> {
    const parsed = updateInventoryTrackingInputSchema.safeParse(params.rawBody);
    if (!parsed.success) {
      throw new InventoryServiceError(
        400,
        'inventory/invalid-payload',
        parsed.error.issues[0]?.message ?? 'Invalid tracking configuration payload.',
      );
    }

    const replay = await this.checkIdempotentReplay({
      productId: params.productId,
      idempotencyKey: parsed.data.idempotencyKey,
      expectedAction: 'inventory.tracking.update',
      adminBearerToken: params.adminBearerToken,
    });
    if (replay) return replay;

    const [product, existing] = await Promise.all([
      this.catalogueRepo.getProductById(params.productId, params.adminBearerToken),
      this.inventoryRepo.getInventory(params.productId, params.adminBearerToken),
    ]);

    if (!product) {
      throw new InventoryServiceError(404, 'inventory/product-not-found', 'Product not found.');
    }
    if (!existing) {
      throw new InventoryServiceError(
        400,
        'inventory/not-initialized',
        'Inventory is unconfigured for this product. Initialize stock before changing tracking settings.',
      );
    }

    const nextTrackingEnabled =
      parsed.data.trackingEnabled !== undefined
        ? parsed.data.trackingEnabled
        : existing.record.trackingEnabled;

    if (!nextTrackingEnabled && existing.record.reserved > 0) {
      throw new InventoryServiceError(
        400,
        'inventory/active-reservations-block-disable',
        `Cannot disable stock tracking while ${existing.record.reserved} reserved unit(s) exist for pending orders. Release or fulfil reservations first.`,
      );
    }

    const nextThreshold =
      parsed.data.lowStockThreshold !== undefined
        ? parsed.data.lowStockThreshold
        : existing.record.lowStockThreshold;

    const now = new Date().toISOString();
    const nextRecord: InventoryRecord = {
      ...existing.record,
      skuSnapshot: product.sku,
      trackingEnabled: nextTrackingEnabled,
      lowStockThreshold: nextThreshold,
      updatedAt: now,
      updatedBy: params.actorUid,
      version: existing.record.version + 1,
    };

    const movement: InventoryMovementRecord = {
      movementId: generateMovementId(),
      productId: product.id,
      skuSnapshot: product.sku,
      productNameSnapshot: product.name,
      movementType: 'CORRECTION',
      quantityDelta: 0,
      onHandBefore: existing.record.onHand,
      onHandAfter: existing.record.onHand,
      reservedBefore: existing.record.reserved,
      reservedAfter: existing.record.reserved,
      reason: parsed.data.reason,
      referenceType: 'system_config',
      referenceId: null,
      idempotencyKey: parsed.data.idempotencyKey,
      actorUid: params.actorUid,
      createdAt: now,
    };

    const publicAvailability = {
      productId: product.id,
      availabilityState: derivePublicAvailabilityState(nextRecord),
      trackingEnabled: nextRecord.trackingEnabled,
      updatedAt: now,
    };

    try {
      const committed = await this.inventoryRepo.commitAtomicMutation({
        isCreate: false,
        expectedVersion: existing.record.version,
        expectedUpdateTime: existing.updateTime,
        inventory: nextRecord,
        movement,
        publicAvailability,
        idempotencyDocId: buildInventoryIdempotencyDocId(
          product.id,
          parsed.data.idempotencyKey,
        ),
        idempotencyAction: 'inventory.tracking.update',
        actorUid: params.actorUid,
        adminBearerToken: params.adminBearerToken,
      });

      const view = toInventoryRecordView(committed.inventory);
      await this.maybeEmitLowStockHook(product, view);
      return {
        inventory: view,
        movement: committed.movement,
        idempotentReplay: false,
      };
    } catch (err) {
      if (err instanceof InventoryConflictError) {
        throw new InventoryServiceError(409, err.code, err.message);
      }
      throw err;
    }
  }

  // ===========================================================================
  // Order Inventory Accounting (Single Reservation -> Fulfilment / Release Model)
  // ===========================================================================

  async reserveForOrder(params: {
    order: OrderRecord;
    actorUid: string;
    adminBearerToken: string;
    idempotencyKey: string;
    reason: string;
    orderWrite?: AtomicOrderFulfilmentWrite;
  }): Promise<{
    reservedItemCount: number;
    movements: InventoryMovementRecord[];
    order?: OrderRecord;
  }> {
    if (!isOrderPaymentEligibleForFulfilment(params.order.paymentStatus)) {
      throw new InventoryServiceError(
        400,
        'inventory/unpaid-order-cannot-reserve',
        'Stock reservation is blocked for orders without verified paid or authorized payment status.',
      );
    }

    const currentResStatus = params.order.inventoryReservationStatus ?? 'none';
    if (currentResStatus !== 'none') {
      throw new InventoryServiceError(
        409,
        'inventory/already-reserved',
        `Order ${params.order.orderNumber} already has inventory reservation status "${currentResStatus}". Duplicate reservation is not allowed.`,
      );
    }

    const aggregated = aggregateOrderItemQuantities(params.order);
    const now = new Date().toISOString();
    const batchItems: AtomicBatchOrderInventoryItem[] = [];

    for (const line of aggregated) {
      const existing = await this.inventoryRepo.getInventory(
        line.productId,
        params.adminBearerToken,
      );
      if (!existing) {
        throw new InventoryServiceError(
          400,
          'inventory/unconfigured-product',
          `Cannot reserve stock: inventory is unconfigured for product ${line.name} (${line.sku}).`,
        );
      }
      if (!existing.record.trackingEnabled) {
        throw new InventoryServiceError(
          400,
          'inventory/tracking-disabled-cannot-reserve',
          `Cannot reserve stock for ${line.name} (${line.sku}) while inventory tracking is disabled pending store policy.`,
        );
      }

      const available = computeAvailableQuantity(existing.record);
      if (available < line.qty) {
        throw new InventoryServiceError(
          409,
          'inventory/insufficient-stock',
          `Insufficient available stock to reserve ${line.qty} unit(s) of ${line.name} (${line.sku}). Available: ${available}.`,
        );
      }

      const nextReserved = existing.record.reserved + line.qty;
      const nextRecord: InventoryRecord = {
        ...existing.record,
        reserved: nextReserved,
        updatedAt: now,
        updatedBy: params.actorUid,
        version: existing.record.version + 1,
      };
      const itemIdemKey = `${params.idempotencyKey}:${line.productId}`;

      batchItems.push({
        expectedVersion: existing.record.version,
        expectedUpdateTime: existing.updateTime,
        inventory: nextRecord,
        movement: {
          movementId: generateMovementId(),
          productId: line.productId,
          skuSnapshot: line.sku,
          productNameSnapshot: line.name,
          movementType: 'ORDER_RESERVATION',
          quantityDelta: -line.qty,
          onHandBefore: existing.record.onHand,
          onHandAfter: existing.record.onHand,
          reservedBefore: existing.record.reserved,
          reservedAfter: nextReserved,
          reason: params.reason,
          referenceType: 'order',
          referenceId: params.order.id,
          idempotencyKey: itemIdemKey,
          actorUid: params.actorUid,
          createdAt: now,
        },
        publicAvailability: {
          productId: line.productId,
          availabilityState: derivePublicAvailabilityState(nextRecord),
          trackingEnabled: nextRecord.trackingEnabled,
          updatedAt: now,
        },
        idempotencyDocId: buildInventoryIdempotencyDocId(line.productId, itemIdemKey),
        idempotencyAction: 'inventory.order.reserve',
      });
    }

    try {
      const committed = await this.inventoryRepo.commitAtomicBatchOrderMutation({
        orderId: params.order.id,
        action: 'inventory.order.reserve',
        actorUid: params.actorUid,
        adminBearerToken: params.adminBearerToken,
        items: batchItems,
        orderWrite: params.orderWrite,
      });

      return {
        reservedItemCount: committed.movements.length,
        movements: committed.movements,
        order: committed.order,
      };
    } catch (err) {
      if (err instanceof InventoryConflictError) {
        throw new InventoryServiceError(409, err.code, err.message);
      }
      throw err;
    }
  }

  async releaseForOrder(params: {
    order: OrderRecord;
    actorUid: string;
    adminBearerToken: string;
    idempotencyKey: string;
    reason: string;
    orderWrite?: AtomicOrderFulfilmentWrite;
  }): Promise<{
    releasedItemCount: number;
    movements: InventoryMovementRecord[];
    order?: OrderRecord;
  }> {
    if (params.order.inventoryReservationStatus !== 'reserved') {
      throw new InventoryServiceError(
        409,
        'inventory/not-reserved',
        `Order ${params.order.orderNumber} cannot release stock because its reservation status is "${params.order.inventoryReservationStatus}".`,
      );
    }

    const aggregated = aggregateOrderItemQuantities(params.order);
    const now = new Date().toISOString();
    const batchItems: AtomicBatchOrderInventoryItem[] = [];

    for (const line of aggregated) {
      const existing = await this.inventoryRepo.getInventory(
        line.productId,
        params.adminBearerToken,
      );
      if (!existing || !existing.record.trackingEnabled) {
        continue;
      }

      if (existing.record.reserved < line.qty) {
        throw new InventoryServiceError(
          409,
          'inventory/reserved-underflow',
          `Cannot release ${line.qty} reserved unit(s) of ${line.name} (${line.sku}); current reserved count is ${existing.record.reserved}.`,
        );
      }

      const nextReserved = existing.record.reserved - line.qty;
      const nextRecord: InventoryRecord = {
        ...existing.record,
        reserved: nextReserved,
        updatedAt: now,
        updatedBy: params.actorUid,
        version: existing.record.version + 1,
      };
      const itemIdemKey = `${params.idempotencyKey}:${line.productId}`;

      batchItems.push({
        expectedVersion: existing.record.version,
        expectedUpdateTime: existing.updateTime,
        inventory: nextRecord,
        movement: {
          movementId: generateMovementId(),
          productId: line.productId,
          skuSnapshot: line.sku,
          productNameSnapshot: line.name,
          movementType: 'ORDER_RELEASE',
          quantityDelta: line.qty,
          onHandBefore: existing.record.onHand,
          onHandAfter: existing.record.onHand,
          reservedBefore: existing.record.reserved,
          reservedAfter: nextReserved,
          reason: params.reason,
          referenceType: 'order',
          referenceId: params.order.id,
          idempotencyKey: itemIdemKey,
          actorUid: params.actorUid,
          createdAt: now,
        },
        publicAvailability: {
          productId: line.productId,
          availabilityState: derivePublicAvailabilityState(nextRecord),
          trackingEnabled: nextRecord.trackingEnabled,
          updatedAt: now,
        },
        idempotencyDocId: buildInventoryIdempotencyDocId(line.productId, itemIdemKey),
        idempotencyAction: 'inventory.order.release',
      });
    }

    try {
      const committed = await this.inventoryRepo.commitAtomicBatchOrderMutation({
        orderId: params.order.id,
        action: 'inventory.order.release',
        actorUid: params.actorUid,
        adminBearerToken: params.adminBearerToken,
        items: batchItems,
        orderWrite: params.orderWrite,
      });

      return {
        releasedItemCount: committed.movements.length,
        movements: committed.movements,
        order: committed.order,
      };
    } catch (err) {
      if (err instanceof InventoryConflictError) {
        throw new InventoryServiceError(409, err.code, err.message);
      }
      throw err;
    }
  }

  /**
   * Single fulfilment accounting step on shipment:
   * Deducts BOTH `onHand` and `reserved` by `qty` atomically alongside the order status update
   * so `available` is unchanged and stock is NEVER double-deducted or partially committed.
   */
  async fulfilForOrder(params: {
    order: OrderRecord;
    actorUid: string;
    adminBearerToken: string;
    idempotencyKey: string;
    reason: string;
    orderWrite?: AtomicOrderFulfilmentWrite;
  }): Promise<{
    fulfilledItemCount: number;
    movements: InventoryMovementRecord[];
    order?: OrderRecord;
  }> {
    if (params.order.inventoryReservationStatus !== 'reserved') {
      throw new InventoryServiceError(
        409,
        'inventory/reservation-required-for-fulfilment',
        `Order ${params.order.orderNumber} must have active reserved stock before fulfilment deduction (current status: "${params.order.inventoryReservationStatus}").`,
      );
    }

    const aggregated = aggregateOrderItemQuantities(params.order);
    const now = new Date().toISOString();
    const batchItems: AtomicBatchOrderInventoryItem[] = [];

    for (const line of aggregated) {
      const existing = await this.inventoryRepo.getInventory(
        line.productId,
        params.adminBearerToken,
      );
      if (!existing || !existing.record.trackingEnabled) {
        continue;
      }

      if (existing.record.reserved < line.qty || existing.record.onHand < line.qty) {
        throw new InventoryServiceError(
          409,
          'inventory/fulfilment-underflow',
          `Cannot fulfil ${line.qty} unit(s) of ${line.name} (${line.sku}); onHand=${existing.record.onHand}, reserved=${existing.record.reserved}.`,
        );
      }

      const nextOnHand = existing.record.onHand - line.qty;
      const nextReserved = existing.record.reserved - line.qty;
      const nextRecord: InventoryRecord = {
        ...existing.record,
        onHand: nextOnHand,
        reserved: nextReserved,
        updatedAt: now,
        updatedBy: params.actorUid,
        version: existing.record.version + 1,
      };
      const itemIdemKey = `${params.idempotencyKey}:${line.productId}`;

      batchItems.push({
        expectedVersion: existing.record.version,
        expectedUpdateTime: existing.updateTime,
        inventory: nextRecord,
        movement: {
          movementId: generateMovementId(),
          productId: line.productId,
          skuSnapshot: line.sku,
          productNameSnapshot: line.name,
          movementType: 'ORDER_FULFILMENT',
          quantityDelta: -line.qty,
          onHandBefore: existing.record.onHand,
          onHandAfter: nextOnHand,
          reservedBefore: existing.record.reserved,
          reservedAfter: nextReserved,
          reason: params.reason,
          referenceType: 'order',
          referenceId: params.order.id,
          idempotencyKey: itemIdemKey,
          actorUid: params.actorUid,
          createdAt: now,
        },
        publicAvailability: {
          productId: line.productId,
          availabilityState: derivePublicAvailabilityState(nextRecord),
          trackingEnabled: nextRecord.trackingEnabled,
          updatedAt: now,
        },
        idempotencyDocId: buildInventoryIdempotencyDocId(line.productId, itemIdemKey),
        idempotencyAction: 'inventory.order.fulfil',
      });
    }

    try {
      const committed = await this.inventoryRepo.commitAtomicBatchOrderMutation({
        orderId: params.order.id,
        action: 'inventory.order.fulfil',
        actorUid: params.actorUid,
        adminBearerToken: params.adminBearerToken,
        items: batchItems,
        orderWrite: params.orderWrite,
      });

      return {
        fulfilledItemCount: committed.movements.length,
        movements: committed.movements,
        order: committed.order,
      };
    } catch (err) {
      if (err instanceof InventoryConflictError) {
        throw new InventoryServiceError(409, err.code, err.message);
      }
      throw err;
    }
  }
}
