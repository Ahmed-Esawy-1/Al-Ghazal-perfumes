import { memo, useEffect, useState } from 'react';

export const DEFAULT_BRAND_LOGO_PATH = '/elghazal-logo.webp';

interface BrandMarkProps {
  logoUrl?: string;
  brandName: string;
  sizeClass?: string;
}

export const BrandMark = memo(function BrandMark({
  logoUrl,
  brandName,
  sizeClass = 'w-14 h-9',
}: BrandMarkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedLogo = logoUrl?.trim() || DEFAULT_BRAND_LOGO_PATH;

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedLogo]);

  if (resolvedLogo && !imgFailed) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-lg overflow-hidden border border-border bg-[#FAF8F5] p-0.5 shrink-0 ${sizeClass}`}
      >
        <img
          src={resolvedLogo}
          alt={brandName}
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain object-center"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-lg border border-accent/35 bg-surface text-accent shrink-0 ${sizeClass}`}
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-[70%] h-[70%]"
      >
        <path
          d="M18 4L29 15.5L18 32L7 15.5L18 4Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 15.5L18 9.5L23.5 15.5L18 25.5L12.5 15.5Z"
          fill="currentColor"
          fillOpacity="0.18"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <circle cx="18" cy="15.5" r="2" fill="currentColor" />
      </svg>
    </span>
  );
});
