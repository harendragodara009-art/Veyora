import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  AlertTriangle,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { SafeCatalogueImage } from '../../components/catalogue/SafeCatalogueImage';
import { Button } from '../../components/ui/button';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useCustomerCommerce } from '../../context/CustomerCommerceContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import { MAX_CART_ITEM_QTY } from '../../schemas/commerce.schema';

export function CartPage() {
  usePageSeo({
    title: 'Shopping Bag — VEYORA',
    description: 'Review your persistent VEYORA shopping bag, update item quantities, and proceed to server-verified checkout preparation.',
    canonicalPath: '/cart',
  });

  const { user, authReady } = useAuth();
  const {
    cartItems,
    cartCount,
    estimatedSubtotal,
    hasUnavailableCartItems,
    loading,
    mutatingProductId,
    error,
    updateCartQty,
    removeFromCart,
    clearCart,
  } = useCustomerCommerce();
  const navigate = useNavigate();

  if (!authReady) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Loading your shopping bag…
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-xl border border-[#E2DDD3] bg-white p-8 text-center sm:p-12">
          <ShoppingBag className="mx-auto h-7 w-7 text-[#B89563]" />
          <p className="mt-4 text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
            Persistent Shopping Bag
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium text-[#172B3A]">
            Sign in to view your shopping bag
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5B6066]">
            Your VEYORA bag is saved securely to your customer account so your selections stay synchronized and validated against live catalogue pricing.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/login"
              state={{ from: '/cart' }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#172B3A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#10202C]"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              state={{ from: '/cart' }}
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
            Your Selection
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium text-[#172B3A] sm:text-4xl">
            Shopping Bag
          </h1>
          <p className="mt-1 text-sm text-[#5B6066]">
            {cartCount === 0
              ? 'No items currently saved in your bag.'
              : `${cartCount} ${cartCount === 1 ? 'unit' : 'units'} saved to your account.`}
          </p>
        </div>

        {cartItems.length > 0 && (
          <Button
            variant="subtle"
            size="sm"
            disabled={loading || Boolean(mutatingProductId)}
            onClick={() => void clearCart()}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Bag
          </Button>
        )}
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

      {hasUnavailableCartItems && (
        <div
          role="status"
          className="mt-6 flex items-start gap-3 border border-[#DFC9A4] bg-[#FBF7F0] p-4 text-sm text-[#6A4E23]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            One or more items in your bag are currently unavailable or unpublished. Remove unavailable pieces before proceeding to checkout preparation.
          </p>
        </div>
      )}

      {loading && cartItems.length === 0 ? (
        <div className="mt-8 border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Synchronizing your shopping bag with live catalogue pricing…
        </div>
      ) : cartItems.length === 0 ? (
        <div className="mt-8 border border-[#E2DDD3] bg-white p-10 text-center">
          <ShoppingBag className="mx-auto h-7 w-7 text-[#B89563]" />
          <h2 className="font-display mt-4 text-2xl font-medium text-[#172B3A]">
            Your shopping bag is empty
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#5B6066]">
            Explore VEYORA’s curated catalogue and add pieces you would like to review at checkout.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/shop"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#172B3A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#10202C]"
            >
              Browse Catalogue
            </Link>
            <Link
              to="/wishlist"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] border border-[#E2DDD3] bg-white px-6 py-2.5 text-sm font-medium text-[#172B3A] hover:border-[#172B3A]"
            >
              View Wishlist
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Bag line items */}
          <div className="space-y-4 lg:col-span-8">
            {cartItems.map((item) => {
              const isBusy = mutatingProductId === item.productId;
              const imgUrl =
                item.product?.imageUrls[0] ?? item.product?.galleryImageUrls[0] ?? '';

              return (
                <article
                  key={item.productId}
                  className={`grid grid-cols-1 gap-5 border p-5 sm:grid-cols-12 ${
                    item.available
                      ? 'border-[#E2DDD3] bg-white'
                      : 'border-[#DFC9A4] bg-[#FDFBF7]'
                  }`}
                >
                  <div className="sm:col-span-3">
                    {item.product ? (
                      <Link to={`/products/${item.product.slug}`}>
                        <SafeCatalogueImage
                          src={imgUrl}
                          alt={item.product.name}
                          aspectClassName="aspect-[3/4]"
                          fallbackLabel={item.product.name}
                        />
                      </Link>
                    ) : (
                      <div className="flex aspect-[3/4] items-center justify-center border border-[#E2DDD3] bg-[#F6F4EF] p-4 text-center text-xs text-[#777777]">
                        Unavailable Piece
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col justify-between sm:col-span-9">
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          {item.product ? (
                            <Link
                              to={`/products/${item.product.slug}`}
                              className="text-base font-semibold text-[#172B3A] hover:underline underline-offset-4"
                            >
                              {item.product.name}
                            </Link>
                          ) : (
                            <p className="text-base font-semibold text-[#172B3A]">
                              Product ID: {item.productId}
                            </p>
                          )}
                          {item.product && (
                            <p className="mt-1 font-mono-tabular text-xs text-[#777777]">
                              SKU: {item.product.sku}
                            </p>
                          )}
                        </div>

                        <div className="text-right">
                          {item.product && item.lineSubtotal !== null ? (
                            <>
                              <p className="font-mono-tabular text-sm font-semibold text-[#172B3A]">
                                {formatInrAmount(item.lineSubtotal)}
                              </p>
                              <p className="font-mono-tabular text-xs text-[#777777]">
                                {formatInrAmount(item.product.sellingPrice)} each
                              </p>
                            </>
                          ) : (
                            <p className="text-xs font-medium text-[#7A2E2A]">Pricing unavailable</p>
                          )}
                        </div>
                      </div>

                      {!item.available && item.unavailableReason && (
                        <p className="mt-3 border border-[#DFC9A4] bg-[#FBF7F0] px-3 py-2 text-xs text-[#6A4E23]">
                          {item.unavailableReason}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2DDD3] pt-4">
                      <div className="inline-flex items-center border border-[#CCC4B6] bg-white">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          disabled={isBusy || item.qty <= 1 || !item.available}
                          onClick={() => void updateCartQty(item.productId, item.qty - 1)}
                          className="flex h-10 w-10 items-center justify-center text-[#172B3A] hover:bg-[#F6F4EF] disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span
                          aria-label={`Quantity ${item.qty}`}
                          className="font-mono-tabular flex h-10 min-w-[44px] items-center justify-center border-x border-[#E2DDD3] px-3 text-sm font-medium text-[#172B3A]"
                        >
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={isBusy || item.qty >= MAX_CART_ITEM_QTY || !item.available}
                          onClick={() => void updateCartQty(item.productId, item.qty + 1)}
                          className="flex h-10 w-10 items-center justify-center text-[#172B3A] hover:bg-[#F6F4EF] disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void removeFromCart(item.productId)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7A2E2A] hover:underline disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Bag Summary */}
          <aside className="lg:col-span-4">
            <div className="sticky top-28 border border-[#E2DDD3] bg-white p-6">
              <h2 className="font-display text-2xl font-medium text-[#172B3A]">
                Bag Summary
              </h2>

              <dl className="mt-5 space-y-3 border-t border-[#E2DDD3] pt-5 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-[#5B6066]">Estimated Subtotal</dt>
                  <dd className="font-mono-tabular font-semibold text-[#172B3A]">
                    {formatInrAmount(estimatedSubtotal)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-xs text-[#777777]">
                  <dt>Tax &amp; Shipping</dt>
                  <dd>Calculated on server at checkout</dd>
                </div>
              </dl>

              <p className="mt-4 border-t border-[#E2DDD3] pt-4 text-xs leading-relaxed text-[#777777]">
                Displayed bag totals are live catalogue estimates. Final payable pricing is always recalculated on the server during checkout preparation.
              </p>

              <Button
                variant="primary"
                size="lg"
                className="mt-6 w-full"
                disabled={hasUnavailableCartItems || cartItems.length === 0 || Boolean(mutatingProductId)}
                onClick={() => navigate('/checkout')}
              >
                Proceed to Checkout Preparation
                <ArrowRight className="h-4 w-4" />
              </Button>

              {hasUnavailableCartItems && (
                <p className="mt-2.5 text-xs text-[#7A2E2A]">
                  Remove unavailable items to continue to checkout.
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
