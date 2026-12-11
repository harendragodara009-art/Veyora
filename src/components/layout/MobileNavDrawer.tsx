import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, Heart, Search, ShoppingBag, User, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { buildSearchRoute } from '../../utils/navigationHelpers';
import { BrandLogo } from '../brand/BrandLogo';

interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
  cartItemCount?: number;
  wishlistItemCount?: number;
  isSignedIn?: boolean;
}

export function MobileNavDrawer({
  open,
  onClose,
  returnFocusRef,
  cartItemCount = 0,
  wishlistItemCount = 0,
  isSignedIn = false,
}: MobileNavDrawerProps) {
  const { config } = useStorefrontConfig();
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
  const [mobileQuery, setMobileQuery] = useState('');
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const visibleCategories = config.navigation.categoryNav.filter((cat) => cat.visible);
  const visiblePrimaryLinks = config.navigation.primaryCustomerNav.filter((item) => item.visible);
  const visibleUtilityLinks = config.navigation.header.utilityBar.infoLinks.filter(
    (item) => item.visible,
  );

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 40);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        returnFocusRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, returnFocusRef]);

  const handleClose = () => {
    onClose();
    window.setTimeout(() => {
      returnFocusRef.current?.focus();
    }, 20);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = buildSearchRoute(mobileQuery);
    setMobileQuery('');
    onClose();
    navigate(target);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={handleClose}
            className="fixed inset-0 bg-[#172B3A]/45"
          />

          <motion.aside
            id="mobile-storefront-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile storefront navigation"
            initial={prefersReducedMotion ? { opacity: 0 } : { x: '-100%' }}
            animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: '-100%' }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-full w-full max-w-[360px] flex-col bg-white text-[#202326] shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E2DDD3] px-4">
              <Link
                to="/"
                onClick={onClose}
                aria-label={`${config.brand.name} — Home`}
                className="inline-flex items-center"
              >
                <BrandLogo
                  variant={config.navigation.header.logoVariant}
                  tone="light"
                  imgClassName="h-6 w-auto"
                />
              </Link>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={handleClose}
                aria-label="Close navigation menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] border border-[#E2DDD3] text-[#172B3A] transition-colors hover:bg-[#F6F4EF] cursor-pointer"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-5">
              {/* Mobile Search Form */}
              <form onSubmit={handleSearchSubmit} role="search" className="pb-5 border-b border-[#E2DDD3]">
                <label htmlFor="mobile-drawer-search" className="sr-only">
                  Search VEYORA storefront
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <input
                      id="mobile-drawer-search"
                      type="search"
                      value={mobileQuery}
                      onChange={(e) => setMobileQuery(e.target.value)}
                      placeholder="Search departments…"
                      maxLength={120}
                      className="h-11 w-full rounded-[2px] border border-[#CCC4B6] bg-[#F6F4EF] pl-9 pr-3 text-sm text-[#202326] placeholder:text-[#777777] focus:border-[#172B3A] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-11 shrink-0 items-center justify-center rounded-[2px] bg-[#172B3A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#10202C] cursor-pointer"
                  >
                    Go
                  </button>
                </div>
              </form>

              {/* Expandable Categories */}
              <nav aria-label="Mobile categories" className="mt-5">
                <p className="type-small-label text-[#8A6A3B]">Departments</p>
                <div className="mt-2 divide-y divide-[#EDE9E0] border-t border-b border-[#E2DDD3]">
                  {visibleCategories.map((category) => {
                    const isExpanded = expandedCategoryId === category.id;
                    return (
                      <div key={category.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCategoryId((prev) =>
                              prev === category.id ? null : category.id,
                            )
                          }
                          aria-expanded={isExpanded}
                          aria-controls={`mobile-cat-panel-${category.slug}`}
                          className="flex min-h-[48px] w-full items-center justify-between py-2.5 text-left text-base font-medium text-[#172B3A] cursor-pointer"
                        >
                          <span>{category.label}</span>
                          <ChevronDown
                            className={`h-4 w-4 text-[#5B6066] transition-transform duration-200 ${
                              isExpanded ? 'rotate-180 text-[#172B3A]' : ''
                            }`}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </button>

                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              id={`mobile-cat-panel-${category.slug}`}
                              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                              className="overflow-hidden"
                            >
                              <div className="space-y-4 bg-[#F6F4EF] px-3.5 py-4 mb-3 border border-[#E2DDD3]">
                                {category.columns.map((column) => (
                                  <div key={column.id}>
                                    <p className="text-[11px] font-semibold tracking-wider text-[#8A6A3B]">
                                      {column.heading}
                                    </p>
                                    <ul className="mt-1.5 space-y-0.5">
                                      {column.links
                                        .filter((link) => link.visible)
                                        .map((link) => (
                                          <li key={link.id}>
                                            <Link
                                              to={link.to}
                                              onClick={onClose}
                                              className="flex min-h-[44px] items-center text-sm text-[#202326] transition-colors hover:text-[#172B3A]"
                                            >
                                              {link.label}
                                            </Link>
                                          </li>
                                        ))}
                                    </ul>
                                  </div>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </nav>

              {/* Storefront & Account Utilities */}
              <div className="mt-6 space-y-1 border-b border-[#E2DDD3] pb-5">
                <p className="type-small-label text-[#8A6A3B] mb-2">Account &amp; Bag</p>
                <Link
                  to={isSignedIn ? '/account' : '/login'}
                  onClick={onClose}
                  className="flex min-h-[44px] items-center justify-between text-sm font-medium text-[#202326] hover:text-[#172B3A]"
                >
                  <span className="inline-flex items-center gap-3">
                    <User className="h-4 w-4 text-[#172B3A]" strokeWidth={1.5} aria-hidden="true" />
                    {isSignedIn ? 'My Account' : 'Sign In / Register'}
                  </span>
                </Link>
                <Link
                  to="/orders"
                  onClick={onClose}
                  className="flex min-h-[44px] items-center justify-between text-sm font-medium text-[#202326] hover:text-[#172B3A]"
                >
                  <span className="inline-flex items-center gap-3">
                    <ShoppingBag className="h-4 w-4 text-[#172B3A]" strokeWidth={1.5} aria-hidden="true" />
                    My Orders
                  </span>
                </Link>
                <Link
                  to="/wishlist"
                  onClick={onClose}
                  className="flex min-h-[44px] items-center justify-between text-sm font-medium text-[#202326] hover:text-[#172B3A]"
                >
                  <span className="inline-flex items-center gap-3">
                    <Heart className="h-4 w-4 text-[#172B3A]" strokeWidth={1.5} aria-hidden="true" />
                    Wishlist
                  </span>
                  {wishlistItemCount > 0 && (
                    <span className="font-mono-tabular text-xs font-medium text-[#263D32]">
                      {wishlistItemCount}
                    </span>
                  )}
                </Link>
                <Link
                  to="/cart"
                  onClick={onClose}
                  className="flex min-h-[44px] items-center justify-between text-sm font-medium text-[#202326] hover:text-[#172B3A]"
                >
                  <span className="inline-flex items-center gap-3">
                    <ShoppingBag
                      className="h-4 w-4 text-[#172B3A]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    Shopping Bag
                  </span>
                  {cartItemCount > 0 && (
                    <span className="font-mono-tabular text-xs font-medium text-[#172B3A]">
                      {cartItemCount}
                    </span>
                  )}
                </Link>
              </div>

              {/* Primary & Utility Storefront Links */}
              {config.navigation.mobileNav.showUtilityLinks && (
                <div className="mt-5 space-y-1">
                  <p className="type-small-label text-[#8A6A3B] mb-2">Storefront &amp; Concierge</p>
                  {visiblePrimaryLinks.map((item) => (
                    <Link
                      key={item.id}
                      to={item.to}
                      onClick={onClose}
                      className="flex min-h-[44px] items-center text-sm text-[#5B6066] hover:text-[#172B3A]"
                    >
                      {item.label}
                    </Link>
                  ))}
                  {visibleUtilityLinks
                    .filter((u) => !visiblePrimaryLinks.some((p) => p.to === u.to))
                    .map((link) => (
                      <Link
                        key={link.id}
                        to={link.to}
                        onClick={onClose}
                        className="flex min-h-[44px] items-center text-sm text-[#5B6066] hover:text-[#172B3A]"
                      >
                        {link.label}
                      </Link>
                    ))}
                </div>
              )}
            </div>

            {/* Drawer Footer Metadata */}
            <div className="shrink-0 border-t border-[#E2DDD3] bg-[#F6F4EF] px-4 py-3.5 text-xs text-[#5B6066]">
              <p className="font-medium text-[#172B3A]">{config.brand.tagline}</p>
              <p className="mt-0.5">{config.navigation.footer.regionLabel}</p>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
