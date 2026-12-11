import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle, Package } from 'lucide-react';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import type { CustomerOrderView } from '../../schemas/commerce.schema';
import { fetchCustomerOrderById } from '../../services/commerceApi';

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

export function CustomerOrderDetailPage() {
  const { orderId = '' } = useParams();
  usePageSeo({
    title: 'Order Details — VEYORA',
    description: 'Inspect immutable item snapshots, shipping address snapshot, and order status.',
    canonicalPath: `/orders/${orderId}`,
  });

  const { user, authReady, getFreshIdToken } = useAuth();
  const [order, setOrder] = useState<CustomerOrderView | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !user || !orderId) return;
    let active = true;
    setLoading(true);
    setNotFound(false);
    setError(null);
    void getFreshIdToken(false)
      .then((token) => {
        if (!token) throw new Error('Sign in to view this order.');
        return fetchCustomerOrderById(token, orderId);
      })
      .then((found) => {
        if (!active) return;
        if (!found) {
          setNotFound(true);
          setOrder(null);
        } else {
          setOrder(found);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load order details.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user, orderId, getFreshIdToken]);

  if (!authReady) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Loading order details…
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-xl border border-[#E2DDD3] bg-white p-8 text-center sm:p-12">
          <Package className="mx-auto h-7 w-7 text-[#B89563]" />
          <h1 className="font-display mt-4 text-3xl font-medium text-[#172B3A]">
            Sign in to view order details
          </h1>
          <Link
            to="/login"
            state={{ from: `/orders/${orderId}` }}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#172B3A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#10202C]"
          >
            Sign In
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-12 lg:py-16">
      <Link
        to="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6066] hover:text-[#172B3A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Orders
      </Link>

      {error && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 border border-[#D4B3B0] bg-[#FDF8F7] p-4 text-sm text-[#7A2E2A]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div className="mt-6 border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Loading order record…
        </div>
      ) : notFound || !order ? (
        <div className="mt-6 border border-[#E2DDD3] bg-white p-10 text-center">
          <h1 className="font-display text-2xl font-medium text-[#172B3A]">Order not found</h1>
          <p className="mt-2 text-sm text-[#5B6066]">
            This order record could not be found or is not associated with your account.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
                Order Record
              </p>
              <h1 className="font-mono-tabular mt-2 text-2xl font-semibold text-[#172B3A] sm:text-3xl">
                {order.orderNumber}
              </h1>
              <p className="mt-1 text-xs text-[#5B6066]">
                Created {new Date(order.createdAt).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="flex flex-wrap gap-6 text-right">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#777777]">Order Status</p>
                <p className="mt-0.5 text-sm font-semibold capitalize text-[#172B3A]">
                  {formatStatusLabel(order.orderStatus)}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#777777]">Payment Status</p>
                <p className="mt-0.5 text-sm font-semibold capitalize text-[#263D32]">
                  {formatStatusLabel(order.paymentStatus)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Immutable items snapshot */}
            <div className="border border-[#E2DDD3] bg-white p-6 lg:col-span-8">
              <h2 className="font-display text-2xl font-medium text-[#172B3A]">
                Items Snapshot
              </h2>
              <div className="mt-4 divide-y divide-[#E2DDD3]">
                {order.items.map((line, idx) => (
                  <div
                    key={`${line.productId}-${idx}`}
                    className="flex items-start justify-between gap-4 py-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#172B3A]">{line.productName}</p>
                      <p className="font-mono-tabular mt-0.5 text-xs text-[#777777]">
                        SKU: {line.sku} · Qty {line.quantity} × {formatInrAmount(line.unitPrice)}
                      </p>
                    </div>
                    <p className="font-mono-tabular text-sm font-semibold text-[#172B3A]">
                      {formatInrAmount(line.lineTotal)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals + Shipping Snapshot */}
            <div className="space-y-6 lg:col-span-4">
              <div className="border border-[#E2DDD3] bg-white p-6">
                <h2 className="font-display text-xl font-medium text-[#172B3A]">
                  Order Totals
                </h2>
                <dl className="mt-4 space-y-2.5 border-t border-[#E2DDD3] pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#5B6066]">Subtotal</dt>
                    <dd className="font-mono-tabular text-[#172B3A]">
                      {formatInrAmount(order.subtotal)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5B6066]">Tax</dt>
                    <dd className="font-mono-tabular text-[#172B3A]">
                      {formatInrAmount(order.tax)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5B6066]">Shipping</dt>
                    <dd className="font-mono-tabular text-[#172B3A]">
                      {formatInrAmount(order.shipping)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#E2DDD3] pt-2.5 font-semibold">
                    <dt className="text-[#172B3A]">Total ({order.currency})</dt>
                    <dd className="font-mono-tabular text-[#172B3A]">
                      {formatInrAmount(order.total)}
                    </dd>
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
                  {order.shippingAddressSnapshot.landmark && (
                    <p>Landmark: {order.shippingAddressSnapshot.landmark}</p>
                  )}
                  <p>
                    {order.shippingAddressSnapshot.city}, {order.shippingAddressSnapshot.state} —{' '}
                    <span className="font-mono-tabular font-medium text-[#172B3A]">
                      {order.shippingAddressSnapshot.pincode}
                    </span>
                    , India
                  </p>
                  <p className="font-mono-tabular">+91 {order.shippingAddressSnapshot.phone}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
