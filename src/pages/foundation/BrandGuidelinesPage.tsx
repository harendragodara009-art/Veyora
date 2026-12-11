import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Download,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import photographyDirection from '../../assets/brand/editorial/photography-direction.json';
import {
  paletteSpecimens,
  semanticColorSpecimens,
  typographySpecimens,
} from '../../config';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Button } from '../../components/ui/button';
import { Input, Textarea } from '../../components/ui/input';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';

const SECTION_ANCHORS = [
  { id: 'logos', label: 'Logo System' },
  { id: 'colors', label: 'Color System' },
  { id: 'typography', label: 'Typography' },
  { id: 'components', label: 'Buttons & Inputs' },
  { id: 'icons-grid', label: 'Icons & Spacing' },
  { id: 'photography', label: 'Photography' },
  { id: 'assets-usage', label: 'Asset Library & Usage' },
] as const;

const SPACING_TOKENS = [
  { label: 'Space 2', px: 8, role: 'Inline icon gap & tight metadata rhythm' },
  { label: 'Space 4', px: 16, role: 'Standard compact component padding' },
  { label: 'Space 6', px: 24, role: 'Card & form interior breathing room' },
  { label: 'Space 8', px: 32, role: 'Primary editorial grid gutter (32px)' },
  { label: 'Space 12', px: 48, role: 'Sub-section vertical separation' },
  { label: 'Space 16', px: 64, role: 'Major editorial section rhythm' },
];

const ICON_SPECIMENS = [
  { name: 'Search', Icon: Search, role: 'Catalogue discovery' },
  { name: 'Bag', Icon: ShoppingBag, role: 'Shopping bag utility' },
  { name: 'Filter', Icon: SlidersHorizontal, role: 'Faceted refinement' },
  { name: 'Forward', Icon: ArrowRight, role: 'Primary directional CTA' },
  { name: 'Disclosure', Icon: ChevronRight, role: 'Breadcrumb & tree navigation' },
  { name: 'Dispatch', Icon: Truck, role: 'Order transit milestone' },
  { name: 'Order', Icon: Package, role: 'Fulfilment & packaging' },
  { name: 'Trust', Icon: ShieldCheck, role: 'Verified policy & checkout' },
  { name: 'Export', Icon: Download, role: 'Asset & invoice retrieval' },
];

export function BrandGuidelinesPage() {
  const { config } = useStorefrontConfig();

  return (
    <div className="bg-[#F6F4EF] text-[#202326]">
      {/* Header & Design Reference Notice */}
      <section className="border-b border-[#E2DDD3] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="min-w-0 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B6066]">
                <span className="font-medium text-[#8A6A3B]">Internal Design Reference</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#172B3A]">/brand-guidelines</span>
                <span aria-hidden="true">·</span>
                <span>{config.phaseLabel}</span>
              </div>

              <h1 className="mt-4 type-display text-[#172B3A]">
                {config.brand.name} Brand Identity &amp; Visual System
              </h1>

              <p className="mt-4 max-w-2xl type-body text-[#5B6066]">
                {config.brand.tagline} This internal specimen documents our vector logo system,
                semantic color architecture, typographic hierarchy, photography direction, and
                CMS-ready brand asset library. It serves as an engineering and creative reference—not
                a customer shopping feature.
              </p>
            </div>

            <div className="min-w-0 border border-[#E2DDD3] bg-[#F6F4EF] p-5 lg:col-span-4">
              <p className="type-small-label text-[#8A6A3B]">Brand Personality</p>
              <dl className="mt-3 space-y-2 text-xs text-[#5B6066]">
                <div className="flex justify-between gap-4 border-b border-[#E2DDD3] pb-2">
                  <dt className="font-medium text-[#172B3A]">Register</dt>
                  <dd className="text-right">Editorial · Minimal · Contemporary Indian</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#E2DDD3] pb-2">
                  <dt className="font-medium text-[#172B3A]">Scope</dt>
                  <dd className="text-right">Fashion first · Multi-category ready</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="font-medium text-[#172B3A]">Config Source</dt>
                  <dd className="font-mono-tabular text-right">src/config/brand.config.ts</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Section Navigation */}
          <nav
            aria-label="Brand guidelines sections"
            className="mt-10 flex items-center gap-6 overflow-x-auto border-t border-[#E2DDD3] pt-5"
          >
            {SECTION_ANCHORS.map((anchor) => (
              <a
                key={anchor.id}
                href={`#${anchor.id}`}
                className="type-nav whitespace-nowrap shrink-0 text-[#5B6066] transition-colors hover:text-[#172B3A]"
              >
                {anchor.label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {/* 1. Logo System Showcase */}
      <section id="logos" className="border-b border-[#E2DDD3] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="type-small-label text-[#8A6A3B]">01 · Vector Logo System</p>
            <h2 className="mt-2 type-section-heading text-[#172B3A]">
              Primary Lockup, Compact Emblem &amp; Architectural Monogram
            </h2>
            <p className="mt-3 type-body text-[#5B6066]">
              All VEYORA marks are original editable vector SVGs with transparent backgrounds. The
              V-monogram pairs an anchored Deep Navy structural pillar with an ascending Champagne
              stroke and subtle crown lintel, harmonizing with our custom high-contrast geometric
              wordmark.
            </p>
          </div>

          {/* Primary Logo Variations */}
          <div className="mt-10">
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Primary Horizontal Logo (Header &amp; Desktop Lockup)
            </h3>
            <div className="mt-4 grid gap-5 lg:grid-cols-3">
              <div className="border border-[#E2DDD3] bg-white p-8">
                <div className="flex h-20 items-center justify-center">
                  <BrandLogo
                    variant="primary"
                    tone="light"
                    respectPreviewWordmark={false}
                    imgClassName="h-9 w-auto max-w-full"
                  />
                </div>
                <div className="mt-6 flex items-baseline justify-between gap-2 border-t border-[#E2DDD3] pt-3 text-xs">
                  <span className="font-medium text-[#172B3A]">Light Background</span>
                  <span className="font-mono-tabular text-[#5B6066]">#FFFFFF / #F6F4EF</span>
                </div>
              </div>

              <div className="border border-[#172B3A] bg-[#172B3A] p-8">
                <div className="flex h-20 items-center justify-center">
                  <BrandLogo
                    variant="primary"
                    tone="dark"
                    respectPreviewWordmark={false}
                    imgClassName="h-9 w-auto max-w-full"
                  />
                </div>
                <div className="mt-6 flex items-baseline justify-between gap-2 border-t border-white/15 pt-3 text-xs">
                  <span className="font-medium text-white">Dark Background</span>
                  <span className="font-mono-tabular text-[#C6C0B4]">#172B3A Deep Navy</span>
                </div>
              </div>

              <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-8">
                <div className="flex h-20 items-center justify-center">
                  <BrandLogo
                    variant="primary"
                    tone="mono"
                    respectPreviewWordmark={false}
                    imgClassName="h-9 w-auto max-w-full"
                  />
                </div>
                <div className="mt-6 flex items-baseline justify-between gap-2 border-t border-[#E2DDD3] pt-3 text-xs">
                  <span className="font-medium text-[#172B3A]">Monochrome Ink</span>
                  <span className="font-mono-tabular text-[#5B6066]">Invoices · Single-Ink Print</span>
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Logo + Monogram Variations */}
          <div className="mt-10 grid gap-8 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-[#172B3A]">
                Secondary Compact Lockup (Cards, Packaging &amp; Small Spaces)
              </h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="border border-[#E2DDD3] bg-white p-6 text-center">
                  <div className="flex h-24 items-center justify-center">
                    <BrandLogo
                      variant="secondary"
                      tone="light"
                      respectPreviewWordmark={false}
                      imgClassName="h-16 w-auto"
                    />
                  </div>
                  <p className="mt-4 border-t border-[#E2DDD3] pt-2.5 text-xs text-[#5B6066]">
                    Light
                  </p>
                </div>

                <div className="border border-[#172B3A] bg-[#172B3A] p-6 text-center">
                  <div className="flex h-24 items-center justify-center">
                    <BrandLogo
                      variant="secondary"
                      tone="dark"
                      respectPreviewWordmark={false}
                      imgClassName="h-16 w-auto"
                    />
                  </div>
                  <p className="mt-4 border-t border-white/15 pt-2.5 text-xs text-[#C6C0B4]">
                    Dark
                  </p>
                </div>

                <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-6 text-center">
                  <div className="flex h-24 items-center justify-center">
                    <BrandLogo
                      variant="secondary"
                      tone="mono"
                      respectPreviewWordmark={false}
                      imgClassName="h-16 w-auto"
                    />
                  </div>
                  <p className="mt-4 border-t border-[#E2DDD3] pt-2.5 text-xs text-[#5B6066]">
                    Monochrome
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#172B3A]">
                V-Monogram Symbol (Favicon, App Icon &amp; Social Avatar)
              </h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="border border-[#E2DDD3] bg-white p-6 text-center">
                  <div className="flex h-24 items-center justify-center">
                    <BrandLogo variant="monogram" tone="light" imgClassName="h-14 w-14" />
                  </div>
                  <p className="mt-4 border-t border-[#E2DDD3] pt-2.5 text-xs text-[#5B6066]">
                    Light
                  </p>
                </div>

                <div className="border border-[#172B3A] bg-[#172B3A] p-6 text-center">
                  <div className="flex h-24 items-center justify-center">
                    <BrandLogo variant="monogram" tone="dark" imgClassName="h-14 w-14" />
                  </div>
                  <p className="mt-4 border-t border-white/15 pt-2.5 text-xs text-[#C6C0B4]">
                    Dark
                  </p>
                </div>

                <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-6 text-center">
                  <div className="flex h-24 items-center justify-center">
                    <BrandLogo variant="monogram" tone="mono" imgClassName="h-14 w-14" />
                  </div>
                  <p className="mt-4 border-t border-[#E2DDD3] pt-2.5 text-xs text-[#5B6066]">
                    Monochrome
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Clear Space & Minimum Size */}
          <div className="mt-8 grid gap-4 border border-[#E2DDD3] bg-white p-6 sm:grid-cols-3">
            <div>
              <p className="text-xs font-semibold text-[#172B3A]">Minimum Digital Width</p>
              <p className="mt-1 font-mono-tabular text-xs text-[#5B6066]">
                Primary: 120px desktop / 96px mobile · Monogram: 24px
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#172B3A]">Clear-Space Rule</p>
              <p className="mt-1 text-xs text-[#5B6066]">
                Maintain clear margin equal to the cap-height of the wordmark on all four sides.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#172B3A]">Aspect Integrity</p>
              <p className="mt-1 text-xs text-[#5B6066]">
                Scale proportionally via height with <span className="font-mono-tabular">w-auto</span>;
                never stretch, rotate, or add drop shadows.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Color System */}
      <section id="colors" className="border-b border-[#E2DDD3] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="type-small-label text-[#8A6A3B]">02 · Color Architecture</p>
            <h2 className="mt-2 type-section-heading text-[#172B3A]">
              Core Brand Palette &amp; Semantic System Tokens
            </h2>
            <p className="mt-3 type-body text-[#5B6066]">
              Grounded in a 60–30–10 editorial hierarchy: Warm Ivory canvas, Pure White structural
              surfaces, Deep Navy action anchors, and measured Champagne and Forest Green accents.
            </p>
          </div>

          <h3 className="mt-10 text-sm font-semibold text-[#172B3A]">Core Palette (8 Tokens)</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {paletteSpecimens.map((swatch) => (
              <div
                key={swatch.tokenName}
                className="flex flex-col border border-[#E2DDD3] bg-[#F6F4EF]"
              >
                <div
                  className="h-20 w-full border-b border-[#E2DDD3]"
                  style={{ backgroundColor: swatch.hex }}
                  aria-hidden="true"
                />
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-[#172B3A]">{swatch.tokenName}</p>
                      <span className="font-mono-tabular text-xs text-[#5B6066]">{swatch.hex}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#5B6066]">{swatch.role}</p>
                  </div>
                  <p className="mt-3 border-t border-[#E2DDD3] pt-2 font-mono-tabular text-[11px] text-[#5B6066]">
                    {swatch.cssVariable}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <h3 className="mt-12 text-sm font-semibold text-[#172B3A]">
            Semantic UI Tokens (11 Contrast-Verified Roles)
          </h3>
          <div className="mt-4 overflow-x-auto border border-[#E2DDD3]">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#F6F4EF] text-[#5B6066]">
                  <th className="px-4 py-3 font-semibold text-[#172B3A]">Role</th>
                  <th className="px-4 py-3 font-semibold text-[#172B3A]">Swatch</th>
                  <th className="px-4 py-3 font-semibold text-[#172B3A]">CSS Variable</th>
                  <th className="px-4 py-3 font-semibold text-[#172B3A]">Contrast Note</th>
                  <th className="px-4 py-3 font-semibold text-[#172B3A]">Application</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DDD3] bg-white">
                {semanticColorSpecimens.map((token) => (
                  <tr key={token.semanticRole}>
                    <td className="px-4 py-3 font-medium text-[#172B3A] whitespace-nowrap">
                      {token.semanticRole}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-5 w-5 border border-[#CCC4B6]"
                          style={{ backgroundColor: token.hex }}
                        />
                        <span className="font-mono-tabular text-[#202326]">{token.hex}</span>
                        {token.surfaceHex && (
                          <>
                            <span
                              aria-hidden="true"
                              className="ml-1 h-5 w-5 border border-[#CCC4B6]"
                              style={{ backgroundColor: token.surfaceHex }}
                            />
                            <span className="font-mono-tabular text-[#5B6066]">
                              {token.surfaceHex}
                            </span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[#5B6066] whitespace-nowrap">
                      {token.cssVariable}
                    </td>
                    <td className="px-4 py-3 text-[#5B6066]">{token.contrastNote}</td>
                    <td className="px-4 py-3 text-[#5B6066]">{token.usage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3. Typography System */}
      <section id="typography" className="border-b border-[#E2DDD3] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-5">
              <p className="type-small-label text-[#8A6A3B]">03 · Typography System</p>
              <h2 className="mt-2 type-section-heading text-[#172B3A]">
                Nine-Role Editorial &amp; Commerce Scale
              </h2>
              <p className="mt-3 type-body text-[#5B6066]">
                Cormorant Garamond anchors display moments with poise, Plus Jakarta Sans provides
                crisp Indian e-commerce readability across mobile and desktop, and IBM Plex Mono
                aligns INR prices, SKU identifiers, and GST breakdowns using tabular numerals.
              </p>

              <div className="mt-6 space-y-3 border-t border-[#E2DDD3] pt-5 text-xs">
                <div className="flex justify-between gap-4">
                  <span className="text-[#5B6066]">Display Serif</span>
                  <span className="font-medium text-[#172B3A]">
                    {config.theme.typography.displayFont}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#5B6066]">Interface &amp; Body Sans</span>
                  <span className="font-medium text-[#172B3A]">
                    {config.theme.typography.bodyFont}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#5B6066]">Numerical &amp; Technical Mono</span>
                  <span className="font-medium text-[#172B3A]">
                    {config.theme.typography.monoFont}
                  </span>
                </div>
              </div>
            </div>

            <div className="min-w-0 divide-y divide-[#E2DDD3] border border-[#E2DDD3] bg-white lg:col-span-7">
              {typographySpecimens.map((specimen) => (
                <div key={specimen.tokenKey} className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#172B3A]">{specimen.role}</span>
                    <span className="break-words font-mono-tabular text-[#5B6066]">
                      .{config.theme.typographyScale[specimen.tokenKey].className} · {specimen.spec}
                    </span>
                  </div>
                  <p className={`mt-3 break-words ${specimen.className}`}>{specimen.sample}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Buttons & Form Inputs */}
      <section id="components" className="border-b border-[#E2DDD3] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="type-small-label text-[#8A6A3B]">04 · Interactive Controls</p>
            <h2 className="mt-2 type-section-heading text-[#172B3A]">
              Buttons, Input Surfaces &amp; Semantic Feedback
            </h2>
            <p className="mt-3 type-body text-[#5B6066]">
              Controls adhere to an architectural 2px corner radius, 44px minimum touch targets on
              primary actions, and restrained hover states without glossy gradients.
            </p>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-12">
            {/* Buttons */}
            <div className="min-w-0 border border-[#E2DDD3] bg-[#F6F4EF] p-6 sm:p-8 lg:col-span-6">
              <h3 className="text-sm font-semibold text-[#172B3A]">Button Variants &amp; Sizes</h3>
              <p className="mt-1 text-xs text-[#5B6066]">
                Use Primary Navy for the single highest-intent action per viewport.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Button variant="primary">Primary Navy</Button>
                <Button variant="forest">Forest Accent</Button>
                <Button variant="champagne">Champagne</Button>
                <Button variant="outline">Outline Navy</Button>
                <Button variant="subtle">Subtle Surface</Button>
                <Button variant="ghost">Ghost</Button>
              </div>

              <div className="mt-8 border-t border-[#E2DDD3] pt-6">
                <p className="text-xs font-medium text-[#5B6066]">Scale &amp; Disabled State</p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button variant="primary" size="sm">
                    Small (40px)
                  </Button>
                  <Button variant="primary" size="md">
                    Medium (44px)
                  </Button>
                  <Button variant="primary" size="lg">
                    Large (48px)
                  </Button>
                  <Button variant="primary" disabled>
                    Disabled
                  </Button>
                </div>
              </div>
            </div>

            {/* Inputs & Semantic States */}
            <div className="min-w-0 border border-[#E2DDD3] bg-[#F6F4EF] p-6 sm:p-8 lg:col-span-6">
              <h3 className="text-sm font-semibold text-[#172B3A]">
                Form Inputs &amp; Validation Feedback
              </h3>
              <div className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="specimen-input-default"
                      className="mb-1.5 block text-xs font-medium text-[#172B3A]"
                    >
                      Standard Input
                    </label>
                    <Input
                      id="specimen-input-default"
                      defaultValue="Bengaluru · 560001"
                      readOnly
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="specimen-input-disabled"
                      className="mb-1.5 block text-xs font-medium text-[#5B6066]"
                    >
                      Disabled Field
                    </label>
                    <Input
                      id="specimen-input-disabled"
                      value="Managed by future Auth phase"
                      disabled
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="specimen-textarea"
                    className="mb-1.5 block text-xs font-medium text-[#172B3A]"
                  >
                    Multi-line Editorial Note
                  </label>
                  <Textarea
                    id="specimen-textarea"
                    rows={2}
                    defaultValue="Handloom weave specifications and garment care instructions."
                    readOnly
                  />
                </div>

                <div className="grid gap-2.5 pt-2 text-xs">
                  <div className="border border-[#263D32] bg-[#EDF2EF] px-3.5 py-2.5 text-[#263D32]">
                    Success — Configuration validated against Zod schema.
                  </div>
                  <div className="border border-[#8F6526] bg-[#FBF6EC] px-3.5 py-2.5 text-[#8F6526]">
                    Warning — Preview changes remain in memory until backend CMS connects.
                  </div>
                  <div className="border border-[#8C2D2D] bg-[#F9EFEF] px-3.5 py-2.5 text-[#8C2D2D]">
                    Error — Invalid hex color token supplied to palette field.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Icon Treatment & Border / Spacing System */}
      <section id="icons-grid" className="border-b border-[#E2DDD3] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            {/* Icon Treatment */}
            <div className="min-w-0 lg:col-span-6">
              <p className="type-small-label text-[#8A6A3B]">05 · Iconography</p>
              <h2 className="mt-2 type-section-heading text-[#172B3A]">
                Functional Lucide Line Treatment
              </h2>
              <p className="mt-3 type-body text-[#5B6066]">
                Icons are reserved for interactive controls and navigation cues at a uniform{' '}
                <span className="font-mono-tabular">1.5px</span> stroke width. Never place decorative
                icons next to static editorial headings or card titles.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {ICON_SPECIMENS.map(({ name, Icon, role }) => (
                  <div
                    key={name}
                    className="min-w-0 border border-[#E2DDD3] bg-white p-4"
                  >
                    <Icon className="h-5 w-5 text-[#172B3A]" strokeWidth={1.5} aria-hidden="true" />
                    <p className="mt-3 text-xs font-semibold text-[#172B3A]">{name}</p>
                    <p className="mt-0.5 text-[11px] text-[#5B6066]">{role}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Borders & Spacing System */}
            <div className="min-w-0 lg:col-span-6">
              <p className="type-small-label text-[#8A6A3B]">06 · Borders &amp; Spacing</p>
              <h2 className="mt-2 type-section-heading text-[#172B3A]">
                Architectural Hairlines &amp; 8px Rhythm
              </h2>
              <p className="mt-3 type-body text-[#5B6066]">
                Single-elevation containment replaces nested shadows. Structural panels pair{' '}
                <span className="font-mono-tabular">1px</span> Warm Border hairlines with a crisp{' '}
                <span className="font-mono-tabular">2px</span> corner radius across an{' '}
                <span className="font-mono-tabular">8px</span> spatial grid.
              </p>

              <div className="mt-6 border border-[#E2DDD3] bg-white p-5 sm:p-6 space-y-4">
                {SPACING_TOKENS.map((space) => (
                  <div key={space.label} className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <span className="w-12 sm:w-16 shrink-0 font-mono-tabular text-xs font-medium text-[#172B3A]">
                      {space.px}px
                    </span>
                    <div
                      aria-hidden="true"
                      className="h-3 shrink-0 bg-[#172B3A] max-w-[96px] sm:max-w-[160px]"
                      style={{ width: `${Math.min(space.px * 2.2, 160)}px` }}
                    />
                    <span className="min-w-0 flex-1 truncate text-xs text-[#5B6066]">
                      {space.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Photography Direction */}
      <section id="photography" className="border-b border-[#E2DDD3] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="type-small-label text-[#8A6A3B]">07 · Photography &amp; Art Direction</p>
            <h2 className="mt-2 type-section-heading text-[#172B3A]">
              Natural Daylight, Tactile Stone &amp; Unhurried Framing
            </h2>
            <p className="mt-3 type-body text-[#5B6066]">
              Every campaign frame and future product catalogue image follows unified lighting and
              material direction so fashion, home, kitchen, and lifestyle departments feel cohesive.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-5">
              <p className="text-xs font-semibold text-[#172B3A]">Lighting</p>
              <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
                {photographyDirection.artDirection.lighting}
              </p>
            </div>
            <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-5">
              <p className="text-xs font-semibold text-[#172B3A]">Surfaces</p>
              <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
                {photographyDirection.artDirection.surfaces}
              </p>
            </div>
            <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-5">
              <p className="text-xs font-semibold text-[#172B3A]">Palette Harmony</p>
              <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
                {photographyDirection.artDirection.paletteHarmony}
              </p>
            </div>
            <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-5">
              <p className="text-xs font-semibold text-[#172B3A]">Framing Ratios</p>
              <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
                {photographyDirection.artDirection.framing}
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {photographyDirection.referenceAssets.map((asset) => (
              <figure key={asset.id} className="border border-[#E2DDD3] bg-[#F6F4EF]">
                <div className="aspect-16/10 w-full overflow-hidden bg-[#E8E3DA]">
                  <img
                    src={asset.path}
                    alt={asset.role}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <figcaption className="p-4">
                  <p className="text-xs font-semibold text-[#172B3A]">{asset.role}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#5B6066]">{asset.notes}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Brand Asset Library & Brand Usage Examples */}
      <section id="assets-usage" className="py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="type-small-label text-[#8A6A3B]">
              08 · Brand Asset Library &amp; Usage Examples
            </p>
            <h2 className="mt-2 type-section-heading text-[#172B3A]">
              Browser Identity, Social Cards, Banners &amp; Pattern System
            </h2>
            <p className="mt-3 type-body text-[#5B6066]">
              Stored under <span className="font-mono-tabular">src/assets/brand/</span> and mapped
              through centralized configuration so future Admin CMS updates require zero code edits.
            </p>
          </div>

          {/* Social Share Card + Browser Identity + Loom Pattern */}
          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <div className="min-w-0 border border-[#E2DDD3] bg-white p-5 lg:col-span-7">
              <p className="text-xs font-semibold text-[#172B3A]">
                Open Graph Social Sharing Card (1200×630)
              </p>
              <div className="mt-3 overflow-hidden border border-[#E2DDD3]">
                <img
                  src={config.brand.assets.socialShareImage}
                  alt="VEYORA Open Graph default social sharing preview"
                  referrerPolicy="no-referrer"
                  className="block w-full h-auto"
                />
              </div>
              <p className="mt-3 break-all font-mono-tabular text-[11px] text-[#5B6066]">
                {config.brand.assets.socialShareImage}
              </p>
            </div>

            <div className="min-w-0 flex flex-col gap-6 lg:col-span-5">
              <div className="min-w-0 border border-[#E2DDD3] bg-white p-5">
                <p className="text-xs font-semibold text-[#172B3A]">
                  Favicon, Mask Icon &amp; Social Avatar
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-5">
                  <div className="text-center">
                    <img
                      src={config.brand.assets.faviconSvg}
                      alt="VEYORA primary favicon"
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 object-contain"
                    />
                    <p className="mt-1.5 font-mono-tabular text-[11px] text-[#5B6066]">Favicon</p>
                  </div>
                  <div className="text-center">
                    <div className="flex h-12 w-12 items-center justify-center border border-[#E2DDD3] bg-[#F6F4EF] p-1.5">
                      <img
                        src={config.brand.assets.faviconMaskSvg}
                        alt="VEYORA monochrome safari mask icon"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <p className="mt-1.5 font-mono-tabular text-[11px] text-[#5B6066]">Mask</p>
                  </div>
                  <div className="text-center">
                    <img
                      src={config.brand.assets.socialAvatar}
                      alt="VEYORA square social profile avatar"
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 object-contain"
                    />
                    <p className="mt-1.5 font-mono-tabular text-[11px] text-[#5B6066]">Avatar</p>
                  </div>
                </div>
                <p className="mt-4 break-all border-t border-[#E2DDD3] pt-3 font-mono-tabular text-[11px] text-[#5B6066]">
                  Theme Color: {config.brand.browserIdentity.themeColor} · Manifest:{' '}
                  {config.brand.assets.manifestPath}
                </p>
              </div>

              <div className="min-w-0 border border-[#E2DDD3] bg-white p-5 flex-1">
                <p className="text-xs font-semibold text-[#172B3A]">
                  Architectural Loom Grid Pattern (Subtle Texture)
                </p>
                <div
                  aria-label="VEYORA subtle loom grid pattern preview"
                  className="mt-3 h-28 w-full border border-[#E2DDD3]"
                  style={{
                    backgroundColor: '#F6F4EF',
                    backgroundImage: `url(${config.brand.assets.loomPattern})`,
                    backgroundSize: '80px 80px',
                  }}
                />
                <p className="mt-3 break-all font-mono-tabular text-[11px] text-[#5B6066]">
                  {config.brand.assets.loomPattern}
                </p>
              </div>
            </div>
          </div>

          {/* Editorial Banners */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="min-w-0 border border-[#E2DDD3] bg-white p-5">
              <p className="text-xs font-semibold text-[#172B3A]">Editorial Campaign Banner · Light</p>
              <div className="mt-3 overflow-hidden border border-[#E2DDD3]">
                <img
                  src={config.brand.assets.editorialBannerLight}
                  alt="VEYORA light editorial campaign banner"
                  referrerPolicy="no-referrer"
                  className="block w-full h-auto"
                />
              </div>
              <p className="mt-2.5 break-all font-mono-tabular text-[11px] text-[#5B6066]">
                {config.brand.assets.editorialBannerLight}
              </p>
            </div>

            <div className="min-w-0 border border-[#E2DDD3] bg-white p-5">
              <p className="text-xs font-semibold text-[#172B3A]">Editorial Campaign Banner · Dark</p>
              <div className="mt-3 overflow-hidden border border-[#172B3A]">
                <img
                  src={config.brand.assets.editorialBannerDark}
                  alt="VEYORA dark editorial campaign banner"
                  referrerPolicy="no-referrer"
                  className="block w-full h-auto"
                />
              </div>
              <p className="mt-2.5 break-all font-mono-tabular text-[11px] text-[#5B6066]">
                {config.brand.assets.editorialBannerDark}
              </p>
            </div>
          </div>

          {/* Brand Usage Examples: Packaging Specimen + Governance Matrix */}
          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <div className="min-w-0 border border-[#172B3A] bg-[#172B3A] p-8 text-[#F6F4EF] lg:col-span-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-4">
                <BrandLogo
                  variant="secondary"
                  tone="dark"
                  respectPreviewWordmark={false}
                  imgClassName="h-14 w-auto"
                />
                <span className="font-mono-tabular text-[11px] text-[#B89563]">
                  GARMENT CARE · BOX SLEEVE
                </span>
              </div>
              <div className="mt-10 border-t border-white/15 pt-5">
                <p className="font-display text-2xl text-white">Curated for Everyday Living.</p>
                <p className="mt-2 text-xs leading-relaxed text-[#C6C0B4]">
                  Application specimen for woven garment neck labels, rigid gift boxes, and GST
                  dispatch stationery across India.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              <div className="border border-[#E2DDD3] bg-white p-6">
                <p className="text-xs font-semibold text-[#263D32]">Recommended Usage (Do)</p>
                <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#5B6066]">
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#263D32]" aria-hidden="true" />
                    <span>Pair the Primary Logo with generous Warm Ivory or Deep Navy clear space.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#263D32]" aria-hidden="true" />
                    <span>Use tabular monospace numerals for all INR prices, GST notes, and SKUs.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#263D32]" aria-hidden="true" />
                    <span>Reference logos and colors strictly via centralized config tokens.</span>
                  </li>
                </ul>
              </div>

              <div className="border border-[#E2DDD3] bg-white p-6">
                <p className="text-xs font-semibold text-[#8C2D2D]">Restricted Usage (Avoid)</p>
                <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#5B6066]">
                  <li className="flex items-start gap-2">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8C2D2D]" aria-hidden="true" />
                    <span>Do not recolor the monogram outside Deep Navy, Warm Ivory, Champagne, or Ink.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8C2D2D]" aria-hidden="true" />
                    <span>Do not place promotional sale badges, countdowns, or neon gradients on imagery.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8C2D2D]" aria-hidden="true" />
                    <span>Do not substitute unstyled plain text where the vector Primary Logo belongs.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2DDD3] pt-6 text-xs text-[#5B6066]">
            <p>
              Inspect live CMS-ready configuration fields and preview validation inside the Admin
              Foundation.
            </p>
            <div className="flex items-center gap-4">
              <Link
                to="/admin/settings"
                className="font-medium text-[#172B3A] underline-offset-4 hover:underline"
              >
                Open Storefront Settings
              </Link>
              <Link
                to="/"
                className="font-medium text-[#172B3A] underline-offset-4 hover:underline"
              >
                Return to Home
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
