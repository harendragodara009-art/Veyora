import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCustomerCommerce } from '../../context/CustomerCommerceContext';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { cn } from '../../lib/utils';
import { BrandLogo } from '../brand/BrandLogo';
import { DesktopMegaMenu } from './DesktopMegaMenu';
import { MobileNavDrawer } from './MobileNavDrawer';
import { SearchOverlay } from './SearchOverlay';

export function StorefrontHeader() {
  const { config } = useStorefrontConfig();
  const { user } = useAuth();
  const { cartCount, wishlistCount, authPromptMessage, dismissAuthPrompt } = useCustomerCommerce();
  const location = useLocation();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);

  const headerRef = useRef<HTMLElement>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const categoryTriggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hoverOpenTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const cartItemCount = cartCount;

  const { header, primaryCustomerNav, categoryNav, mobileNav } = config.navigation;
  const visiblePrimaryNav = primaryCustomerNav.filter((item) => item.visible);
  const visibleCategories = categoryNav.filter((cat) => cat.visible);
  const visibleUtilityLinks = header.utilityBar.infoLinks.filter((item) => item.visible);

  const activeCategory =
    visibleCategories.find((cat) => cat.id === activeCategoryId) ?? null;

  const clearHoverTimers = useCallback(() => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const closeAllOverlays = useCallback(() => {
    clearHoverTimers();
    setActiveCategoryId(null);
    setSearchOpen(false);
    setMobileDrawerOpen(false);
  }, [clearHoverTimers]);

  // Dismiss menus cleanly on navigation
  useEffect(() => {
    closeAllOverlays();
  }, [location.pathname, location.search, closeAllOverlays]);

  // Cleanup hover timers on unmount
  useEffect(() => () => clearHoverTimers(), [clearHoverTimers]);

  // Close mega menu or search overlay on outside click or Escape key
  useEffect(() => {
    if (!activeCategoryId && !searchOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        clearHoverTimers();
        setActiveCategoryId(null);
        setSearchOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        const prevCategoryId = activeCategoryId;
        clearHoverTimers();
        setActiveCategoryId(null);
        setSearchOpen(false);
        if (prevCategoryId) {
          categoryTriggerRefs.current[prevCategoryId]?.focus();
        }
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeCategoryId, searchOpen, clearHoverTimers]);

  const handleCategoryMouseEnter = (categoryId: string) => {
    if (searchOpen) return;
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
    if (activeCategoryId === categoryId) return;

    const delay = activeCategoryId ? 60 : 110;
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
    }
    hoverOpenTimerRef.current = window.setTimeout(() => {
      setActiveCategoryId(categoryId);
      hoverOpenTimerRef.current = null;
    }, delay);
  };

  const handleCategoryMouseLeave = () => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setActiveCategoryId(null);
      hoverCloseTimerRef.current = null;
    }, 180);
  };

  const handlePanelMouseEnter = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const handleCategoryTriggerKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
    categoryId: string,
  ) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = visibleCategories[(index + 1) % visibleCategories.length];
      if (next) {
        categoryTriggerRefs.current[next.id]?.focus();
        if (activeCategoryId) setActiveCategoryId(next.id);
      }
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev =
        visibleCategories[(index - 1 + visibleCategories.length) % visibleCategories.length];
      if (prev) {
        categoryTriggerRefs.current[prev.id]?.focus();
        if (activeCategoryId) setActiveCategoryId(prev.id);
      }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSearchOpen(false);
      setActiveCategoryId(categoryId);
    }
  };

  return (
    <>
      <header
        ref={headerRef}
        className={cn(
          'z-40 w-full bg-white',
          header.sticky ? 'sticky top-0' : 'relative',
        )}
      >
        {/* ZONE A — Restrained Editorial Utility Bar */}
        {header.utilityBar.visible && (
          <div className="hidden border-b border-white/10 bg-[#172B3A] text-[#E5E0D5] md:block">
            <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-6 px-4 text-xs sm:px-6 lg:px-8">
              <p className="truncate tracking-[0.02em] text-[#E5E0D5]">
                {header.utilityBar.announcementText}
              </p>

              <div className="flex items-center gap-5 shrink-0">
                {visibleUtilityLinks.map((item) => (
                  <Link
                    key={item.id}
                    to={item.to}
                    className="whitespace-nowrap text-[#D6D1C7] transition-colors duration-150 hover:text-white"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ZONE B — Main Header */}
        <div className="border-b border-[#E2DDD3] bg-white">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            {/* Left: Mobile Drawer Trigger + Brand Logo */}
            <div className="flex items-center gap-2.5 shrink-0">
              {mobileNav.visible && (
                <button
                  ref={mobileMenuTriggerRef}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setActiveCategoryId(null);
                    setMobileDrawerOpen(true);
                  }}
                  aria-expanded={mobileDrawerOpen}
                  aria-controls="mobile-storefront-drawer"
                  aria-label="Open navigation menu"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] border border-[#E2DDD3] text-[#172B3A] transition-colors hover:bg-[#F6F4EF] lg:hidden cursor-pointer"
                >
                  <Menu className="h-5 w-5" strokeWidth={1.5} />
                </button>
              )}

              <Link
                to="/"
                onClick={closeAllOverlays}
                aria-label={`${config.brand.name} — Home`}
                className="inline-flex items-center whitespace-nowrap shrink-0 transition-opacity duration-150 hover:opacity-85"
              >
                <BrandLogo
                  variant={header.logoVariant}
                  tone="light"
                  imgClassName={
                    header.logoVariant === 'secondary'
                      ? 'h-9 sm:h-10 w-auto'
                      : 'h-6 sm:h-7 w-auto'
                  }
                />
              </Link>
            </div>

            {/* Center: Restrained Storefront Navigation */}
            <nav
              aria-label="Main storefront navigation"
              className="hidden lg:flex items-center gap-7"
            >
              {visiblePrimaryNav.map((item) => (
                <NavLink
                  key={item.id}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'relative py-1 type-nav whitespace-nowrap shrink-0 transition-colors duration-150',
                      isActive
                        ? 'text-[#172B3A] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:bg-[#B89563]'
                        : 'text-[#5B6066] hover:text-[#172B3A]',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            {/* Right: Search, Account, Wishlist, Shopping Bag */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveCategoryId(null);
                  setSearchOpen((prev) => !prev);
                }}
                aria-expanded={searchOpen}
                aria-label={searchOpen ? 'Close search' : 'Open storefront search'}
                className={cn(
                  'inline-flex h-11 w-11 items-center justify-center rounded-[2px] text-[#172B3A] transition-colors hover:bg-[#F6F4EF] cursor-pointer',
                  searchOpen && 'bg-[#F6F4EF]',
                )}
              >
                <Search className="h-[19px] w-[19px]" strokeWidth={1.5} />
              </button>

              <Link
                to={user ? '/account' : '/login'}
                aria-label={user ? 'Customer account' : 'Sign in to customer account'}
                title={user ? 'My Account' : 'Sign In'}
                className="relative hidden sm:inline-flex h-11 w-11 items-center justify-center rounded-[2px] text-[#172B3A] transition-colors hover:bg-[#F6F4EF]"
              >
                <User className="h-[19px] w-[19px]" strokeWidth={1.5} />
                {user && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[#263D32]"
                  />
                )}
              </Link>

              <Link
                to="/wishlist"
                aria-label={
                  wishlistCount > 0 ? `Wishlist with ${wishlistCount} saved pieces` : 'Wishlist'
                }
                title="Wishlist"
                className="relative hidden sm:inline-flex h-11 w-11 items-center justify-center rounded-[2px] text-[#172B3A] transition-colors hover:bg-[#F6F4EF]"
              >
                <Heart className="h-[19px] w-[19px]" strokeWidth={1.5} />
                {wishlistCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 inline-flex min-w-[16px] items-center justify-center bg-[#263D32] px-1 font-mono-tabular text-[10px] leading-4 text-white">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              <Link
                to="/cart"
                aria-label={
                  cartItemCount > 0
                    ? `Shopping bag with ${cartItemCount} items`
                    : 'Shopping bag'
                }
                title="Shopping Bag"
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-[2px] text-[#172B3A] transition-colors hover:bg-[#F6F4EF]"
              >
                <ShoppingBag className="h-[19px] w-[19px]" strokeWidth={1.5} />
                {cartItemCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 inline-flex min-w-[16px] items-center justify-center bg-[#172B3A] px-1 font-mono-tabular text-[10px] leading-4 text-white">
                    {cartItemCount}
                  </span>
                )}
              </Link>
            </div>
          </div>
        </div>

        {/* ZONE C — Desktop Category Navigation & Mega Menu Triggers */}
        <nav
          aria-label="Storefront categories"
          className="hidden border-b border-[#E2DDD3] bg-[#F6F4EF]/90 lg:block"
        >
          <div className="mx-auto flex h-12 max-w-7xl items-center justify-center gap-10 px-4 sm:px-6 lg:px-8">
            {visibleCategories.map((category, idx) => {
              const isOpen = activeCategoryId === category.id;
              const isCurrentRoute =
                location.pathname === category.to ||
                category.columns.some((col) =>
                  col.links.some((link) => link.to === location.pathname),
                );

              return (
                <div
                  key={category.id}
                  onMouseEnter={() => handleCategoryMouseEnter(category.id)}
                  onMouseLeave={handleCategoryMouseLeave}
                  className="flex h-full items-center"
                >
                  <button
                    ref={(el) => {
                      categoryTriggerRefs.current[category.id] = el;
                    }}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`mega-menu-${category.slug}`}
                    aria-haspopup="true"
                    onClick={() => {
                      clearHoverTimers();
                      setSearchOpen(false);
                      setActiveCategoryId((prev) =>
                        prev === category.id ? null : category.id,
                      );
                    }}
                    onKeyDown={(e) => handleCategoryTriggerKeyDown(e, idx, category.id)}
                    className={cn(
                      'relative inline-flex h-full items-center gap-1.5 px-1 type-nav whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer',
                      isOpen || isCurrentRoute
                        ? 'text-[#172B3A] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-[#B89563]'
                        : 'text-[#5B6066] hover:text-[#172B3A]',
                    )}
                  >
                    <span>{category.label}</span>
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 transition-transform duration-150',
                        isOpen ? 'rotate-180 text-[#172B3A]' : 'text-[#777777]',
                      )}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </nav>

        {/* Desktop Mega Menu Dropdown */}
        <DesktopMegaMenu
          activeCategory={activeCategory}
          onMouseEnterPanel={handlePanelMouseEnter}
          onMouseLeavePanel={handleCategoryMouseLeave}
          onClose={() => {
            clearHoverTimers();
            setActiveCategoryId(null);
          }}
        />

        {/* Accessible Search Overlay */}
        <SearchOverlay
          open={searchOpen}
          categories={visibleCategories}
          onClose={() => setSearchOpen(false)}
        />

        {/* Non-intrusive inline sign-in prompt bar when guest clicks Add to Bag / Wishlist */}
        {authPromptMessage && !user && (
          <div
            role="status"
            className="border-b border-[#DFC9A4] bg-[#FBF7F0] text-[#172B3A]"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
              <p className="text-[#202326]">{authPromptMessage}</p>
              <div className="flex items-center gap-4">
                <Link
                  to="/login"
                  state={{ from: location.pathname }}
                  onClick={dismissAuthPrompt}
                  className="font-semibold text-[#172B3A] underline underline-offset-4 hover:text-[#263D32]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  state={{ from: location.pathname }}
                  onClick={dismissAuthPrompt}
                  className="font-medium text-[#263D32] underline underline-offset-4 hover:text-[#172B3A]"
                >
                  Create Account
                </Link>
                <button
                  type="button"
                  onClick={dismissAuthPrompt}
                  aria-label="Dismiss sign-in notice"
                  className="inline-flex h-7 w-7 items-center justify-center text-[#5B6066] hover:text-[#172B3A] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Navigation Drawer */}
      <MobileNavDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        returnFocusRef={mobileMenuTriggerRef}
        cartItemCount={cartItemCount}
        wishlistItemCount={wishlistCount}
        isSignedIn={Boolean(user)}
      />
    </>
  );
}
