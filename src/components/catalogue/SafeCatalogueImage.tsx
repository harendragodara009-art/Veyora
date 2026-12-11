import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { isValidHttpsImageUrl } from '../../schemas/catalogue.schema';
import { cn } from '../../lib/utils';

interface SafeCatalogueImageProps {
  src?: string | null;
  alt: string;
  aspectClassName?: string;
  className?: string;
  allowLocalAsset?: boolean;
  fallbackLabel?: string;
  eager?: boolean;
}

export function SafeCatalogueImage({
  src,
  alt,
  aspectClassName = 'aspect-[3/4]',
  className,
  allowLocalAsset = false,
  fallbackLabel,
  eager = false,
}: SafeCatalogueImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const trimmed = (src ?? '').trim();
  const isSafe =
    trimmed.length > 0 &&
    (isValidHttpsImageUrl(trimmed) || (allowLocalAsset && trimmed.startsWith('/')));

  if (!isSafe || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex w-full flex-col items-center justify-center border border-[#E2DDD3] bg-[#F6F4EF] px-4 text-center text-[#5B6066]',
          aspectClassName,
          className,
        )}
      >
        <ImageOff className="h-5 w-5 text-[#B89563]" aria-hidden="true" />
        <span className="mt-2 max-w-[18ch] text-xs leading-snug text-[#5B6066]">
          {fallbackLabel ?? (failed ? 'Image unavailable' : 'No imagery attached')}
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden bg-[#F6F4EF]',
        aspectClassName,
        className,
      )}
    >
      <img
        src={trimmed}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
