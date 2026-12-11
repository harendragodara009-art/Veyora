import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { CategoryNavItem } from '../../config/storefront.schema';

interface DesktopMegaMenuProps {
  activeCategory: CategoryNavItem | null;
  onMouseEnterPanel: () => void;
  onMouseLeavePanel: () => void;
  onClose: () => void;
}

export function DesktopMegaMenu({
  activeCategory,
  onMouseEnterPanel,
  onMouseLeavePanel,
  onClose,
}: DesktopMegaMenuProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {activeCategory && (
        <motion.div
          key={activeCategory.id}
          id={`mega-menu-${activeCategory.slug}`}
          role="region"
          aria-label={`${activeCategory.label} category menu`}
          onMouseEnter={onMouseEnterPanel}
          onMouseLeave={onMouseLeavePanel}
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-x-0 top-full z-40 hidden border-b border-[#E2DDD3] bg-white shadow-[0_24px_48px_-28px_rgba(23,43,58,0.22)] lg:block"
        >
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="grid grid-cols-12 gap-10">
              {/* Department Overview & Honest Roadmap Context */}
              <div className="col-span-3 flex flex-col justify-between border-r border-[#E2DDD3] pr-8">
                <div>
                  <p className="type-small-label text-[#8A6A3B]">Department Architecture</p>
                  <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#172B3A]">
                    {activeCategory.label}
                  </h2>
                  <p className="mt-3 text-xs leading-relaxed text-[#5B6066]">
                    {activeCategory.editorialNote}
                  </p>
                </div>

                <Link
                  to={activeCategory.to}
                  onClick={onClose}
                  className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#172B3A] underline-offset-4 transition-colors hover:text-[#263D32] hover:underline whitespace-nowrap"
                >
                  <span>View {activeCategory.label} Overview</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>

              {/* Structured Subcategory Columns */}
              <div className="col-span-5 grid grid-cols-2 gap-8">
                {activeCategory.columns.map((column) => (
                  <div key={column.id}>
                    <p className="type-small-label text-[#8A6A3B]">{column.heading}</p>
                    <ul className="mt-4 space-y-2.5">
                      {column.links
                        .filter((link) => link.visible)
                        .map((link) => (
                          <li key={link.id}>
                            <Link
                              to={link.to}
                              onClick={onClose}
                              className="group inline-flex items-center gap-1.5 text-sm text-[#202326] transition-colors duration-150 hover:text-[#172B3A]"
                            >
                              <span className="border-b border-transparent pb-0.5 transition-colors group-hover:border-[#B89563]">
                                {link.label}
                              </span>
                            </Link>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Optional Editorial Visual Area */}
              {activeCategory.featuredVisual && (
                <div className="col-span-4 border-l border-[#E2DDD3] pl-8">
                  <Link
                    to={activeCategory.featuredVisual.ctaTo}
                    onClick={onClose}
                    className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#172B3A]"
                  >
                    <div className="aspect-16/10 w-full overflow-hidden border border-[#E2DDD3] bg-[#F6F4EF]">
                      <img
                        src={activeCategory.featuredVisual.imagePath}
                        alt={activeCategory.featuredVisual.imageAlt}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="mt-3 flex items-baseline justify-between gap-3">
                      <p className="text-xs font-medium text-[#172B3A]">
                        {activeCategory.featuredVisual.caption}
                      </p>
                      <span className="inline-flex items-center gap-1 text-xs text-[#5B6066] transition-colors group-hover:text-[#172B3A] whitespace-nowrap shrink-0">
                        {activeCategory.featuredVisual.ctaLabel}
                        <ArrowRight className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
