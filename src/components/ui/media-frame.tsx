import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '../../lib/utils';

interface MediaFrameProps {
  src?: string;
  alt: string;
  aspectClassName?: string;
  className?: string;
  imgClassName?: string;
  fallbackTitle?: string;
}

export function MediaFrame({
  src,
  alt,
  aspectClassName = 'aspect-[4/3]',
  className,
  imgClassName,
  fallbackTitle = 'VEYORA Editorial Frame',
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-[#EDE9E0]',
        aspectClassName,
        className,
      )}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={cn('h-full w-full object-cover', imgClassName)}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 border border-[#E2DDD3] bg-[#F6F4EF] p-6 text-center">
          <ImageOff className="h-5 w-5 text-[#B89563]" aria-hidden="true" />
          <p className="font-display text-lg text-[#172B3A]">{fallbackTitle}</p>
          <p className="max-w-xs text-xs text-[#5B6066]">{alt}</p>
        </div>
      )}
    </div>
  );
}
