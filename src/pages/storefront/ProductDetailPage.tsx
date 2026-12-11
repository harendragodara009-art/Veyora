import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw, ShoppingBag, Heart, Minus, Plus, Check } from 'lucide-react';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useCustomerCommerce } from '../../context/CustomerCommerceContext';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import { trackStorefrontEvent } from '../../lib/analytics';
import { MAX_CART_ITEM_QTY } from '../../schemas/commerce.schema';
import {
  fetchPublicProductBySlug,
  type PublicProductDetailResponse,
} from '../../services/catalogueApi';
import { fetchPublicProductAvailability } from '../../services/inventoryApi';
import type { CustomerAvailabilityView } from '../../schemas/inventory.schema';
import { SafeCatalogueImage } from '../../components/catalogue/SafeCatalogueImage';
import { ProductCard } from '../../components/catalogue/ProductCard';
import { Button, buttonVariants } from '../../components/ui/button';
import { cn } from '../../lib/utils';

export function ProductDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { config } = useStorefrontConfig();
  const { user } = useAuth();
  const { addToCart, toggleWishlist, isInWishlist, mutatingProductId } = useCustomerCommerce();

  const [detail, setDetail] = useState<PublicProductDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [requiresSignIn, setRequiresSignIn] = useState(false);
  const [liveAvailability, setLiveAvailability] = useState<CustomerAvailabilityView | null>(null);

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    setError(null);
    setActiveImageIndex(0);
    setSelectedVariantId(null);

    try {
      const result = await fetchPublicProductBySlug(slug);
      if (!result) {
        setDetail(null);
        setLiveAvailability(null);
        setNotFound(true);
      } else {
        setDetail(result);
        if (result.product.variants.length > 0) {
          setSelectedVariantId(result.product.variants[0].id);
        }
        fetchPublicProductAvailability(result.product.id)
          .then((avail) => setLiveAvailability(avail))
          .catch(() => setLiveAvailability(null));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load product details right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  const product = detail?.product ?? null;

  useEffect(() => {
    if (!product) return;
    trackStorefrontEvent('view_item', {
      productId: product.id,
      sku: product.sku,
      categorySlug: detail?.category?.slug,
      currency: 'INR',
      value: product.sellingPrice,
    });
  }, [product, detail?.category?.slug]);

  const allImages = useMemo(() => {
    if (!product) return [];
    return Array.from(new Set([...product.imageUrls, ...product.galleryImageUrls]));
  }, [product]);

  const activeVariant = useMemo(() => {
    if (!product || !selectedVariantId) return null;
    return product.variants.find((v) => v.id === selectedVariantId) ?? null;
  }, [product, selectedVariantId]);

  usePageSeo({
    title: product
      ? product.seoTitle || `${product.name} · ${config.brand.name}`
      : notFound
        ? `Product Unavailable · ${config.brand.name}`
        : `Product · ${config.brand.name}`,
    description: product
      ? product.seoDescription || product.shortDescription
      : config.seo.defaultDescription,
    canonicalPath: `/products/${slug}`,
  });

  if (loading) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="aspect-[3/4] animate-pulse bg-[#EAE5DC]" />
          </div>
          <div className="space-y-4 lg:col-span-5">
            <div className="h-4 w-32 animate-pulse bg-[#EAE5DC]" />
            <div className="h-10 w-4/5 animate-pulse bg-[#EAE5DC]" />
            <div className="h-6 w-28 animate-pulse bg-[#EAE5DC]" />
            <div className="h-24 w-full animate-pulse bg-[#EAE5DC]" />
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <div role="alert" className="border border-[#8C2D2D] bg-white p-8 text-center">
          <p className="font-mono-tabular text-xs text-[#8C2D2D]">Catalogue Error</p>
          <h1 className="mt-3 font-display text-3xl font-medium text-[#172B3A]">
            Unable to Load Product
          </h1>
          <p className="mt-3 text-sm text-[#5B6066]">{error}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button type="button" variant="primary" onClick={() => void loadProduct()}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
            <Link to="/shop" className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}>
              Back to Shop
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (notFound || !product) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6 lg:px-8">
        <p className="font-mono-tabular text-xs text-[#9E7C4C]">404 · Product Unavailable</p>
        <h1 className="mt-3 font-display text-4xl font-medium text-[#172B3A] sm:text-5xl">
          Piece Not Found
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[#5B6066]">
          The product <span className="font-mono-tabular text-[#172B3A]">{slug}</span> does not
          exist or is not currently published in the VEYORA storefront catalogue.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/shop" className={cn(buttonVariants({ variant: 'primary', size: 'md' }))}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Browse Published Catalogue
          </Link>
          <Link to="/search" className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}>
            Search Catalogue
          </Link>
        </div>
      </section>
    );
  }

  const displayedPrice =
    activeVariant && typeof activeVariant.priceOverride === 'number'
      ? activeVariant.priceOverride
      : product.sellingPrice;
  const displayedCompareAt =
    typeof product.compareAtPrice === 'number' && product.compareAtPrice > displayedPrice
      ? product.compareAtPrice
      : null;
  const displayedSku = activeVariant ? activeVariant.sku : product.sku;
  const legacyAvailability =
    activeVariant && activeVariant.availability !== 'unspecified'
      ? activeVariant.availability
      : product.availability;

  const isUnavailable =
    liveAvailability?.state === 'unavailable' ||
    ((!liveAvailability || liveAvailability.state === 'tracking_disabled') &&
      legacyAvailability === 'out_of_stock');

  let availabilityText: string | null = null;
  let availabilityToneClass = 'text-[#5B6066]';

  if (liveAvailability) {
    if (liveAvailability.state === 'available') {
      availabilityText = 'Available';
      availabilityToneClass = 'font-medium text-[#263D32]';
    } else if (liveAvailability.state === 'unavailable') {
      availabilityText = 'Currently unavailable';
      availabilityToneClass = 'font-medium text-[#8C2D2D]';
    } else if (liveAvailability.state === 'confirming') {
      availabilityText = 'Availability being confirmed';
      availabilityToneClass = 'font-medium text-[#8A6B3F]';
    } else if (liveAvailability.state === 'tracking_disabled') {
      if (legacyAvailability === 'out_of_stock') {
        availabilityText = 'Currently unavailable';
        availabilityToneClass = 'font-medium text-[#8C2D2D]';
      } else {
        availabilityText = 'Availability being confirmed';
        availabilityToneClass = 'font-medium text-[#8A6B3F]';
      }
    }
  } else if (legacyAvailability === 'out_of_stock') {
    availabilityText = 'Currently unavailable';
    availabilityToneClass = 'font-medium text-[#8C2D2D]';
  } else {
    availabilityText = 'Availability being confirmed';
    availabilityToneClass = 'font-medium text-[#8A6B3F]';
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#5B6066]">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link to="/" className="hover:text-[#172B3A] hover:underline">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link to="/shop" className="hover:text-[#172B3A] hover:underline">
              Shop
            </Link>
          </li>
          {detail?.category && (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  to={`/category/${detail.category.slug}`}
                  className="hover:text-[#172B3A] hover:underline"
                >
                  {detail.category.name}
                </Link>
              </li>
            </>
          )}
          {detail?.subcategory && (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  to={`/category/${detail.subcategory.slug}`}
                  className="hover:text-[#172B3A] hover:underline"
                >
                  {detail.subcategory.name}
                </Link>
              </li>
            </>
          )}
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-medium text-[#172B3A]">
            {product.name}
          </li>
        </ol>
      </nav>

      {/* Main Two-Column Product Showcase */}
      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left: Primary Image + Gallery */}
        <div className="space-y-4 lg:col-span-7 lg:sticky lg:top-24">
          <div className="border border-[#E2DDD3] bg-white">
            <SafeCatalogueImage
              src={allImages[activeImageIndex] ?? ''}
              alt={`${product.name} — view ${activeImageIndex + 1}`}
              aspectClassName="aspect-[4/5]"
              fallbackLabel={product.name}
              eager
            />
          </div>

          {allImages.length > 1 && (
            <div
              role="group"
              aria-label="Product image gallery thumbnails"
              className="grid grid-cols-4 gap-3 sm:grid-cols-6"
            >
              {allImages.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`View image ${idx + 1} of ${allImages.length}`}
                  aria-pressed={activeImageIndex === idx}
                  className={cn(
                    'overflow-hidden border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172B3A]',
                    activeImageIndex === idx
                      ? 'border-[#172B3A]'
                      : 'border-[#E2DDD3] hover:border-[#B89563]',
                  )}
                >
                  <SafeCatalogueImage
                    src={imgUrl}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    aspectClassName="aspect-square"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Product Information Module */}
        <div className="border border-[#E2DDD3] bg-white p-6 sm:p-8 lg:col-span-5 lg:sticky lg:top-24">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B6066]">
            {detail?.category && <span>{detail.category.name}</span>}
            {detail?.subcategory && (
              <>
                <span aria-hidden="true">·</span>
                <span>{detail.subcategory.name}</span>
              </>
            )}
            {product.brand && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#172B3A]">{product.brand}</span>
              </>
            )}
          </div>

          <h1 className="mt-3 font-display text-3xl font-medium leading-tight text-[#172B3A] sm:text-4xl text-balance">
            {product.name}
          </h1>

          {/* Price Row */}
          <div className="mt-5 flex flex-wrap items-baseline gap-3 border-b border-[#E2DDD3] pb-5">
            <span className="font-mono-tabular text-2xl font-medium text-[#172B3A]">
              {formatInrAmount(displayedPrice)}
            </span>
            {displayedCompareAt !== null && (
              <span className="font-mono-tabular text-base text-[#777777] line-through">
                {formatInrAmount(displayedCompareAt)}
              </span>
            )}
            <span className="text-xs text-[#5B6066]">Inclusive of applicable taxes · {product.currency}</span>
          </div>

          {/* SKU & Customer-Safe Availability State (never exposes internal stock counts) */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6066]">
            <span>
              SKU: <span className="font-mono-tabular text-[#172B3A]">{displayedSku}</span>
            </span>
            {availabilityText && (
              <span className={availabilityToneClass}>{availabilityText}</span>
            )}
          </div>

          <p className="mt-5 text-sm leading-relaxed text-[#202326]">
            {product.shortDescription}
          </p>

          {/* Variant Selector (rendered ONLY when real variants exist) */}
          {product.variants.length > 0 && (
            <div className="mt-6 border-t border-[#E2DDD3] pt-5">
              <p className="text-xs font-semibold text-[#172B3A]">
                {activeVariant?.optionName ?? 'Select Option'}
                {activeVariant ? `: ${activeVariant.optionValue}` : ''}
              </p>
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Product variants">
                {product.variants.map((variant) => {
                  const isSelected = variant.id === selectedVariantId;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      aria-pressed={isSelected}
                      className={cn(
                        'min-h-[42px] border px-4 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                        isSelected
                          ? 'border-[#172B3A] bg-[#172B3A] text-white'
                          : 'border-[#CCC4B6] bg-white text-[#172B3A] hover:border-[#172B3A]',
                      )}
                    >
                      {variant.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Persistent Shopping Bag & Wishlist Actions */}
          <div className="mt-6 space-y-3 border-t border-[#E2DDD3] pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center border border-[#CCC4B6] bg-white">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1 || isUnavailable}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-11 w-10 items-center justify-center text-[#172B3A] hover:bg-[#F6F4EF] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono-tabular flex h-11 min-w-[44px] items-center justify-center border-x border-[#E2DDD3] px-3 text-sm font-medium text-[#172B3A]">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={quantity >= MAX_CART_ITEM_QTY || isUnavailable}
                  onClick={() => setQuantity((q) => Math.min(MAX_CART_ITEM_QTY, q + 1))}
                  className="flex h-11 w-10 items-center justify-center text-[#172B3A] hover:bg-[#F6F4EF] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <Button
                type="button"
                variant="primary"
                size="md"
                className="flex-1"
                disabled={isUnavailable || mutatingProductId === product.id}
                onClick={async () => {
                  setActionMessage(null);
                  setRequiresSignIn(false);
                  const res = await addToCart(product.id, quantity);
                  if (res.requiresAuth) {
                    setRequiresSignIn(true);
                  } else if (res.message) {
                    setActionMessage(res.message);
                  }
                }}
              >
                <ShoppingBag className="h-4 w-4" />
                {isUnavailable ? 'Currently Unavailable' : 'Add to Shopping Bag'}
              </Button>
            </div>

            <Button
              type="button"
              variant="subtle"
              size="md"
              className="w-full"
              disabled={mutatingProductId === product.id}
              onClick={async () => {
                setActionMessage(null);
                setRequiresSignIn(false);
                const res = await toggleWishlist(product.id);
                if (res.requiresAuth) {
                  setRequiresSignIn(true);
                } else if (res.message) {
                  setActionMessage(res.message);
                }
              }}
            >
              <Heart
                className="h-4 w-4"
                fill={isInWishlist(product.id) ? '#172B3A' : 'none'}
              />
              {isInWishlist(product.id) ? 'Saved in Wishlist' : 'Save to Wishlist'}
            </Button>

            {actionMessage && (
              <div className="flex items-center justify-between border border-[#C5D5CB] bg-[#F4F8F5] px-3.5 py-2.5 text-xs text-[#263D32]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5" />
                  {actionMessage}
                </span>
                <Link to="/cart" className="font-medium underline underline-offset-4">
                  View Bag &rarr;
                </Link>
              </div>
            )}

            {requiresSignIn && !user && (
              <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-3.5 text-xs text-[#202326]">
                <p className="font-medium text-[#172B3A]">Sign in to save your selection</p>
                <p className="mt-1 text-[#5B6066]">
                  Your shopping bag and wishlist are stored securely in your VEYORA customer account.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-3">
                  <Link
                    to="/login"
                    state={{ from: `/products/${product.slug}` }}
                    className="font-medium text-[#172B3A] underline underline-offset-4"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    state={{ from: `/products/${product.slug}` }}
                    className="font-medium text-[#263D32] underline underline-offset-4"
                  >
                    Create Account
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Full Description */}
          <div className="mt-6 border-t border-[#E2DDD3] pt-6">
            <h2 className="text-xs font-semibold tracking-wider text-[#9E7C4C]">Details</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#202326]">
              {product.fullDescription}
            </p>
          </div>

          {/* Structured Product Attributes */}
          {product.attributes.length > 0 && (
            <div className="mt-6 border-t border-[#E2DDD3] pt-6">
              <h2 className="text-xs font-semibold tracking-wider text-[#9E7C4C]">
                Specifications
              </h2>
              <dl className="mt-3 divide-y divide-[#E2DDD3] border-y border-[#E2DDD3] text-xs">
                {product.attributes.map((attr, idx) => (
                  <div key={`${attr.key}-${idx}`} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#5B6066]">{attr.key}</dt>
                    <dd className="text-right font-medium text-[#172B3A]">{attr.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Related Published Products (rendered ONLY when real matching published products exist) */}
      {detail && detail.relatedProducts.length > 0 && (
        <div className="mt-16 border-t border-[#E2DDD3] pt-12">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="font-mono-tabular text-xs text-[#9E7C4C]">From the Same Department</p>
              <h2 className="mt-1.5 font-display text-3xl font-medium text-[#172B3A]">
                Related Pieces
              </h2>
            </div>
            {detail.category && (
              <Link
                to={`/category/${detail.category.slug}`}
                className="text-xs font-medium text-[#172B3A] underline-offset-4 hover:underline"
              >
                View All in {detail.category.name}
              </Link>
            )}
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {detail.relatedProducts.map((related) => (
              <ProductCard
                key={related.id}
                product={related}
                categoryName={detail.category?.name}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
