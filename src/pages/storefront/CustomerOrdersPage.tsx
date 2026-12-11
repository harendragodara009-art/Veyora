import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, ArrowRight, AlertCircle } from 'lucide-react';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import type { CustomerOrderView } from '../../schemas/commerce.schema';
import { fetchCustomerOrders } from '../../services/commerceApi';

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

export function CustomerOrdersPage() {
  usePageSeo({
    title: 'My Orders — VEYORA',
    description: 'View your VEYORA order history and inspect order status and item snapshots.',
    canonicalPath: '/orders',
  });

  const { user, authReady, getFreshIdToken } = useAuth();
  const [orders, setOrders] = useState<CustomerOrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    setLoading(true);
    setError(null);
    void getFreshIdToken(false)
      .then((token) => {
        if (!token) throw new Error('Sign in to view your orders.');
        return fetchCustomerOrders(token);
      })
      .then((list) => {
        if (active) setOrders(list);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load your orders right now.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user, getFreshIdToken]);

  if (!authReady) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Loading order history…
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-xl border border-[#E2DDD3] bg-white p-8 text-center sm:p-12">
          <Package className="mx-auto h-7 w-7 text-[#B89563]" />
          <p className="mt-4 text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
            Order History
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium text-[#172B3A]">
            Sign in to view your orders
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5B6066]">
            Orders are strictly private to your authenticated customer account.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/login"
              state={{ from: '/orders' }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#172B3A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#10202C]"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              state={{ from: '/orders' }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] border border-[#172B3A] px-6 py-2.5 text-sm font-medium text-[#172B3A] hover:bg-[#172B3A] hover:text-white"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-12 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
            Customer Records
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium text-[#172B3A] sm:text-4xl">
            My Orders
          </h1>
          <p className="mt-1 text-sm text-[#5B6066]">
            Verified orders associated with your account appear here once checkout payment processing is enabled.
          </p>
        </div>
        <Link
          to="/account"
          className="text-xs font-medium text-[#172B3A] underline underline-offset-4 hover:text-[#263D32]"
        >
          Back to Account
        </Link>
      </div>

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
        <div className="mt-8 border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Fetching your orders…
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-8 border border-[#E2DDD3] bg-white p-10 text-center">
          <Package className="mx-auto h-7 w-7 text-[#B89563]" />
          <h2 className="font-display mt-4 text-2xl font-medium text-[#172B3A]">
            No orders placed yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#5B6066]">
            You do not have any recorded orders yet. You can prepare your shopping bag and Indian delivery addresses in advance.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/shop"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#172B3A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#10202C]"
            >
              Explore Catalogue
            </Link>
            <Link
              to="/cart"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] border border-[#E2DDD3] bg-white px-6 py-2.5 text-sm font-medium text-[#172B3A] hover:border-[#172B3A]"
            >
              View Shopping Bag
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              to={`/orders/${order.id}`}
              className="block border border-[#E2DDD3] bg-white p-6 transition-colors hover:border-[#172B3A]"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono-tabular text-sm font-semibold text-[#172B3A]">
                    {order.orderNumber}
                  </p>
                  <p className="mt-1 text-xs text-[#5B6066]">
                    Placed on{' '}
                    {new Date(order.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}{' '}
                    · {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-6">
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-wider text-[#777777]">Order Status</p>
                    <p className="mt-0.5 text-xs font-semibold capitalize text-[#172B3A]">
                      {formatStatusLabel(order.orderStatus)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-wider text-[#777777]">Payment</p>
                    <p className="mt-0.5 text-xs font-semibold capitalize text-[#263D32]">
                      {formatStatusLabel(order.paymentStatus)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-wider text-[#777777]">Total</p>
                    <p className="font-mono-tabular mt-0.5 text-sm font-semibold text-[#172B3A]">
                      {formatInrAmount(order.total)}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#5B6066]" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
