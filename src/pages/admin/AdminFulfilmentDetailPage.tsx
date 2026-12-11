import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Lock,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import {
  ALLOWED_ORDER_STATUS_TRANSITIONS,
  isOrderPaymentEligibleForFulfilment,
  type OrderRecord,
  type OrderStatus,
} from '../../schemas/commerce.schema';
import {
  createClientIdempotencyKey,
  fetchAdminFulfilmentDetail,
  releaseAdminFulfilmentStock,
  reserveAdminFulfilmentStock,
  updateAdminFulfilmentStatus,
} from '../../services/inventoryApi';
import { Button } from '../../components/ui/button';

type PendingFulfilmentAction =
  | {
      kind: 'status';
      title: string;
      summaryLines: string[];
      nextStatus: OrderStatus;
      reason: string;
    }
  | {
      kind: 'reserve';
      title: string;
      summaryLines: string[];
      reason: string;
    }
  | {
      kind: 'release';
      title: string;
      summaryLines: string[];
      reason: string;
    };

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'Pending Payment',
  confirmed: 'Confirmed',
  processing: 'Processing',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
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

export function AdminFulfilmentDetailPage() {
  const { orderId = '' } = useParams<{ orderId: string }>();
  const { verifiedSession } = useAuth();
  const isStrictAdmin = verifiedSession?.role === 'admin';

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [selectedNextStatus, setSelectedNextStatus] = useState<OrderStatus | ''>('');
  const [statusReason, setStatusReason] = useState('');
  const [reservationReason, setReservationReason] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingFulfilmentAction | null>(null);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const loaded = await fetchAdminFulfilmentDetail(orderId);
      setOrder(loaded);
      const nextAllowed = ALLOWED_ORDER_STATUS_TRANSITIONS[loaded.orderStatus] ?? [];
      setSelectedNextStatus(nextAllowed[0] ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order fulfilment detail.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const executeConfirmedAction = async () => {
    if (!pendingAction || !order || submitting) return;
    setSubmitting(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      if (pendingAction.kind === 'status') {
        const updated = await updateAdminFulfilmentStatus(order.id, {
          orderStatus: pendingAction.nextStatus,
          reason: pendingAction.reason || undefined,
          idempotencyKey: createClientIdempotencyKey(`ord_${pendingAction.nextStatus}`),
        });
        setOrder(updated);
        setActionSuccess(
          `Order ${updated.orderNumber} transitioned to ${ORDER_STATUS_LABELS[updated.orderStatus]}.`,
        );
        setStatusReason('');
      } else if (pendingAction.kind === 'reserve') {
        const res = await reserveAdminFulfilmentStock(order.id, {
          reason: pendingAction.reason,
          idempotencyKey: createClientIdempotencyKey('resv'),
        });
        setOrder(res.order);
        setActionSuccess(
          `Reserved inventory for ${res.reservedItemCount} tracked SKU(s) on ${res.order.orderNumber}.`,
        );
        setReservationReason('');
      } else if (pendingAction.kind === 'release') {
        const res = await releaseAdminFulfilmentStock(order.id, {
          reason: pendingAction.reason,
          idempotencyKey: createClientIdempotencyKey('rel'),
        });
        setOrder(res.order);
        setActionSuccess(
          `Released reserved inventory for ${res.releasedItemCount} tracked SKU(s) on ${res.order.orderNumber}.`,
        );
        setReservationReason('');
      }

      setPendingAction(null);
      await loadOrder();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Fulfilment operation failed.');
      setPendingAction(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="border border-[#E2DDD3] bg-white p-10 text-center text-sm text-[#5B6066]">
        Loading order fulfilment record...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/fulfilment"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172B3A] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Fulfilment Queue
        </Link>
        <div role="alert" className="border border-[#8C2D2D] bg-[#F9EFEF] p-6 text-sm text-[#8C2D2D]">
          <p className="font-medium">Unable to load order</p>
          <p className="mt-1 text-xs">{error ?? 'Order not found.'}</p>
          <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => void loadOrder()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const paymentEligible = isOrderPaymentEligibleForFulfilment(order.paymentStatus);
  const allowedTransitions = ALLOWED_ORDER_STATUS_TRANSITIONS[order.orderStatus] ?? [];
  const reservationStatus = order.inventoryReservationStatus ?? 'none';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2DDD3] pb-5">
        <div>
          <Link
            to="/admin/fulfilment"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6066] hover:text-[#172B3A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Fulfilment Queue
          </Link>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#172B3A]">
            {order.orderNumber}
          </h1>
          <p className="mt-1 text-xs text-[#5B6066]">
            Placed {formatDateTime(order.createdAt)} · Last updated {formatDateTime(order.updatedAt)}
          </p>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={() => void loadOrder()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {actionSuccess && (
        <div
          role="status"
          className="flex items-center gap-2 border border-[#C5D5CB] bg-[#F4F8F5] px-4 py-3 text-xs text-[#263D32]"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 border border-[#8C2D2D] bg-[#F9EFEF] px-4 py-3 text-xs text-[#8C2D2D]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Status Overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-[#E2DDD3] bg-white p-4">
          <p className="text-[11px] text-[#5B6066]">Order Lifecycle Status</p>
          <p className="mt-1.5 text-sm font-semibold text-[#172B3A]">
            {ORDER_STATUS_LABELS[order.orderStatus]}
          </p>
        </div>
        <div className="border border-[#E2DDD3] bg-white p-4">
          <p className="text-[11px] text-[#5B6066]">Payment Status (Immutable)</p>
          <p className="mt-1.5 text-sm font-semibold capitalize text-[#172B3A]">
            {order.paymentStatus}
          </p>
          {order.paymentProviderRef && (
            <p className="mt-0.5 truncate font-mono-tabular text-[11px] text-[#5B6066]">
              Ref: {order.paymentProviderRef}
            </p>
          )}
        </div>
        <div className="border border-[#E2DDD3] bg-white p-4">
          <p className="text-[11px] text-[#5B6066]">Inventory Reservation</p>
          <p className="mt-1.5 text-sm font-semibold capitalize text-[#8A6B3F]">
            {reservationStatus}
          </p>
        </div>
        <div className="border border-[#E2DDD3] bg-white p-4">
          <p className="text-[11px] text-[#5B6066]">Order Total (Immutable)</p>
          <p className="mt-1.5 font-mono-tabular text-lg font-medium text-[#172B3A]">
            {formatInrAmount(order.total)}
          </p>
        </div>
      </div>

      {/* Fulfilment & Inventory Controls */}
      {!isStrictAdmin ? (
        <div className="flex items-start gap-3 border border-[#E2DDD3] bg-white p-5 text-xs text-[#5B6066]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#9E7C4C]" aria-hidden="true" />
          <div>
            <p className="font-medium text-[#172B3A]">Read-Only Fulfilment View</p>
            <p className="mt-1">
              Fulfilment transitions and inventory reservations require a verified{' '}
              <span className="font-mono-tabular">admin</span> claim.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Lifecycle Transition Panel */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActionError(null);
              if (!selectedNextStatus) return;
              if (selectedNextStatus === 'cancelled' && statusReason.trim().length < 3) {
                setActionError('A clear reason (at least 3 characters) is required for cancellation.');
                return;
              }
              if (
                selectedNextStatus !== 'cancelled' &&
                selectedNextStatus !== 'pending_payment' &&
                !paymentEligible
              ) {
                setActionError(
                  'Unpaid orders cannot move into fulfilment stages. Only cancellation is permitted.',
                );
                return;
              }
              const notes: string[] = [
                `Order: ${order.orderNumber}`,
                `Transition: ${ORDER_STATUS_LABELS[order.orderStatus]} → ${ORDER_STATUS_LABELS[selectedNextStatus]}`,
              ];
              if (selectedNextStatus === 'shipped' && reservationStatus === 'reserved') {
                notes.push(
                  'Inventory impact: Reserved units will be atomically deducted from physical on-hand and reserved (no double deduction).',
                );
              } else if (selectedNextStatus === 'cancelled' && reservationStatus === 'reserved') {
                notes.push(
                  'Inventory impact: Reserved units will be atomically released back to available stock.',
                );
              }
              if (statusReason.trim()) {
                notes.push(`Reason / Note: ${statusReason.trim()}`);
              }
              setPendingAction({
                kind: 'status',
                title: 'Confirm Fulfilment Status Transition',
                summaryLines: notes,
                nextStatus: selectedNextStatus,
                reason: statusReason.trim(),
              });
            }}
            className="border border-[#E2DDD3] bg-white p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-2xl font-medium text-[#172B3A]">
                Update Fulfilment Status
              </h2>
              <p className="mt-1 text-xs text-[#5B6066]">
                Only server-permitted lifecycle transitions are selectable. Financial totals,
                payment status, and item snapshots cannot be modified.
              </p>
            </div>

            {allowedTransitions.length === 0 ? (
              <p className="border border-[#E2DDD3] bg-[#F6F4EF] p-3 text-xs text-[#5B6066]">
                Order is in terminal state ({ORDER_STATUS_LABELS[order.orderStatus]}). No further
                transitions are allowed.
              </p>
            ) : (
              <>
                {!paymentEligible && (
                  <p className="border border-[#D9C7A7] bg-[#FBF7EF] p-3 text-xs text-[#8A6B3F]">
                    Payment status is <span className="font-medium">{order.paymentStatus}</span>.
                    Only cancellation is permitted until verified payment is recorded.
                  </p>
                )}
                <div>
                  <label className="block text-xs font-medium text-[#172B3A]">Next Status</label>
                  <select
                    value={selectedNextStatus}
                    onChange={(e) => setSelectedNextStatus(e.target.value as OrderStatus)}
                    className="mt-1 h-10 w-full border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A]"
                  >
                    {allowedTransitions.map((st) => (
                      <option key={st} value={st}>
                        {ORDER_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172B3A]">
                    {selectedNextStatus === 'cancelled'
                      ? 'Cancellation Reason *'
                      : 'Operational Note (Optional)'}
                  </label>
                  <input
                    type="text"
                    required={selectedNextStatus === 'cancelled'}
                    minLength={selectedNextStatus === 'cancelled' ? 3 : 0}
                    maxLength={300}
                    placeholder={
                      selectedNextStatus === 'cancelled'
                        ? 'Required reason for cancellation audit log'
                        : 'Optional packing or dispatch note'
                    }
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    className="mt-1 h-10 w-full border border-[#CCC4B6] px-3 text-sm"
                  />
                </div>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  Review Status Change
                </Button>
              </>
            )}
          </form>

          {/* Inventory Reservation Panel */}
          <div className="border border-[#E2DDD3] bg-white p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-medium text-[#172B3A]">
                Stock Reservation Control
              </h2>
              <p className="mt-1 text-xs text-[#5B6066]">
                Reserve tracked stock for verified paid orders before packing, or release an active
                reservation prior to shipment.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172B3A]">
                Reservation / Release Reason *
              </label>
              <input
                type="text"
                maxLength={300}
                placeholder="e.g. Verified paid order queued for warehouse picking"
                value={reservationReason}
                onChange={(e) => setReservationReason(e.target.value)}
                className="mt-1 h-10 w-full border border-[#CCC4B6] px-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  submitting ||
                  !paymentEligible ||
                  reservationStatus !== 'none' ||
                  order.orderStatus === 'cancelled' ||
                  order.orderStatus === 'shipped' ||
                  order.orderStatus === 'delivered'
                }
                onClick={() => {
                  setActionError(null);
                  if (reservationReason.trim().length < 3) {
                    setActionError('Enter a reason (at least 3 characters) before reserving stock.');
                    return;
                  }
                  setPendingAction({
                    kind: 'reserve',
                    title: 'Confirm Order Stock Reservation',
                    summaryLines: [
                      `Order: ${order.orderNumber}`,
                      `Line items: ${order.items.length}`,
                      'Inventory impact: Increments reserved stock atomically for all tracked items.',
                      `Reason: ${reservationReason.trim()}`,
                    ],
                    reason: reservationReason.trim(),
                  });
                }}
              >
                Reserve Stock
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  submitting ||
                  reservationStatus !== 'reserved' ||
                  order.orderStatus === 'shipped' ||
                  order.orderStatus === 'delivered'
                }
                onClick={() => {
                  setActionError(null);
                  if (reservationReason.trim().length < 3) {
                    setActionError('Enter a reason (at least 3 characters) before releasing stock.');
                    return;
                  }
                  setPendingAction({
                    kind: 'release',
                    title: 'Confirm Stock Reservation Release',
                    summaryLines: [
                      `Order: ${order.orderNumber}`,
                      'Inventory impact: Decrements reserved stock back into available stock atomically.',
                      `Reason: ${reservationReason.trim()}`,
                    ],
                    reason: reservationReason.trim(),
                  });
                }}
              >
                Release Reservation
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Immutable Order Snapshots */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="border border-[#E2DDD3] bg-white lg:col-span-8">
          <div className="border-b border-[#E2DDD3] px-5 py-4">
            <h2 className="font-display text-2xl font-medium text-[#172B3A]">
              Immutable Order Items
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#F6F4EF] text-[11px] font-semibold text-[#5B6066]">
                  <th className="px-4 py-2.5">Item & SKU</th>
                  <th className="px-4 py-2.5 text-right">Unit Price</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DDD3]">
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#172B3A]">{item.productName}</p>
                      <p className="font-mono-tabular text-[11px] text-[#5B6066]">{item.sku}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular">
                      {formatInrAmount(item.unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular">{item.quantity}</td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-medium text-[#172B3A]">
                      {formatInrAmount(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="space-y-1.5 border-t border-[#E2DDD3] bg-[#F6F4EF] px-5 py-4 text-xs">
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
            <div className="flex justify-between border-t border-[#E2DDD3] pt-2 font-semibold text-[#172B3A]">
              <dt>Total ({order.currency})</dt>
              <dd className="font-mono-tabular">{formatInrAmount(order.total)}</dd>
            </div>
          </dl>
        </div>

        <div className="border border-[#E2DDD3] bg-white p-5 lg:col-span-4 space-y-4">
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">
            Shipping Snapshot
          </h2>
          <address className="not-italic text-xs leading-relaxed text-[#202326] space-y-1">
            <p className="font-semibold text-[#172B3A]">
              {order.shippingAddressSnapshot.recipientName}
            </p>
            <p>{order.shippingAddressSnapshot.addressLine1}</p>
            {order.shippingAddressSnapshot.addressLine2 && (
              <p>{order.shippingAddressSnapshot.addressLine2}</p>
            )}
            {order.shippingAddressSnapshot.landmark && (
              <p className="text-[#5B6066]">
                Landmark: {order.shippingAddressSnapshot.landmark}
              </p>
            )}
            <p>
              {order.shippingAddressSnapshot.city}, {order.shippingAddressSnapshot.state} —{' '}
              <span className="font-mono-tabular">{order.shippingAddressSnapshot.pincode}</span>
            </p>
            <p className="pt-1 font-mono-tabular text-[#5B6066]">
              +91 {order.shippingAddressSnapshot.phone}
            </p>
          </address>
        </div>
      </div>

      {/* Fulfilment Audit History */}
      <div className="border border-[#E2DDD3] bg-white">
        <div className="border-b border-[#E2DDD3] px-5 py-4">
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">
            Fulfilment Audit Trail
          </h2>
        </div>
        {!order.fulfilmentHistory || order.fulfilmentHistory.length === 0 ? (
          <p className="px-5 py-6 text-xs text-[#5B6066]">
            No fulfilment transitions have been recorded on this order yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#E2DDD3] text-xs">
            {[...order.fulfilmentHistory].reverse().map((entry, idx) => (
              <li key={idx} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3.5">
                <div>
                  <p className="font-medium text-[#172B3A]">
                    {entry.action} ({ORDER_STATUS_LABELS[entry.fromStatus]} →{' '}
                    {ORDER_STATUS_LABELS[entry.toStatus]})
                  </p>
                  {entry.reason && <p className="mt-0.5 text-[#5B6066]">{entry.reason}</p>}
                  <p className="mt-0.5 font-mono-tabular text-[11px] text-[#777777]">
                    Actor: {entry.actorUid}
                  </p>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#5B6066]">
                  {formatDateTime(entry.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Explicit Confirmation Modal */}
      {pendingAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-fulfilment-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B3A]/60 p-4"
        >
          <div className="w-full max-w-md border border-[#E2DDD3] bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#9E7C4C]" aria-hidden="true" />
              <div>
                <h3
                  id="confirm-fulfilment-modal-title"
                  className="font-display text-2xl font-medium text-[#172B3A]"
                >
                  {pendingAction.title}
                </h3>
                <p className="mt-1 text-xs text-[#5B6066]">
                  Confirm this fulfilment operation before committing it to the audit trail.
                </p>
              </div>
            </div>

            <ul className="mt-4 space-y-1.5 border border-[#E2DDD3] bg-[#F6F4EF] p-3.5 text-xs text-[#172B3A]">
              {pendingAction.summaryLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => setPendingAction(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={submitting}
                onClick={() => void executeConfirmedAction()}
              >
                {submitting ? 'Committing...' : 'Confirm & Commit'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
