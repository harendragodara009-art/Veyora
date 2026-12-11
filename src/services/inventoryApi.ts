import { auth } from '../lib/firebase';
import type { ProductRecord } from '../schemas/catalogue.schema';
import type { OrderRecord, OrderStatus, OrderReservationStatus } from '../schemas/commerce.schema';
import {
  formatCustomerAvailabilityView,
  type AdjustStockInput,
  type CustomerAvailabilityView,
  type InitializeInventoryInput,
  type InventoryMovementRecord,
  type InventoryOperationalSummary,
  type InventoryRecordView,
  type InventoryStatus,
  type PublicAvailabilityRecord,
  type ReceiveStockInput,
  type UpdateInventoryTrackingInput,
} from '../schemas/inventory.schema';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

async function getBearerToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in and try again.');
  }
  return user.getIdToken();
}

async function parseApiResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed with status ${res.status}.`);
  }
  return data;
}

export interface AdminInventoryRowDto {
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

export interface AdminInventoryListResponse {
  items: AdminInventoryRowDto[];
  summary: InventoryOperationalSummary;
  categories: Array<{ id: string; name: string }>;
  pagination: PaginationMeta;
}

export interface AdminInventoryDetailResponse {
  product: ProductRecord;
  categoryName: string;
  inventory: InventoryRecordView | null;
  status: InventoryStatus;
  movements: InventoryMovementRecord[];
}

export interface AdminInventorySummaryResponse {
  summary: InventoryOperationalSummary;
  lowStockItems: AdminInventoryRowDto[];
  outOfStockItems: AdminInventoryRowDto[];
  recentMovements: InventoryMovementRecord[];
  recentlyAdjusted: Array<{
    productId: string;
    sku: string;
    productName: string;
    movementType: InventoryMovementRecord['movementType'];
    quantityDelta: number;
    createdAt: string;
  }>;
  notifications: {
    enabled: boolean;
    channels: string[];
    statusMessage: string;
  };
}

export interface AdminInventoryMovementsResponse {
  movements: InventoryMovementRecord[];
  pagination: PaginationMeta;
}

export interface AdminInventoryMutationResponse {
  inventory: InventoryRecordView;
  movement: InventoryMovementRecord;
  idempotentReplay: boolean;
}

export interface FulfilmentOperationalSummaryDto {
  totalOrders: number;
  byStatus: Record<OrderStatus, number>;
  byReservationStatus: Record<OrderReservationStatus, number>;
}

export interface AdminFulfilmentListResponse {
  orders: OrderRecord[];
  summary: FulfilmentOperationalSummaryDto;
  pagination: PaginationMeta;
}

// =============================================================================
// Public Storefront Availability API (Non-Sensitive Projection Only)
// =============================================================================

export async function fetchPublicAvailabilityMap(
  productIds?: string[],
): Promise<Record<string, CustomerAvailabilityView>> {
  const qs = productIds && productIds.length > 0
    ? `?productIds=${encodeURIComponent(productIds.join(','))}`
    : '';
  const res = await fetch(`/api/inventory/availability${qs}`);
  const data = await parseApiResponse<{
    availability: Record<string, PublicAvailabilityRecord>;
  }>(res);
  const views: Record<string, CustomerAvailabilityView> = {};
  for (const [id, rec] of Object.entries(data.availability)) {
    views[id] = formatCustomerAvailabilityView(rec.productId, rec.availabilityState);
  }
  return views;
}

export async function fetchPublicProductAvailability(
  productId: string,
): Promise<CustomerAvailabilityView> {
  const res = await fetch(`/api/inventory/availability/${encodeURIComponent(productId)}`);
  const data = await parseApiResponse<{ availability: PublicAvailabilityRecord }>(res);
  return formatCustomerAvailabilityView(
    data.availability.productId,
    data.availability.availabilityState,
  );
}

// =============================================================================
// Admin Inventory API
// =============================================================================

export async function fetchAdminInventoryList(params: {
  q?: string;
  categoryId?: string;
  status?: string;
  tracking?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}): Promise<AdminInventoryListResponse> {
  const token = await getBearerToken();
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.categoryId && params.categoryId !== 'all') search.set('categoryId', params.categoryId);
  if (params.status && params.status !== 'all') search.set('status', params.status);
  if (params.tracking && params.tracking !== 'all') search.set('tracking', params.tracking);
  if (params.sort) search.set('sort', params.sort);
  if (params.page) search.set('page', String(params.page));
  if (params.pageSize) search.set('pageSize', String(params.pageSize));

  const res = await fetch(`/api/admin/inventory?${search.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseApiResponse<AdminInventoryListResponse>(res);
}

export async function fetchAdminInventorySummary(): Promise<AdminInventorySummaryResponse> {
  const token = await getBearerToken();
  const res = await fetch('/api/admin/inventory/summary', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseApiResponse<AdminInventorySummaryResponse>(res);
}

export async function fetchAdminInventoryMovements(params: {
  q?: string;
  productId?: string;
  movementType?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  pageSize?: number;
}): Promise<AdminInventoryMovementsResponse> {
  const token = await getBearerToken();
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.productId) search.set('productId', params.productId);
  if (params.movementType && params.movementType !== 'all') {
    search.set('movementType', params.movementType);
  }
  if (params.fromDate) search.set('fromDate', params.fromDate);
  if (params.toDate) search.set('toDate', params.toDate);
  if (params.page) search.set('page', String(params.page));
  if (params.pageSize) search.set('pageSize', String(params.pageSize));

  const res = await fetch(`/api/admin/inventory/movements?${search.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseApiResponse<AdminInventoryMovementsResponse>(res);
}

export async function fetchAdminInventoryDetail(
  productId: string,
): Promise<AdminInventoryDetailResponse> {
  const token = await getBearerToken();
  const res = await fetch(`/api/admin/inventory/${encodeURIComponent(productId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseApiResponse<AdminInventoryDetailResponse>(res);
}

export async function initializeProductInventory(
  productId: string,
  payload: InitializeInventoryInput,
): Promise<AdminInventoryMutationResponse> {
  const token = await getBearerToken();
  const res = await fetch(`/api/admin/inventory/${encodeURIComponent(productId)}/initialize`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseApiResponse<AdminInventoryMutationResponse>(res);
}

export async function receiveProductStock(
  productId: string,
  payload: ReceiveStockInput,
): Promise<AdminInventoryMutationResponse> {
  const token = await getBearerToken();
  const res = await fetch(`/api/admin/inventory/${encodeURIComponent(productId)}/receive`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseApiResponse<AdminInventoryMutationResponse>(res);
}

export async function adjustProductStock(
  productId: string,
  payload: AdjustStockInput,
): Promise<AdminInventoryMutationResponse> {
  const token = await getBearerToken();
  const res = await fetch(`/api/admin/inventory/${encodeURIComponent(productId)}/adjust`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseApiResponse<AdminInventoryMutationResponse>(res);
}

export async function updateProductInventoryTracking(
  productId: string,
  payload: UpdateInventoryTrackingInput,
): Promise<AdminInventoryMutationResponse> {
  const token = await getBearerToken();
  const res = await fetch(`/api/admin/inventory/${encodeURIComponent(productId)}/tracking`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseApiResponse<AdminInventoryMutationResponse>(res);
}

// =============================================================================
// Admin Fulfilment API
// =============================================================================

export async function fetchAdminFulfilmentList(params: {
  q?: string;
  status?: string;
  reservationStatus?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  pageSize?: number;
}): Promise<AdminFulfilmentListResponse> {
  const token = await getBearerToken();
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.status && params.status !== 'all') search.set('status', params.status);
  if (params.reservationStatus && params.reservationStatus !== 'all') {
    search.set('reservationStatus', params.reservationStatus);
  }
  if (params.fromDate) search.set('fromDate', params.fromDate);
  if (params.toDate) search.set('toDate', params.toDate);
  if (params.page) search.set('page', String(params.page));
  if (params.pageSize) search.set('pageSize', String(params.pageSize));

  const res = await fetch(`/api/admin/fulfilment?${search.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseApiResponse<AdminFulfilmentListResponse>(res);
}

export async function fetchAdminFulfilmentDetail(orderId: string): Promise<OrderRecord> {
  const token = await getBearerToken();
  const res = await fetch(`/api/admin/fulfilment/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseApiResponse<{ order: OrderRecord }>(res);
  return data.order;
}

export async function updateAdminFulfilmentStatus(
  orderId: string,
  payload: {
    orderStatus: OrderStatus;
    reason?: string;
    note?: string;
    idempotencyKey?: string;
  },
): Promise<OrderRecord> {
  const token = await getBearerToken();
  const res = await fetch(`/api/admin/fulfilment/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseApiResponse<{ order: OrderRecord }>(res);
  return data.order;
}

export async function reserveAdminFulfilmentStock(
  orderId: string,
  payload: { reason: string; idempotencyKey: string },
): Promise<{ order: OrderRecord; reservedItemCount: number }> {
  const token = await getBearerToken();
  const res = await fetch(`/api/admin/fulfilment/${encodeURIComponent(orderId)}/reserve`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseApiResponse<{ order: OrderRecord; reservedItemCount: number }>(res);
}

export async function releaseAdminFulfilmentStock(
  orderId: string,
  payload: { reason: string; idempotencyKey: string },
): Promise<{ order: OrderRecord; releasedItemCount: number }> {
  const token = await getBearerToken();
  const res = await fetch(`/api/admin/fulfilment/${encodeURIComponent(orderId)}/release`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseApiResponse<{ order: OrderRecord; releasedItemCount: number }>(res);
}

export function createClientIdempotencyKey(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${randomPart}`.slice(0, 120);
}
