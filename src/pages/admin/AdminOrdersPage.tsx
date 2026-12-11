import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Search, RefreshCw, AlertCircle, ArrowRight } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { ORDER_STATUSES, type OrderRecord } from '../../schemas/commerce.schema';
import { fetchAdminOrders, type AdminOrdersListResponse } from '../../services/commerceApi';

function formatStatus(status: string): string {
  return status.replace(/_/g, ' ');
}

export function AdminOrdersPage() {
  const { getFreshIdToken, verifiedSession } = useAuth();
  const [data, setData] = useState<AdminOrdersListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [queryText, setQueryText] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getFreshIdToken(false);
      if (!token) throw new Error('Authenticated admin session required.');
      const res = await fetchAdminOrders(token, {
        q: queryText.trim() || undefined,
        status: statusFilter || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        pageSize: 20,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, [getFreshIdToken, queryText, statusFilter, fromDate, toDate, page]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadOrders();
  };

  const orders: OrderRecord[] = data?.orders ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-5">
        <div>
          <p className="font-mono-tabular text-xs text-[#9E7C4C]">Phase 06 · Operations</p>
          <h1 className="mt-1 font-display text-3xl font-medium text-[#172B3A]">Orders</h1>
          <p className="mt-1 text-sm text-[#5B6066]">
            Server-verified order records, immutable item snapshots, and controlled status lifecycle transitions.
          </p>
        </div>
        <Button variant="subtle" size="sm" onClick={() => void loadOrders()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Role notice */}
      {verifiedSession && !verifiedSession.isAdmin && (
        <div className="border border-[#DFC9A4] bg-[#FBF7F0] px-4 py-3 text-xs text-[#6A4E23]">
          Your role ({verifiedSession.role}) has read-only access to order records. Only verified administrators can update order statuses.
        </div>
      )}

      {/* Search & Filters */}
      <form
        onSubmit={handleSearchSubmit}
        className="grid grid-cols-1 gap-3 border border-[#E2DDD3] bg-white p-4 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="lg:col-span-4">
          <label htmlFor="admin-orders-q" className="block text-[11px] font-medium text-[#5B6066]">
            Search Order Number
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <Input
              id="admin-orders-q"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="e.g., VEY-2026..."
              className="pl-9"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="admin-orders-status" className="block text-[11px] font-medium text-[#5B6066]">
            Order Status
          </label>
          <select
            id="admin-orders-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="mt-1 flex min-h-[44px] w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3 py-2 text-sm text-[#202326]"
          >
            <option value="">All Statuses</option>
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {formatStatus(st)}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="admin-orders-from" className="block text-[11px] font-medium text-[#5B6066]">
            From Date
          </label>
          <Input
            id="admin-orders-from"
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="mt-1"
          />
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="admin-orders-to" className="block text-[11px] font-medium text-[#5B6066]">
            To Date
          </label>
          <Input
            id="admin-orders-to"
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="mt-1"
          />
        </div>

        <div className="flex items-end lg:col-span-1">
          <Button type="submit" variant="primary" size="md" className="w-full">
            Filter
          </Button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 border border-[#D4B3B0] bg-[#FDF8F7] p-4 text-sm text-[#7A2E2A]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div className="border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Loading order records…
        </div>
      ) : orders.length === 0 ? (
        <div className="border border-[#E2DDD3] bg-white p-10 text-center">
          <Package className="mx-auto h-7 w-7 text-[#B89563]" />
          <h2 className="mt-3 font-display text-2xl font-medium text-[#172B3A]">
            No orders found
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#5B6066]">
            No verified orders match the current filters. Orders appear here only after payment processing is configured and customers complete verified checkout.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-[#E2DDD3] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2DDD3] bg-[#F6F4EF] text-xs uppercase tracking-wider text-[#5B6066]">
              <tr>
                <th className="px-4 py-3 font-medium">Order Number</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium">Recipient</th>
                <th className="px-4 py-3 font-medium">Order Status</th>
                <th className="px-4 py-3 font-medium">Payment</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD3]">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-[#FAF9F6]">
                  <td className="px-4 py-3 font-mono-tabular text-xs font-semibold text-[#172B3A]">
                    {order.orderNumber}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5B6066]">
                    {new Date(order.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#172B3A]">
                    {order.shippingAddressSnapshot.recipientName}
                    <span className="block text-[11px] text-[#777777]">
                      {order.shippingAddressSnapshot.city}, {order.shippingAddressSnapshot.pincode}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium capitalize text-[#172B3A]">
                    {formatStatus(order.orderStatus)}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium capitalize text-[#263D32]">
                    {formatStatus(order.paymentStatus)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-xs font-semibold text-[#172B3A]">
                    {formatInrAmount(order.total)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/admin/orders/${order.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#172B3A] underline underline-offset-4 hover:text-[#263D32]"
                    >
                      Inspect
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#E2DDD3] pt-4 text-xs text-[#5B6066]">
          <span>
            Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.totalItems}{' '}
            orders)
          </span>
          <div className="flex gap-2">
            <Button
              variant="subtle"
              size="sm"
              disabled={!data.pagination.hasPrevPage}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="subtle"
              size="sm"
              disabled={!data.pagination.hasNextPage}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
