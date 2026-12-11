import type {
  CheckoutQuote,
  CustomerOrderView,
  OrderRecord,
  OrderStatus,
  PaymentPublicConfig,
} from '../schemas/commerce.schema';

async function parseJson<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(payload.error ?? `Request failed (HTTP ${res.status}).`);
  }
  return payload;
}

export async function fetchPaymentPublicConfig(): Promise<PaymentPublicConfig> {
  const res = await fetch('/api/payments/config');
  const data = await parseJson<{ payment: PaymentPublicConfig }>(res);
  return data.payment;
}

export async function requestCheckoutQuote(
  idToken: string,
  addressId?: string,
): Promise<CheckoutQuote> {
  const body = addressId ? { addressId } : {};
  const res = await fetch('/api/checkout/quote', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  });
  const data = await parseJson<{ quote: CheckoutQuote }>(res);
  return data.quote;
}

export async function fetchCustomerOrders(idToken: string): Promise<CustomerOrderView[]> {
  const res = await fetch('/api/orders', {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  const data = await parseJson<{ orders: CustomerOrderView[] }>(res);
  return data.orders;
}

export async function fetchCustomerOrderById(
  idToken: string,
  orderId: string,
): Promise<CustomerOrderView | null> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (res.status === 404) return null;
  const data = await parseJson<{ order: CustomerOrderView }>(res);
  return data.order;
}

export interface AdminOrdersListResponse {
  orders: OrderRecord[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export async function fetchAdminOrders(
  idToken: string,
  params: {
    q?: string;
    status?: string;
    fromDate?: string;
    toDate?: string;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<AdminOrdersListResponse> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.status) qs.set('status', params.status);
  if (params.fromDate) qs.set('fromDate', params.fromDate);
  if (params.toDate) qs.set('toDate', params.toDate);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));

  const query = qs.toString();
  const res = await fetch(`/api/admin/orders${query ? `?${query}` : ''}`, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  return parseJson<AdminOrdersListResponse>(res);
}

export async function fetchAdminOrderById(
  idToken: string,
  orderId: string,
): Promise<OrderRecord | null> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (res.status === 404) return null;
  const data = await parseJson<{ order: OrderRecord }>(res);
  return data.order;
}

export async function updateAdminOrderStatusApi(
  idToken: string,
  orderId: string,
  orderStatus: OrderStatus,
  note?: string,
): Promise<OrderRecord> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(note ? { orderStatus, note } : { orderStatus }),
  });
  const data = await parseJson<{ order: OrderRecord }>(res);
  return data.order;
}
