import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PackageCheck, RefreshCw, Search } from 'lucide-react';
import { formatInrAmount } from '../../config';
import {
  ORDER_RESERVATION_STATUSES,
  ORDER_STATUSES,
  type OrderReservationStatus,
  type OrderStatus,
} from '../../schemas/commerce.schema';
import {
  fetchAdminFulfilmentList,
  type AdminFulfilmentListResponse,
} from '../../services/inventoryApi';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'Pending Payment',
  confirmed: 'Confirmed',
  processing: 'Processing',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const RESERVATION_LABELS: Record<OrderReservationStatus, string> = {
  none: 'Not Reserved',
  reserved: 'Reserved',
  fulfilled: 'Fulfilled',
  released: 'Released',
};

function formatDateTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '—';
  return new Date(ts).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminFulfilmentPage() {
  const [data, setData] = useState<AdminFulfilmentListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [reservationFilter, setReservationFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminFulfilmentList({
        q: appliedQuery || undefined,
        status: statusFilter,
        reservationStatus: reservationFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        pageSize: 20,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load fulfilment queue.');
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, statusFilter, reservationFilter, fromDate, toDate, page]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const summary = data?.summary;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div>
          <p className="font-mono-tabular text-xs text-[#9E7C4C]">Phase 07 · Order Fulfilment</p>
          <h1 className="mt-1.5 font-display text-3xl font-medium text-[#172B3A] sm:text-4xl">
            Order Fulfilment Queue
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#5B6066]">
            Server-validated order fulfilment lifecycle and atomic inventory reservation control.
            Unpaid orders cannot enter fulfilment, and order financial snapshots are permanently
            immutable.
          </p>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={() => void loadOrders()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {/* Real Fulfilment Status Summary (Zero Fabricated Metrics) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Total Orders</p>
          <p className="mt-2 font-mono-tabular text-2xl font-medium text-[#172B3A]">
            {summary ? summary.totalOrders : '—'}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">
            {summary ? `${summary.byStatus.pending_payment} pending payment` : 'Loading...'}
          </p>
        </div>

        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Confirmed & Processing</p>
          <p className="mt-2 font-mono-tabular text-2xl font-medium text-[#172B3A]">
            {summary
              ? summary.byStatus.confirmed + summary.byStatus.processing + summary.byStatus.packed
              : '—'}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">
            {summary
              ? `${summary.byStatus.confirmed} confirmed · ${summary.byStatus.processing} processing · ${summary.byStatus.packed} packed`
              : '—'}
          </p>
        </div>

        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Shipped & Delivered</p>
          <p className="mt-2 font-mono-tabular text-2xl font-medium text-[#263D32]">
            {summary ? summary.byStatus.shipped + summary.byStatus.delivered : '—'}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">
            {summary
              ? `${summary.byStatus.shipped} shipped · ${summary.byStatus.delivered} delivered`
              : '—'}
          </p>
        </div>

        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Active Stock Reservations</p>
          <p className="mt-2 font-mono-tabular text-2xl font-medium text-[#8A6B3F]">
            {summary ? summary.byReservationStatus.reserved : '—'}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">
            {summary
              ? `${summary.byReservationStatus.fulfilled} fulfilled · ${summary.byStatus.cancelled} cancelled`
              : '—'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setAppliedQuery(searchInput.trim());
          setPage(1);
        }}
        className="grid gap-3 border border-[#E2DDD3] bg-white p-4 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="relative lg:col-span-3">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Order #, city, or pincode..."
            aria-label="Search fulfilment orders"
            className="h-10 w-full border border-[#CCC4B6] bg-white pl-9 pr-3 text-sm text-[#172B3A]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by order status"
          className="h-10 border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] lg:col-span-2"
        >
          <option value="all">All Order Statuses</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_LABELS[st]}
            </option>
          ))}
        </select>

        <select
          value={reservationFilter}
          onChange={(e) => {
            setReservationFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by reservation status"
          className="h-10 border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] lg:col-span-2"
        >
          <option value="all">All Reservations</option>
          {ORDER_RESERVATION_STATUSES.map((st) => (
            <option key={st} value={st}>
              {RESERVATION_LABELS[st]}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
          aria-label="From date"
          className="h-10 border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] lg:col-span-2"
        />

        <input
          type="date"
          value={toDate}
          onChange={(e) => {
            setToDate(e.target.value);
            setPage(1);
          }}
          aria-label="To date"
          className="h-10 border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] lg:col-span-2"
        />

        <Button type="submit" variant="primary" size="sm" className="min-h-[40px] lg:col-span-1">
          Go
        </Button>
      </form>

      {/* Loading / Error / Empty / Table */}
      {loading ? (
        <div className="border border-[#E2DDD3] bg-white p-10 text-center text-sm text-[#5B6066]">
          Loading order fulfilment queue...
        </div>
      ) : error ? (
        <div role="alert" className="border border-[#8C2D2D] bg-[#F9EFEF] p-6 text-sm text-[#8C2D2D]">
          <p className="font-medium">Unable to load fulfilment orders</p>
          <p className="mt-1 text-xs">{error}</p>
          <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => void loadOrders()}>
            Retry
          </Button>
        </div>
      ) : !data || data.orders.length === 0 ? (
        <div className="border border-[#E2DDD3] bg-white p-12 text-center">
          <PackageCheck className="mx-auto h-7 w-7 text-[#9E7C4C]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-medium text-[#172B3A]">
            No Fulfilment Orders Yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#5B6066]">
            {summary && summary.totalOrders === 0
              ? 'No real customer orders exist yet. Online payment processing remains disabled by default, and VEYORA never creates fake orders or sample shipment records.'
              : 'No orders match the current filter criteria.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto border border-[#E2DDD3] bg-white lg:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#F6F4EF] text-[11px] font-semibold text-[#5B6066]">
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Placed</th>
                  <th className="px-4 py-3">Destination</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Fulfilment</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DDD3]">
                {data.orders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#FAF8F4]">
                    <td className="px-4 py-3.5 font-mono-tabular font-medium text-[#172B3A]">
                      {order.orderNumber}
                      <p className="mt-0.5 text-[11px] font-normal text-[#5B6066]">
                        {order.items.length} line item(s)
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[#5B6066]">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-[#5B6066]">
                      {order.shippingAddressSnapshot.city}, {order.shippingAddressSnapshot.state}{' '}
                      <span className="font-mono-tabular">
                        ({order.shippingAddressSnapshot.pincode})
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono-tabular font-medium text-[#172B3A]">
                      {formatInrAmount(order.total)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 capitalize text-[#5B6066]">
                      {order.paymentStatus}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-medium text-[#172B3A]">
                      {ORDER_STATUS_LABELS[order.orderStatus]}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={cn(
                          'inline-block border px-2 py-0.5 text-[11px]',
                          order.inventoryReservationStatus === 'reserved'
                            ? 'border-[#D9C7A7] bg-[#FBF7EF] text-[#8A6B3F]'
                            : order.inventoryReservationStatus === 'fulfilled'
                              ? 'border-[#C5D5CB] bg-[#F4F8F5] text-[#263D32]'
                              : 'border-[#E2DDD3] bg-[#F6F4EF] text-[#5B6066]',
                        )}
                      >
                        {RESERVATION_LABELS[order.inventoryReservationStatus ?? 'none']}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <Link
                        to={`/admin/fulfilment/${order.id}`}
                        className="inline-flex items-center gap-1 font-medium text-[#172B3A] underline underline-offset-4 hover:text-[#9E7C4C]"
                      >
                        Manage
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 lg:hidden">
            {data.orders.map((order) => (
              <div key={order.id} className="border border-[#E2DDD3] bg-white p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono-tabular font-semibold text-[#172B3A]">
                      {order.orderNumber}
                    </p>
                    <p className="mt-0.5 text-[#5B6066]">{formatDateTime(order.createdAt)}</p>
                  </div>
                  <span className="font-mono-tabular font-medium text-[#172B3A]">
                    {formatInrAmount(order.total)}
                  </span>
                </div>
                <p className="text-[#5B6066]">
                  {order.shippingAddressSnapshot.city}, {order.shippingAddressSnapshot.state} ·{' '}
                  {order.shippingAddressSnapshot.pincode}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2DDD3] pt-2.5">
                  <span className="font-medium text-[#172B3A]">
                    {ORDER_STATUS_LABELS[order.orderStatus]} ·{' '}
                    {RESERVATION_LABELS[order.inventoryReservationStatus ?? 'none']}
                  </span>
                  <Link
                    to={`/admin/fulfilment/${order.id}`}
                    className="font-medium text-[#172B3A] underline underline-offset-4"
                  >
                    Manage →
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {data.pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border border-[#E2DDD3] bg-white px-4 py-3 text-xs text-[#5B6066]">
              <span>
                Page {data.pagination.page} of {data.pagination.totalPages} (
                {data.pagination.totalItems} orders)
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!data.pagination.hasPrev}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!data.pagination.hasNext}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
