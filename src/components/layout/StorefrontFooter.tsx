import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { BrandLogo } from '../brand/BrandLogo';

export function StorefrontFooter() {
  const { config } = useStorefrontConfig();
  const [openMobileColumnId, setOpenMobileColumnId] = useState<string | null>(
    config.navigation.footerColumns[0]?.id ?? null,
  );

  const { footerColumns, footer } = config.navigation;
  const visibleSocialLinks = footer.socialLinks.filter((item) => item.visible);
  const visibleLegalLinks = footer.legalLinks.filter((item) => item.visible);
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[#E2DDD3] bg-[#172B3A] text-[#F6F4EF]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        {/* Top Row: Editorial Newsletter Visual (Section E) */}
        {footer.showNewsletter && (
          <div className="mb-12 grid gap-6 border-b border-white/15 pb-12 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <p className="type-small-label text-[#B89563]">House Dispatch · Planned</p>
              <h2 className="mt-2 font-display text-2xl font-medium tracking-tight text-white sm:text-3xl">
                {footer.newsletterHeading}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#D7D2C8]">
                {footer.newsletterDescription}
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="flex flex-col gap-3 sm:flex-row">
                <label htmlFor="footer-newsletter-preview" className="sr-only">
                  Email address (newsletter signup activates in a future phase)
                </label>
                <input
                  id="footer-newsletter-preview"
                  type="email"
                  disabled
                  aria-describedby="footer-newsletter-notice"
                  placeholder="Email updates launching in a future phase"
                  className="h-11 w-full shrink-0 rounded-[2px] border border-white/20 bg-white/6 px-3.5 text-sm text-[#E5E0D5] placeholder:text-[#B9B3A7] disabled:cursor-not-allowed disabled:opacity-80 sm:w-auto sm:flex-1"
                />
                <button
                  type="button"
                  disabled
                  className="inline-flex h-11 shrink-0 items-center justify-center rounded-[2px] border border-[#B89563]/60 bg-transparent px-5 text-xs font-medium tracking-[0.04em] text-[#E5E0D5] disabled:cursor-not-allowed disabled:opacity-65 whitespace-nowrap"
                >
                  Launching Soon
                </button>
              </div>
              <p id="footer-newsletter-notice" className="mt-2.5 text-xs leading-relaxed text-[#C6C0B4]">
                {footer.newsletterStatusNotice}
              </p>
            </div>
          </div>
        )}

        {/* Middle Row: Section A (Brand) + Sections B, C, D (Shop, Customer Care, About) */}
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          {/* SECTION A — Brand */}
          <div className="lg:col-span-4">
            <Link to="/" aria-label={`${config.brand.name} — Home`} className="inline-flex">
              <BrandLogo variant="primary" tone="dark" imgClassName="h-7 sm:h-8 w-auto" />
            </Link>
            <p className="mt-4 font-display text-lg italic text-[#B89563]">
              {config.brand.tagline}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#D7D2C8]">
              {config.brand.positioning}
            </p>

            <div className="mt-5 space-y-1 text-xs text-[#C6C0B4]">
              <p>{config.brand.registeredCity}</p>
              <p>{config.brand.contactEmail}</p>
              <p>{config.brand.supportHours}</p>
            </div>

            {visibleSocialLinks.length > 0 && (
              <div className="mt-6 border-t border-white/10 pt-5">
                <p className="text-[11px] font-medium tracking-wider text-[#B89563]">
                  Social Channels (Upcoming)
                </p>
                <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2 text-xs">
                  {visibleSocialLinks.map((social) => (
                    <Link
                      key={social.id}
                      to={social.to}
                      aria-label={`${social.platform} (${social.handle}) — social channel launching soon`}
                      className="text-[#E5E0D5] transition-colors duration-150 hover:text-white"
                    >
                      {social.platform}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* SECTIONS B, C, D — Shop, Customer Care, About */}
          <div className="lg:col-span-8">
            {/* Desktop / Tablet Multi-Column View */}
            <div className="hidden gap-8 sm:grid sm:grid-cols-3">
              {footerColumns.map((column) => (
                <div key={column.id}>
                  <h3 className="text-xs font-semibold tracking-wider text-[#B89563]">
                    {column.heading}
                  </h3>
                  <ul className="mt-4 space-y-2.5">
                    {column.links
                      .filter((item) => item.visible)
                      .map((link) => (
                        <li key={link.id}>
                          <Link
                            to={link.to}
                            className="text-sm text-[#E5E0D5] transition-colors duration-150 hover:text-white"
                          >
                            {link.label}
                          </Link>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Compact Mobile Accordion View (Prevents Excessive Mobile Height) */}
            <div className="divide-y divide-white/15 border-t border-b border-white/15 sm:hidden">
              {footerColumns.map((column) => {
                const isOpen = openMobileColumnId === column.id;
                return (
                  <div key={column.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMobileColumnId((prev) => (prev === column.id ? null : column.id))
                      }
                      aria-expanded={isOpen}
                      aria-controls={`footer-mobile-col-${column.id}`}
                      className="flex min-h-[48px] w-full items-center justify-between py-3 text-left text-xs font-semibold tracking-wider text-[#B89563] cursor-pointer"
                    >
                      <span>{column.heading}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#C6C0B4] transition-transform duration-150 ${
                          isOpen ? 'rotate-180 text-white' : ''
                        }`}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <ul id={`footer-mobile-col-${column.id}`} className="space-y-1 pb-4">
                        {column.links
                          .filter((item) => item.visible)
                          .map((link) => (
                            <li key={link.id}>
                              <Link
                                to={link.to}
                                className="flex min-h-[40px] items-center text-sm text-[#E5E0D5] hover:text-white"
                              >
                                {link.label}
                              </Link>
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* SECTION F — Bottom Bar */}
        <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-7 text-xs text-[#C6C0B4] md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <p>
              © {currentYear} {config.brand.name}. All rights reserved.
            </p>
            <span aria-hidden="true" className="hidden sm:inline text-white/30">
              |
            </span>
            <p>{footer.regionLabel}</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {footer.showPaymentIcons && footer.configuredPaymentMethods.length > 0 && (
              <div className="flex items-center gap-2 font-mono-tabular text-[11px] text-[#E5E0D5]">
                {footer.configuredPaymentMethods.map((method) => (
                  <span
                    key={method}
                    className="border border-white/20 px-2 py-0.5"
                  >
                    {method}
                  </span>
                ))}
              </div>
            )}

            {visibleLegalLinks.map((link) => (
              <Link
                key={link.id}
                to={link.to}
                className="text-[#D7D2C8] transition-colors hover:text-white"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
