import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import {
  adminRoutePaths,
  customerRouteBlueprints,
  getOrderedVisibleSections,
} from '../../config';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { DesignSystemShowcase } from '../../components/foundation/DesignSystemShowcase';
import { buttonVariants } from '../../components/ui/button';
import { MediaFrame } from '../../components/ui/media-frame';
import { cn } from '../../lib/utils';

export function HomePage() {
  const { config } = useStorefrontConfig();
  const visibleSections = getOrderedVisibleSections(config.homepage.sections);

  const renderSection = (sectionId: (typeof visibleSections)[number]['id']) => {
    switch (sectionId) {
      case 'editorial-hero':
        return (
          <section
            key={sectionId}
            aria-labelledby="veyora-hero-heading"
            className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20"
          >
            <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col justify-between lg:col-span-5">
                <div>
                  <p className="text-xs font-medium text-[#9E7C4C]">
                    {config.homepage.hero.kicker}
                  </p>
                  <h1
                    id="veyora-hero-heading"
                    className="mt-4 font-display text-5xl font-medium leading-[1.06] tracking-tight text-[#172B3A] sm:text-6xl"
                  >
                    {config.homepage.hero.headline}
                  </h1>
                  <p className="mt-6 max-w-lg text-base leading-relaxed text-[#5B6066]">
                    {config.homepage.hero.description}
                  </p>

                  <div className="mt-9 flex flex-wrap gap-3">
                    <Link
                      to={config.homepage.hero.primaryCtaTo}
                      className={cn(buttonVariants({ variant: 'primary', size: 'md' }))}
                    >
                      {config.homepage.hero.primaryCtaLabel}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to={config.homepage.hero.secondaryCtaTo}
                      className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}
                    >
                      {config.homepage.hero.secondaryCtaLabel}
                    </Link>
                  </div>
                </div>

                <div className="mt-12 grid grid-cols-3 gap-4 border-t border-[#E2DDD3] pt-6">
                  <div>
                    <p className="font-mono-tabular text-lg font-medium text-[#172B3A]">
                      {customerRouteBlueprints.length}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5B6066]">Customer Routes</p>
                  </div>
                  <div>
                    <p className="font-mono-tabular text-lg font-medium text-[#172B3A]">
                      {adminRoutePaths.length}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5B6066]">Admin Routes</p>
                  </div>
                  <div>
                    <p className="font-mono-tabular text-lg font-medium text-[#172B3A]">
                      {config.brand.currency}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5B6066]">India First</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <MediaFrame
                  src={config.homepage.hero.imagePath}
                  alt={config.homepage.hero.imageAlt}
                  aspectClassName="aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[500px]"
                  fallbackTitle="VEYORA Editorial Gallery"
                />
              </div>
            </div>
          </section>
        );

      case 'category-pillars':
        return (
          <section
            key={sectionId}
            aria-labelledby="category-pillars-heading"
            className="border-t border-[#E2DDD3] bg-[#F6F4EF] py-20 lg:py-24"
          >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div className="max-w-2xl">
                  <p className="text-xs font-medium text-[#9E7C4C]">
                    Multi-Category Taxonomy · CMS Ready
                  </p>
                  <h2
                    id="category-pillars-heading"
                    className="mt-2 font-display text-3xl font-medium tracking-tight text-[#172B3A] sm:text-4xl"
                  >
                    {config.homepage.pillarsHeading}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#5B6066] sm:text-base">
                    {config.homepage.pillarsSubheading}
                  </p>
                </div>

                <Link
                  to="/search"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#172B3A] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
                >
                  Open Semantic Discovery
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-12 grid gap-8 md:grid-cols-3">
                {config.homepage.pillars.map((pillar) => (
                  <article
                    key={pillar.slug}
                    className="group flex flex-col border border-[#E2DDD3] bg-white transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <MediaFrame
                      src={pillar.imagePath}
                      alt={pillar.imageAlt ?? pillar.name}
                      aspectClassName="aspect-[4/3]"
                      fallbackTitle={pillar.name}
                    />
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <p className="text-xs text-[#5B6066]">{pillar.launchStage}</p>
                        <h3 className="mt-2 font-display text-2xl font-medium text-[#172B3A]">
                          {pillar.name}
                        </h3>
                        <p className="mt-3 text-sm leading-relaxed text-[#5B6066]">
                          {pillar.summary}
                        </p>
                      </div>

                      <div className="mt-6 border-t border-[#F0ECE3] pt-4">
                        <p className="text-xs text-[#5B6066]">
                          {pillar.subcategories.join(' · ')}
                        </p>
                        <Link
                          to={`/category/${pillar.slug}`}
                          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A] transition-colors group-hover:text-[#263D32]"
                        >
                          Inspect Route Shell
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        );

      case 'design-system':
        return <DesignSystemShowcase key={sectionId} />;

      case 'architecture-blueprint':
        return (
          <section
            key={sectionId}
            aria-labelledby="route-architecture-heading"
            className="border-t border-[#E2DDD3] bg-[#F6F4EF] py-20 lg:py-24"
          >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[#9E7C4C]">
                  Phase 01 Deliverable · Route & CMS Readiness
                </p>
                <h2
                  id="route-architecture-heading"
                  className="mt-2 font-display text-3xl font-medium tracking-tight text-[#172B3A] sm:text-4xl"
                >
                  Storefront & Admin Route Architecture
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#5B6066] sm:text-base">
                  All customer and protected admin routes are established upfront with strict
                  separation between implemented Phase 01 foundation and deferred commerce modules.
                </p>
              </div>

              <div className="mt-12 grid gap-8 lg:grid-cols-12">
                <div className="border border-[#E2DDD3] bg-white p-6 sm:p-8 lg:col-span-7">
                  <h3 className="text-sm font-semibold text-[#172B3A]">
                    Customer Storefront Routes ({customerRouteBlueprints.length})
                  </h3>
                  <div className="mt-5 divide-y divide-[#F0ECE3]">
                    {customerRouteBlueprints.map((route) => (
                      <div
                        key={route.path}
                        className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <Link
                            to={route.samplePath}
                            className="font-mono-tabular text-xs font-medium text-[#172B3A] underline-offset-4 hover:underline"
                          >
                            {route.path}
                          </Link>
                          <p className="mt-0.5 text-xs text-[#5B6066]">{route.summary}</p>
                        </div>
                        <span className="shrink-0 text-xs text-[#263D32]">
                          {route.phaseStatus}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col justify-between border border-[#E2DDD3] bg-white p-6 sm:p-8 lg:col-span-5">
                  <div>
                    <h3 className="text-sm font-semibold text-[#172B3A]">
                      Protected Admin Architecture ({adminRoutePaths.length})
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
                      Structured behind an authentication boundary prepared for Firebase Auth and
                      role-based Firestore Security Rules in upcoming phases.
                    </p>
                    <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {adminRoutePaths.map((adminPath) => (
                        <li
                          key={adminPath}
                          className="border-b border-[#F0ECE3] pb-2 font-mono-tabular text-xs text-[#172B3A]"
                        >
                          {adminPath}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 border-t border-[#E2DDD3] pt-6">
                    <p className="text-xs leading-relaxed text-[#5B6066]">
                      Edit brand tagline, reorder homepage sections, explore the editable SVG layer
                      studio, or review future integration contracts inside the Admin Foundation.
                    </p>
                    <Link
                      to="/admin/settings"
                      className={cn(
                        buttonVariants({ variant: 'primary', size: 'md' }),
                        'mt-4 w-full',
                      )}
                    >
                      Open Admin Settings Foundation
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
    }
  };

  return <div>{visibleSections.map((section) => renderSection(section.id))}</div>;
}
