import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { CategoryNavItem } from '../../config/storefront.schema';
import { buildSearchRoute } from '../../utils/navigationHelpers';
import { Button } from '../ui/button';

interface SearchOverlayProps {
  open: boolean;
  categories: CategoryNavItem[];
  onClose: () => void;
}

export function SearchOverlay({ open, categories, onClose }: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const destination = buildSearchRoute(query);
    onClose();
    navigate(destination);
  };

  const visibleCategories = categories.filter((c) => c.visible);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-x-0 top-full z-30 h-screen bg-[#172B3A]/25"
          />

          <motion.div
            role="dialog"
            aria-modal="false"
            aria-label="Search VEYORA storefront"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-x-0 top-full z-40 border-b border-[#E2DDD3] bg-white shadow-[0_24px_48px_-28px_rgba(23,43,58,0.22)]"
          >
            <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
              <form onSubmit={handleSubmit} role="search" className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <label htmlFor="header-search-input" className="sr-only">
                    Search VEYORA categories and storefront routes
                  </label>
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#777777]"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <input
                    ref={inputRef}
                    id="header-search-input"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search departments, tailoring, homeware, or routes…"
                    maxLength={120}
                    className="flex h-12 w-full rounded-[2px] border border-[#CCC4B6] bg-white pl-10 pr-10 text-sm text-[#202326] placeholder:text-[#777777] focus:border-[#172B3A] focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        inputRef.current?.focus();
                      }}
                      aria-label="Clear search query"
                      className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center text-[#5B6066] hover:text-[#172B3A] cursor-pointer"
                    >
                      <X className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button type="submit" variant="primary" size="md" className="flex-1 sm:flex-none">
                    Search
                  </Button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close search overlay"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[2px] border border-[#E2DDD3] text-[#172B3A] transition-colors hover:bg-[#F6F4EF] cursor-pointer"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </form>

              <div className="mt-6 flex flex-col gap-3 border-t border-[#E2DDD3] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  <span className="font-medium text-[#8A6A3B]">Planned Departments:</span>
                  {visibleCategories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={cat.to}
                      onClick={onClose}
                      className="text-[#5B6066] transition-colors hover:text-[#172B3A]"
                    >
                      {cat.label}
                    </Link>
                  ))}
                </div>

                <Link
                  to="/search"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#172B3A] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
                >
                  Open Semantic Discovery
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
