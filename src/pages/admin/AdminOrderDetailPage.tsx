import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import {
  ALLOWED_ORDER_STATUS_TRANSITIONS,
  type OrderRecord,
  type OrderStatus,
} from '../../schemas/commerce.schema';
import { fetchAdminOrderById, updateAdminOrderStatusApi } from '../../services/commerceApi';

function formatStatus(status: string): string {
  return status.replace(/_/g, ' ');
}

export function AdminOrderDetailPage() {
  const { id = '' } = useParams();
  const { getFreshIdToken, verifiedSession } = useAuth();

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState<OrderStatus | ''>('');
  const [statusNote, setStatusNote] = useState('');
  const [updating, setUpdating] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setNotFound(false);
    setError(null);
    try {
      const token = await getFreshIdToken(false);
      if (!token) throw new Error('Authenticated admin session required.');
      const record = await fetchAdminOrderById(token, id);
      if (!record) {
        setNotFound(true);
        setOrder(null);
      } else {
        setOrder(record);
        const allowed = ALLOWED_ORDER_STATUS_TRANSITIONS[record.orderStatus];
        setNextStatus(allowed[0] ?? '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order details.');
    } finally {
      setLoading(false);
    }
  }, [getFreshIdToken, id]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !nextStatus) return;
    setUpdating(true);
    setUpdateError(null);
    setUpdateSuccess(null);
    try {
      const token = await getFreshIdToken(true);
      if (!token) throw new Error('Authenticated admin session required.');
      const updated = await updateAdminOrderStatusApi(
        token,
        order.id,
        nextStatus,
        statusNote.trim() || undefined,
      );
      setOrder(updated);
      setStatusNote('');
      const nextAllowed = ALLOWED_ORDER_STATUS_TRANSITIONS[updated.orderStatus];
      setNextStatus(nextAllowed[0] ?? '');
      setUpdateSuccess(`Order status updated to "${formatStatus(updated.orderStatus)}".`);
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Unable to update order status.');
    } finally {
      setUpdating(false);
    }
  };

  const allowedTransitions = order ? ALLOWED_ORDER_STATUS_TRANSITIONS[order.orderStatus] : [];
  const canMutateStatus = Boolean(verifiedSession?.isAdmin);

  return (
    <div className="space-y-6">
      <Link
        to="/admin/orders"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6066] hover:text-[#172B3A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Orders
      </Link>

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
          Loading order record…
        </div>
      ) : notFound || !order ? (
        <div className="border border-[#E2DDD3] bg-white p-10 text-center">
          <h1 className="font-display text-2xl font-medium text-[#172B3A]">Order Not Found</h1>
          <p className="mt-2 text-xs text-[#5B6066]">
            The requested order ID does not exist in Firestore.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-5">
            <div>
              <p className="font-mono-tabular text-xs text-[#9E7C4C]">Order Detail</p>
              <h1 className="font-mono-tabular mt-1 text-2xl font-semibold text-[#172B3A]">
                {order.orderNumber}
              </h1>
              <p className="mt-1 text-xs text-[#5B6066]">
                Created {new Date(order.createdAt).toLocaleString('en-IN')} · Owner UID:{' '}
                <span className="font-mono-tabular">{order.ownerUid}</span>
              </p>
            </div>
            <div className="flex gap-6 text-right">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#777777]">Order Status</p>
                <p className="mt-0.5 text-sm font-semibold capitalize text-[#172B3A]">
                  {formatStatus(order.orderStatus)}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#777777]">Payment Status</p>
                <p className="mt-0.5 text-sm font-semibold capitalize text-[#263D32]">
                  {formatStatus(order.paymentStatus)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Immutable Items Snapshot */}
            <div className="border border-[#E2DDD3] bg-white p-6 lg:col-span-8">
              <h2 className="font-display text-2xl font-medium text-[#172B3A]">
                Immutable Item Snapshots
              </h2>
              <div className="mt-4 divide-y divide-[#E2DDD3]">
                {order.items.map((item, idx) => (
                  <div
                    key={`${item.productId}-${idx}`}
                    className="flex items-start justify-between gap-4 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#172B3A]">{item.productName}</p>
                      <p className="font-mono-tabular mt-0.5 text-xs text-[#777777]">
                        SKU: {item.sku} · Qty {item.quantity} × {formatInrAmount(item.unitPrice)}
                      </p>
                    </div>
                    <p className="font-mono-tabular text-sm font-semibold text-[#172B3A]">
                      {formatInrAmount(item.lineTotal)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Sidebar: Totals, Address Snapshot, Status Lifecycle */}
            <div className="space-y-6 lg:col-span-4">
              <div className="border border-[#E2DDD3] bg-white p-6">
                <h2 className="font-display text-xl font-medium text-[#172B3A]">Order Totals</h2>
                <dl className="mt-3 space-y-2 border-t border-[#E2DDD3] pt-3 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#5B6066]">Subtotal</dt>
                    <dd className="font-mono-tabular">{formatInrAmount(order.subtotal)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5B6066]">Tax</dt>
                    <dd className="font-mono-tabular">{formatInrAmount(order.tax)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5B6066]">Shipping</dt>
                    <dd className="font-mono-tabular">{formatInrAmount(order.shipping)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-[#E2DDD3] pt-2 font-semibold">
                    <dt>Total ({order.currency})</dt>
                    <dd className="font-mono-tabular">{formatInrAmount(order.total)}</dd>
                  </div>
                </dl>
              </div>

              <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-6">
                <h2 className="font-display text-xl font-medium text-[#172B3A]">
                  Shipping Address Snapshot
                </h2>
                <div className="mt-3 space-y-1 text-xs leading-relaxed text-[#5B6066]">
                  <p className="font-semibold uppercase tracking-wider text-[#172B3A]">
                    {order.shippingAddressSnapshot.label}
                  </p>
                  <p className="text-sm font-medium text-[#172B3A]">
                    {order.shippingAddressSnapshot.recipientName}
                  </p>
                  <p>
                    {order.shippingAddressSnapshot.addressLine1}
                    {order.shippingAddressSnapshot.addressLine2
                      ? `, ${order.shippingAddressSnapshot.addressLine2}`
                      : ''}
                  </p>
                  <p>
                    {order.shippingAddressSnapshot.city}, {order.shippingAddressSnapshot.state} —{' '}
                    <span className="font-mono-tabular font-medium text-[#172B3A]">
                      {order.shippingAddressSnapshot.pincode}
                    </span>
                  </p>
                  <p className="font-mono-tabular">+91 {order.shippingAddressSnapshot.phone}</p>
                </div>
              </div>

              {/* Admin-Only Status Transition Control */}
              <div className="border border-[#E2DDD3] bg-white p-6">
                <h2 className="font-display text-xl font-medium text-[#172B3A]">
                  Order Lifecycle Transition
                </h2>
                {!canMutateStatus ? (
                  <p className="mt-2 text-xs text-[#5B6066]">
                    Status transitions require a verified administrator role.
                  </p>
                ) : allowedTransitions.length === 0 ? (
                  <p className="mt-2 text-xs text-[#5B6066]">
                    Order is in terminal state ({formatStatus(order.orderStatus)}). No further transitions are allowed.
                  </p>
                ) : (
                  <form onSubmit={handleStatusUpdate} className="mt-4 space-y-3">
                    <div>
                      <label htmlFor="admin-next-status" className="block text-xs font-medium text-[#172B3A]">
                        Allowed Next Status
                      </label>
                      <select
                        id="admin-next-status"
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                        className="mt-1 flex min-h-[44px] w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3 py-2 text-sm capitalize text-[#202326]"
                      >
                        {allowedTransitions.map((st) => (
                          <option key={st} value={st}>
                            {formatStatus(st)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="admin-status-note" className="block text-xs font-medium text-[#172B3A]">
                        Audit Note (Optional)
                      </label>
                      <Input
                        id="admin-status-note"
                        value={statusNote}
                        onChange={(e) => setStatusNote(e.target.value)}
                        placeholder="Operational note for audit trail"
                        maxLength={300}
                        className="mt-1"
                      />
                    </div>
                    {updateSuccess && (
                      <div className="flex items-start gap-2 border border-[#C5D5CB] bg-[#F4F8F5] p-3 text-xs text-[#263D32]">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{updateSuccess}</span>
                      </div>
                    )}
                    {updateError && (
                      <div className="flex items-start gap-2 border border-[#D4B3B0] bg-[#FDF8F7] p-3 text-xs text-[#7A2E2A]">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{updateError}</span>
                      </div>
                    )}
                    <Button type="submit" variant="primary" size="md" className="w-full" disabled={updating}>
                      {updating ? 'Updating Status…' : 'Update Order Status'}
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
