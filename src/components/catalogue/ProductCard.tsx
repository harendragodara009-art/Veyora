import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Check } from 'lucide-react';
import { formatInrAmount } from '../../config';
import { useCustomerCommerce } from '../../context/CustomerCommerceContext';
import type { PublicProduct } from '../../schemas/catalogue.schema';
import { SafeCatalogueImage } from './SafeCatalogueImage';

interface ProductCardProps {
  product: PublicProduct;
  categoryName?: string;
  subcategoryName?: string;
}

export function ProductCard({ product, categoryName, subcategoryName }: ProductCardProps) {
  const { addToCart, toggleWishlist, isInWishlist, mutatingProductId, getProductAvailability } =
    useCustomerCommerce();
  const [justAdded, setJustAdded] = useState(false);

  const primaryImage = product.imageUrls[0] ?? product.galleryImageUrls[0] ?? '';
  const hasValidCompareAt =
    typeof product.compareAtPrice === 'number' &&
    product.compareAtPrice > product.sellingPrice;

  const metaParts = [categoryName, subcategoryName, product.brand].filter(
    (part): part is string => Boolean(part && part.trim().length > 0),
  );

  const saved = isInWishlist(product.id);
  const isBusy = mutatingProductId === product.id;

  const invAvailability = getProductAvailability(product.id);
  const isUnavailable =
    invAvailability?.state === 'unavailable' ||
    ((!invAvailability || invAvailability.state === 'tracking_disabled') &&
      product.availability === 'out_of_stock');

  let availabilityLabel: string | null = null;
  let availabilityTone = 'text-[#5B6066]';

  if (invAvailability) {
    if (invAvailability.state === 'available') {
      availabilityLabel = 'Available';
      availabilityTone = 'text-[#263D32]';
    } else if (invAvailability.state === 'unavailable') {
      availabilityLabel = 'Currently unavailable';
      availabilityTone = 'text-[#8C2D2D]';
    } else if (invAvailability.state === 'confirming') {
      availabilityLabel = 'Availability being confirmed';
      availabilityTone = 'text-[#8A6B3F]';
    } else if (invAvailability.state === 'tracking_disabled') {
      if (product.availability === 'out_of_stock') {
        availabilityLabel = 'Currently unavailable';
        availabilityTone = 'text-[#8C2D2D]';
      } else {
        availabilityLabel = 'Availability being confirmed';
        availabilityTone = 'text-[#8A6B3F]';
      }
    }
  } else if (product.availability === 'out_of_stock') {
    availabilityLabel = 'Currently unavailable';
    availabilityTone = 'text-[#8C2D2D]';
  } else {
    availabilityLabel = 'Availability being confirmed';
    availabilityTone = 'text-[#8A6B3F]';
  }

  const handleQuickAdd = async () => {
    const res = await addToCart(product.id, 1);
    if (res.ok) {
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1800);
    }
  };

  return (
    <article className="group flex flex-col border border-[#E2DDD3] bg-white transition-transform duration-150 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="relative">
        <Link
          to={`/products/${product.slug}`}
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172B3A]"
        >
          <SafeCatalogueImage
            src={primaryImage}
            alt={product.name}
            aspectClassName="aspect-[3/4]"
            fallbackLabel={product.name}
          />
        </Link>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void toggleWishlist(product.id)}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={saved}
          className="absolute top-3 right-3 inline-flex h-9 w-9 items-center justify-center border border-[#E2DDD3] bg-white/95 text-[#172B3A] transition-colors hover:border-[#172B3A] disabled:opacity-50 cursor-pointer"
        >
          <Heart
            className="h-4 w-4"
            strokeWidth={1.6}
            fill={saved ? '#172B3A' : 'none'}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <Link
          to={`/products/${product.slug}`}
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172B3A]"
        >
          {metaParts.length > 0 && (
            <p className="truncate text-xs text-[#5B6066]">{metaParts.join(' · ')}</p>
          )}
          <h3 className="mt-1.5 text-base font-semibold leading-snug text-[#172B3A] group-hover:underline underline-offset-4">
            {product.name}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#5B6066]">
            {product.shortDescription}
          </p>
        </Link>

        <div className="mt-5 space-y-3 border-t border-[#E2DDD3] pt-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-mono-tabular text-sm font-medium text-[#172B3A]">
                {formatInrAmount(product.sellingPrice)}
              </span>
              {hasValidCompareAt && (
                <span className="font-mono-tabular text-xs text-[#777777] line-through">
                  {formatInrAmount(product.compareAtPrice!)}
                </span>
              )}
            </div>

            {availabilityLabel && (
              <span className={`text-xs font-medium ${availabilityTone}`}>
                {availabilityLabel}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isBusy || isUnavailable}
            onClick={() => void handleQuickAdd()}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-[2px] border border-[#172B3A] bg-white px-3 py-1.5 text-xs font-medium text-[#172B3A] transition-colors hover:bg-[#172B3A] hover:text-white disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            {justAdded ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Added to Bag
              </>
            ) : (
              <>
                <ShoppingBag className="h-3.5 w-3.5" />
                {isUnavailable ? 'Currently Unavailable' : 'Add to Bag'}
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
