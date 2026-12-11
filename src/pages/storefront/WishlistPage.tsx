import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2, AlertCircle } from 'lucide-react';
import { SafeCatalogueImage } from '../../components/catalogue/SafeCatalogueImage';
import { Button } from '../../components/ui/button';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useCustomerCommerce } from '../../context/CustomerCommerceContext';
import { usePageSeo } from '../../hooks/usePageSeo';

export function WishlistPage() {
  usePageSeo({
    title: 'Wishlist — VEYORA',
    description: 'View and manage your saved VEYORA wishlist pieces hydrated from the live published catalogue.',
    canonicalPath: '/wishlist',
  });

  const { user, authReady } = useAuth();
  const {
    wishlistItems,
    loading,
    mutatingProductId,
    error,
    addToCart,
    toggleWishlist,
  } = useCustomerCommerce();
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!authReady) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Loading your wishlist…
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-xl border border-[#E2DDD3] bg-white p-8 text-center sm:p-12">
          <Heart className="mx-auto h-7 w-7 text-[#B89563]" />
          <p className="mt-4 text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
            Curated Favourites
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium text-[#172B3A]">
            Sign in to view your wishlist
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5B6066]">
            Bookmark pieces across VEYORA departments and return to them whenever you are ready.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/login"
              state={{ from: '/wishlist' }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#172B3A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#10202C]"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              state={{ from: '/wishlist' }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] border border-[#172B3A] px-6 py-2.5 text-sm font-medium text-[#172B3A] hover:bg-[#172B3A] hover:text-white"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const handleMoveToBag = async (productId: string) => {
    setFeedback(null);
    const res = await addToCart(productId, 1);
    if (res.ok) {
      setFeedback('Added piece to your shopping bag.');
    }
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-12 lg:py-16">
      <div className="border-b border-[#E2DDD3] pb-6">
        <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
          Saved Pieces
        </p>
        <h1 className="font-display mt-2 text-3xl font-medium text-[#172B3A] sm:text-4xl">
          Wishlist
        </h1>
        <p className="mt-1 text-sm text-[#5B6066]">
          {wishlistItems.length === 0
            ? 'You have not saved any pieces yet.'
            : `${wishlistItems.length} saved ${wishlistItems.length === 1 ? 'piece' : 'pieces'}.`}
        </p>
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

      {feedback && (
        <div className="mt-6 flex items-center justify-between border border-[#C5D5CB] bg-[#F4F8F5] px-4 py-3 text-sm text-[#263D32]">
          <span>{feedback}</span>
          <Link to="/cart" className="text-xs font-medium underline underline-offset-4">
            View Bag &rarr;
          </Link>
        </div>
      )}

      {loading && wishlistItems.length === 0 ? (
        <div className="mt-8 border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Loading your saved wishlist…
        </div>
      ) : wishlistItems.length === 0 ? (
        <div className="mt-8 border border-[#E2DDD3] bg-white p-10 text-center">
          <Heart className="mx-auto h-7 w-7 text-[#B89563]" />
          <h2 className="font-display mt-4 text-2xl font-medium text-[#172B3A]">
            Your wishlist is empty
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#5B6066]">
            Select the heart icon on any published VEYORA product to keep it here for later.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#172B3A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#10202C]"
          >
            Explore Catalogue
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {wishlistItems.map((item) => {
            const isBusy = mutatingProductId === item.productId;
            const imgUrl =
              item.product?.imageUrls[0] ?? item.product?.galleryImageUrls[0] ?? '';

            return (
              <article
                key={item.productId}
                className="flex flex-col border border-[#E2DDD3] bg-white"
              >
                {item.product ? (
                  <Link to={`/products/${item.product.slug}`} className="block">
                    <SafeCatalogueImage
                      src={imgUrl}
                      alt={item.product.name}
                      aspectClassName="aspect-[3/4]"
                      fallbackLabel={item.product.name}
                    />
                  </Link>
                ) : (
                  <div className="flex aspect-[3/4] items-center justify-center bg-[#F6F4EF] p-6 text-center text-xs text-[#777777]">
                    Piece Unavailable
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    {item.product ? (
                      <>
                        <Link
                          to={`/products/${item.product.slug}`}
                          className="text-base font-semibold text-[#172B3A] hover:underline underline-offset-4"
                        >
                          {item.product.name}
                        </Link>
                        <p className="font-mono-tabular mt-1.5 text-sm font-medium text-[#172B3A]">
                          {formatInrAmount(item.product.sellingPrice)}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm font-medium text-[#172B3A]">
                        Saved item ({item.productId})
                      </p>
                    )}

                    {!item.available && item.unavailableReason && (
                      <p className="mt-2 text-xs text-[#8A6A3B]">{item.unavailableReason}</p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-col gap-2 border-t border-[#E2DDD3] pt-4">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!item.available || isBusy}
                      onClick={() => void handleMoveToBag(item.productId)}
                      className="w-full"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      {item.available ? 'Add to Bag' : 'Currently Unavailable'}
                    </Button>
                    <Button
                      variant="subtle"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void toggleWishlist(item.productId)}
                      className="w-full"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
