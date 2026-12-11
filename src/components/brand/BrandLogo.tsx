import { useState } from 'react';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { cn } from '../../lib/utils';

export type BrandLogoVariant = 'primary' | 'secondary' | 'monogram';
export type BrandLogoTone = 'light' | 'dark' | 'mono';

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  tone?: BrandLogoTone;
  className?: string;
  imgClassName?: string;
  /**
   * When true (default for live storefront/admin lockups), if the in-memory CMS
   * preview overrides brand.logoText away from "VEYORA", render the edited
   * wordmark text alongside the monogram so preview edits remain visible.
   */
  respectPreviewWordmark?: boolean;
  decorative?: boolean;
}

export function BrandLogo({
  variant = 'primary',
  tone = 'light',
  className,
  imgClassName,
  respectPreviewWordmark = true,
  decorative = false,
}: BrandLogoProps) {
  const { config } = useStorefrontConfig();
  const [imgFailed, setImgFailed] = useState(false);

  const assetMap: Record<BrandLogoVariant, Record<BrandLogoTone, string>> = {
    primary: {
      light: config.brand.assets.primaryLogoLight,
      dark: config.brand.assets.primaryLogoDark,
      mono: config.brand.assets.primaryLogoMono,
    },
    secondary: {
      light: config.brand.assets.secondaryLogoLight,
      dark: config.brand.assets.secondaryLogoDark,
      mono: config.brand.assets.secondaryLogoMono,
    },
    monogram: {
      light: config.brand.assets.monogramLight,
      dark: config.brand.assets.monogramDark,
      mono: config.brand.assets.monogramMono,
    },
  };

  const src = assetMap[variant][tone];
  const isCustomWordmark =
    respectPreviewWordmark &&
    variant !== 'monogram' &&
    config.brand.logoText.trim().toUpperCase() !== 'VEYORA';

  const toneTextClass =
    tone === 'dark' ? 'text-white' : tone === 'mono' ? 'text-[#202326]' : 'text-[#172B3A]';

  if (isCustomWordmark || imgFailed) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-2.5 whitespace-nowrap shrink-0',
          toneTextClass,
          className,
        )}
      >
        {variant === 'monogram' ? (
          <span className="font-display text-2xl font-semibold tracking-tight">
            {config.brand.logoText.charAt(0).toUpperCase()}
          </span>
        ) : (
          <>
            {!imgFailed && (
              <img
                src={assetMap.monogram[tone]}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="h-6 w-6 object-contain shrink-0"
              />
            )}
            <span className="font-display text-2xl font-semibold tracking-[0.22em]">
              {config.brand.logoText}
            </span>
          </>
        )}
      </span>
    );
  }

  const altText = decorative
    ? ''
    : variant === 'monogram'
      ? `${config.brand.name} V-monogram`
      : variant === 'secondary'
        ? `${config.brand.name} compact emblem and wordmark`
        : config.brand.logoMarkAlt;

  return (
    <span className={cn('inline-flex items-center shrink-0', className)}>
      <img
        src={src}
        alt={altText}
        aria-hidden={decorative ? true : undefined}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={cn('block object-contain select-none', imgClassName)}
      />
    </span>
  );
}
