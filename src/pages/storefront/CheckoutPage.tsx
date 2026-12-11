import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Clock,
  Lock,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';
import { AddressBookPanel } from '../../components/commerce/AddressBookPanel';
import { Button } from '../../components/ui/button';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useCustomerCommerce } from '../../context/CustomerCommerceContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import { trackStorefrontEvent } from '../../lib/analytics';
import {
  isQuoteExpired,
  type AddressRecord,
  type CheckoutQuote,
  type PaymentPublicConfig,
} from '../../schemas/commerce.schema';
import { fetchPaymentPublicConfig, requestCheckoutQuote } from '../../services/commerceApi';

export function CheckoutPage() {
  usePageSeo({
    title: 'Checkout Preparation — VEYORA',
    description: 'Review your shopping bag, select an Indian shipping address, and generate a server-verified checkout quote.',
    canonicalPath: '/checkout',
  });

  const { user, authReady, getFreshIdToken } = useAuth();
  const { cartItems, cartCount, hasUnavailableCartItems } = useCustomerCommerce();

  const [selectedAddress, setSelectedAddress] = useState<AddressRecord | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentPublicConfig | null>(null);
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchPaymentPublicConfig()
      .then((cfg) => {
        if (active) setPaymentConfig(cfg);
      })
      .catch(() => {
        // Non-blocking; quote response also includes paymentConfig
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user && cartCount > 0) {
      trackStorefrontEvent('begin_checkout', {
        currency: 'INR',
        itemCount: cartCount,
      });
    }
  }, [user, cartCount]);

  const handleAddressesLoaded = useCallback((list: AddressRecord[]) => {
    setSelectedAddress((prev) => {
      if (prev && list.some((a) => a.id === prev.id)) {
        return list.find((a) => a.id === prev.id) ?? null;
      }
      return list.find((a) => a.isDefault) ?? list[0] ?? null;
    });
  }, []);

  const handleRequestQuote = async () => {
    setQuoteError(null);
    setQuoteLoading(true);
    try {
      const idToken = await getFreshIdToken(false);
      if (!idToken) {
        throw new Error('Sign in to generate a server-verified checkout quote.');
      }
      const nextQuote = await requestCheckoutQuote(idToken, selectedAddress?.id);
      setQuote(nextQuote);
      setPaymentConfig(nextQuote.paymentConfig);
    } catch (err) {
      setQuoteError(
        err instanceof Error ? err.message : 'Unable to generate a server checkout quote.',
      );
    } finally {
      setQuoteLoading(false);
    }
  };

  if (!authReady) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Preparing checkout workspace…
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-xl border border-[#E2DDD3] bg-white p-8 text-center sm:p-12">
          <Lock className="mx-auto h-7 w-7 text-[#B89563]" />
          <p className="mt-4 text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
            Checkout Preparation
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium text-[#172B3A]">
            Sign in to prepare your checkout
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5B6066]">
            Checkout quotes are calculated on the server from your authenticated account’s shopping bag and saved Indian delivery address.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/login"
              state={{ from: '/checkout' }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#172B3A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#10202C]"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              state={{ from: '/checkout' }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] border border-[#172B3A] px-6 py-2.5 text-sm font-medium text-[#172B3A] hover:bg-[#172B3A] hover:text-white"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const quoteExpired = quote ? isQuoteExpired(quote) : false;

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-12 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div>
          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6066] hover:text-[#172B3A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Shopping Bag
          </Link>
          <h1 className="font-display mt-2 text-3xl font-medium text-[#172B3A] sm:text-4xl">
            Checkout Preparation
          </h1>
          <p className="mt-1 text-sm text-[#5B6066]">
            Review your items, confirm an Indian delivery address, and request a server-authoritative checkout quote.
          </p>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left column: Bag Review + Address Selection */}
        <div className="space-y-8 lg:col-span-7">
          {/* Step 1: Bag review */}
          <div className="border border-[#E2DDD3] bg-white p-6">
            <div className="flex items-center justify-between border-b border-[#E2DDD3] pb-3">
              <h2 className="font-display text-2xl font-medium text-[#172B3A]">
                1. Bag Review
              </h2>
              <Link to="/cart" className="text-xs font-medium text-[#172B3A] underline underline-offset-4">
                Edit Bag
              </Link>
            </div>

            {cartItems.length === 0 ? (
              <div className="py-6 text-sm text-[#5B6066]">
                Your shopping bag is currently empty.{' '}
                <Link to="/shop" className="font-medium text-[#172B3A] underline">
                  Browse the catalogue
                </Link>{' '}
                before requesting a checkout quote.
              </div>
            ) : (
              <ul className="divide-y divide-[#E2DDD3]">
                {cartItems.map((item) => (
                  <li key={item.productId} className="flex items-start justify-between gap-4 py-4">
                    <div>
                      <p className="text-sm font-medium text-[#172B3A]">
                        {item.product?.name ?? `Unavailable item (${item.productId})`}
                      </p>
                      <p className="font-mono-tabular mt-0.5 text-xs text-[#777777]">
                        Qty {item.qty}
                        {item.product ? ` · SKU ${item.product.sku}` : ''}
                      </p>
                      {!item.available && item.unavailableReason && (
                        <p className="mt-1 text-xs text-[#7A2E2A]">{item.unavailableReason}</p>
                      )}
                    </div>
                    <p className="font-mono-tabular text-sm font-medium text-[#172B3A]">
                      {item.lineSubtotal !== null ? formatInrAmount(item.lineSubtotal) : '—'}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            {hasUnavailableCartItems && (
              <div className="mt-4 flex items-start gap-2.5 border border-[#DFC9A4] bg-[#FBF7F0] p-3.5 text-xs text-[#6A4E23]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>Remove unavailable items from your bag before checkout can be completed.</p>
              </div>
            )}
          </div>

          {/* Step 2: Indian Shipping Address */}
          <div className="border border-[#E2DDD3] bg-white p-6">
            <p className="mb-3 text-xs font-medium tracking-[0.14em] uppercase text-[#B89563]">
              Step 2
            </p>
            <AddressBookPanel
              selectable
              selectedAddressId={selectedAddress?.id ?? null}
              onSelectAddress={(addr) => {
                setSelectedAddress(addr);
                setQuote(null);
              }}
              onAddressesLoaded={handleAddressesLoaded}
            />
          </div>
        </div>

        {/* Right column: Server Quote & Payment Status */}
        <div className="space-y-6 lg:col-span-5">
          <div className="border border-[#E2DDD3] bg-white p-6">
            <div className="flex items-center gap-2 text-xs font-medium tracking-[0.14em] uppercase text-[#B89563]">
              <ShieldCheck className="h-4 w-4 text-[#263D32]" />
              <span>3. Server-Verified Quote</span>
            </div>
            <h2 className="font-display mt-2 text-2xl font-medium text-[#172B3A]">
              Order Summary &amp; Quote
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
              Prices are never trusted from the browser. Request a fresh server quote to recalculate line totals directly from live published catalogue documents.
            </p>

            {quoteError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 border border-[#D4B3B0] bg-[#FDF8F7] p-3.5 text-xs text-[#7A2E2A]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{quoteError}</p>
              </div>
            )}

            <Button
              variant="primary"
              size="lg"
              className="mt-5 w-full"
              disabled={quoteLoading || cartItems.length === 0}
              onClick={() => void handleRequestQuote()}
            >
              <RefreshCw className={`h-4 w-4 ${quoteLoading ? 'animate-spin' : ''}`} />
              {quoteLoading
                ? 'Calculating Server Quote…'
                : quote
                  ? 'Refresh Server Quote'
                  : 'Generate Server Checkout Quote'}
            </Button>

            {quote && (
              <div className="mt-6 space-y-4 border-t border-[#E2DDD3] pt-5">
                <div className="flex items-center justify-between text-xs text-[#5B6066]">
                  <span className="font-mono-tabular">Quote: {quote.quoteId}</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular">
                    <Clock className="h-3.5 w-3.5" />
                    {quoteExpired
                      ? 'Expired'
                      : `Valid until ${new Date(quote.expiresAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`}
                  </span>
                </div>

                <dl className="space-y-2.5 border-y border-[#E2DDD3] py-4 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-[#5B6066]">Server Subtotal</dt>
                    <dd className="font-mono-tabular font-medium text-[#172B3A]">
                      {formatInrAmount(quote.subtotal)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#5B6066]">Tax</dt>
                    <dd className="font-mono-tabular text-[#172B3A]">
                      {quote.tax !== null ? formatInrAmount(quote.tax) : 'Not configured'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#5B6066]">Shipping</dt>
                    <dd className="font-mono-tabular text-[#172B3A]">
                      {quote.shipping !== null ? formatInrAmount(quote.shipping) : 'Not configured'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E2DDD3] pt-2.5 font-semibold">
                    <dt className="text-[#172B3A]">Server Total</dt>
                    <dd className="font-mono-tabular text-[#172B3A]">
                      {quote.total !== null ? formatInrAmount(quote.total) : 'Pending tax & shipping config'}
                    </dd>
                  </div>
                </dl>

                {quote.blockingReasons.length > 0 && (
                  <div className="space-y-1.5 border border-[#DFC9A4] bg-[#FBF7F0] p-4 text-xs text-[#6A4E23]">
                    <p className="font-semibold">Checkout notices:</p>
                    <ul className="list-disc space-y-1 pl-4">
                      {quote.blockingReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-xs leading-relaxed text-[#777777]">{quote.disclaimer}</p>
              </div>
            )}
          </div>

          {/* Step 4: Honest Payment Gateway Status */}
          <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-6">
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#5B6066]">
              4. Payment Integration Status
            </p>
            <h3 className="font-display mt-1.5 text-xl font-medium text-[#172B3A]">
              {paymentConfig?.testModeEnabled
                ? 'Razorpay Test Sandbox Configured (Live Disabled)'
                : 'Online Payments Currently Disabled'}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
              {paymentConfig?.statusMessage ??
                'Online payments are disabled by default (PAYMENT_MODE=disabled). Checkout quote preparation operates normally without Razorpay credentials.'}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[#E2DDD3] pt-4 text-xs">
              <div>
                <dt className="text-[#777777]">Provider Architecture</dt>
                <dd className="mt-0.5 font-medium uppercase text-[#172B3A]">
                  {paymentConfig?.provider ?? 'razorpay'}
                </dd>
              </div>
              <div>
                <dt className="text-[#777777]">Payment Mode</dt>
                <dd className="mt-0.5 font-mono-tabular font-medium uppercase text-[#172B3A]">
                  {paymentConfig?.paymentMode ?? 'disabled'}
                </dd>
              </div>
              <div>
                <dt className="text-[#777777]">Live Payments</dt>
                <dd className="mt-0.5 font-medium text-[#7A2E2A]">Disabled</dd>
              </div>
              <div>
                <dt className="text-[#777777]">Cash on Delivery</dt>
                <dd className="mt-0.5 font-medium text-[#7A2E2A]">Disabled</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-[#777777]">
              No payment is collected and no placeholder order is created until verified payment credentials, tax rules, and shipping rules are explicitly activated.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
