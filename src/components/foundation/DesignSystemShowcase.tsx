import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { paletteSpecimens } from '../../config';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { Button } from '../ui/button';

export function DesignSystemShowcase() {
  const { config } = useStorefrontConfig();
  const [activeTab, setActiveTab] = useState<'palette' | 'typography' | 'components'>('palette');

  return (
    <section
      aria-labelledby="design-system-heading"
      className="border-t border-[#E2DDD3] bg-white py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#9E7C4C]">
              Visual Design System · Centralized Tokens
            </p>
            <h2
              id="design-system-heading"
              className="mt-2 font-display text-3xl font-medium tracking-tight text-[#172B3A] sm:text-4xl"
            >
              Editorial Restraint Built for Scale
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5B6066] sm:text-base">
              Every color token, typographic register, and interactive control is centrally defined
              so future Admin CMS updates propagate consistently across the storefront.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Design system specimens"
            className="inline-flex border border-[#E2DDD3] bg-[#F6F4EF] p-1 self-start md:self-auto"
          >
            {(
              [
                { id: 'palette', label: 'Color Palette' },
                { id: 'typography', label: 'Typography' },
                { id: 'components', label: 'Controls' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#172B3A] text-white'
                    : 'text-[#5B6066] hover:text-[#172B3A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-12">
          {activeTab === 'palette' && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {paletteSpecimens.map((swatch) => (
                <div
                  key={swatch.tokenName}
                  className="flex flex-col border border-[#E2DDD3] bg-[#F6F4EF]"
                >
                  <div
                    className="h-24 w-full border-b border-[#E2DDD3]"
                    style={{ backgroundColor: swatch.hex }}
                    aria-hidden="true"
                  />
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#172B3A]">
                          {swatch.tokenName}
                        </h3>
                        <span className="font-mono-tabular text-xs text-[#5B6066]">
                          {swatch.hex}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#5B6066]">
                        {swatch.role}
                      </p>
                    </div>
                    <p className="mt-4 border-t border-[#E2DDD3] pt-2.5 font-mono-tabular text-[11px] text-[#5B6066]">
                      {swatch.cssVariable}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'typography' && (
            <div className="grid gap-8 border border-[#E2DDD3] bg-[#F6F4EF] p-6 sm:p-10 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <div className="border-b border-[#E2DDD3] pb-6">
                  <p className="text-xs text-[#5B6066]">
                    Display Serif · {config.theme.typography.displayFont}
                  </p>
                  <p className="mt-2 font-display text-4xl font-medium tracking-tight text-[#172B3A] sm:text-5xl">
                    Curated for Everyday Living.
                  </p>
                </div>
                <div className="border-b border-[#E2DDD3] pb-6">
                  <p className="text-xs text-[#5B6066]">
                    Body Sans · {config.theme.typography.bodyFont}
                  </p>
                  <p className="mt-2 max-w-prose text-base leading-relaxed text-[#202326]">
                    Spacious, calm, and legible across Indian retail catalogues—from detailed
                    handloom weave notes and GST-inclusive INR pricing to checkout policies and
                    post-purchase shipment milestones.
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5B6066]">
                    Tabular Monospace · {config.theme.typography.monoFont}
                  </p>
                  <p className="mt-2 font-mono-tabular text-sm text-[#172B3A]">
                    SKU-VYR-0104 · ₹4,850 · GST 12% · PIN 560001 · /category/fashion
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-between border-t border-[#E2DDD3] pt-6 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                <div>
                  <h3 className="text-sm font-semibold text-[#172B3A]">
                    Editorial Type Discipline
                  </h3>
                  <ul className="mt-4 space-y-3 text-sm text-[#5B6066]">
                    <li>Balanced headline wrapping to prevent orphan trailing words.</li>
                    <li>Tabular numerals enforced on future pricing, SKU codes, and ledgers.</li>
                    <li>60-30-10 color allocation prioritizing Warm Ivory canvas legibility.</li>
                    <li>Zero decorative pills, pulsing dots, or artificial urgency counters.</li>
                  </ul>
                </div>
                <p className="mt-6 font-mono-tabular text-xs text-[#5B6066]">
                  Max container: {config.theme.layout.maxContainerWidthPx}px · Grid gap:{' '}
                  {config.theme.layout.gridGapPx}px
                </p>
              </div>
            </div>
          )}

          {activeTab === 'components' && (
            <div className="grid gap-8 border border-[#E2DDD3] bg-[#F6F4EF] p-6 sm:p-10 lg:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-[#172B3A]">Action Hierarchy</h3>
                <p className="mt-1.5 text-xs text-[#5B6066]">
                  Architectural 2px radius, generous 2:1 padding ratio, and 44px touch targets.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button variant="primary">Primary Navy</Button>
                  <Button variant="forest">Forest Accent</Button>
                  <Button variant="outline">Outline Action</Button>
                  <Button variant="subtle">Subtle Surface</Button>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#172B3A]">
                  Interaction & Accessibility Baseline
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-[#5B6066]">
                  <li>Keyboard focus-visible outlines in Deep Navy (#172B3A).</li>
                  <li>Reduced-motion media query respected globally across transitions.</li>
                  <li>Single-elevation hairline borders without nested card clutter.</li>
                  <li>Zero-broken-image media frames with semantic alt descriptions.</li>
                </ul>
              </div>
            </div>
          )}
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-[#E2DDD3] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#5B6066]">
            Full vector logo system, semantic color tokens, 9-role type scale, and brand asset
            library live in the internal identity reference.
          </p>
          <Link
            to="/brand-guidelines"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172B3A] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
          >
            Open Brand Guidelines Reference
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
