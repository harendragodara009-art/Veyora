import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { buttonVariants } from '../ui/button';
import { Separator } from '../ui/separator';
import { cn } from '../../lib/utils';

export interface RoutePlaceholderProps {
  surfaceLabel: string;
  routePattern: string;
  resolvedParam?: string;
  title: string;
  description: string;
  plannedCapabilities: string[];
  schemaFields: string[];
  futureIntegrations: string[];
  primaryAction?: { label: string; to: string };
  secondaryAction?: { label: string; to: string };
}

export function RoutePlaceholder({
  surfaceLabel,
  routePattern,
  resolvedParam,
  title,
  description,
  plannedCapabilities,
  schemaFields,
  futureIntegrations,
  primaryAction,
  secondaryAction,
}: RoutePlaceholderProps) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="border border-[#E2DDD3] bg-white p-6 sm:p-10 lg:p-12">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5B6066]">
          <span>{surfaceLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-[#172B3A]">{routePattern}</span>
          {resolvedParam && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#263D32]">Active param: {resolvedParam}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>Phase 01 Route Shell</span>
        </div>

        <h1 className="mt-4 font-display text-4xl font-medium tracking-tight text-[#172B3A] sm:text-5xl">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5B6066]">
          {description}
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          {primaryAction && (
            <Link
              to={primaryAction.to}
              className={cn(buttonVariants({ variant: 'primary', size: 'md' }))}
            >
              {primaryAction.label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          {secondaryAction && (
            <Link
              to={secondaryAction.to}
              className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}
            >
              {secondaryAction.label}
            </Link>
          )}
        </div>

        <Separator className="my-10" />

        <div className="grid gap-10 lg:grid-cols-3">
          <div>
            <h2 className="text-xs font-semibold tracking-wider text-[#B89563]">
              01. Planned Module Scope
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#202326]">
              {plannedCapabilities.map((item) => (
                <li key={item} className="border-b border-[#F0ECE3] pb-2.5 last:border-b-0">
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-wider text-[#B89563]">
              02. Typed Schema Contract Ready
            </h2>
            <ul className="mt-4 space-y-2 font-mono-tabular text-xs text-[#172B3A]">
              {schemaFields.map((field) => (
                <li key={field} className="border-b border-[#F0ECE3] pb-2 last:border-b-0">
                  {field}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-wider text-[#B89563]">
              03. Deferred Service Integrations
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[#5B6066]">
              {futureIntegrations.map((integration) => (
                <li
                  key={integration}
                  className="border-b border-[#F0ECE3] pb-2.5 last:border-b-0"
                >
                  {integration}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-[#5B6066]">
              No fabricated catalogue items, mock orders, or live third-party connections are
              simulated in Phase 01.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
