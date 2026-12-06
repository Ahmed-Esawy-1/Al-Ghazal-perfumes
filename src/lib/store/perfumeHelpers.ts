import { Perfume, PerfumeVariant } from '../../types/store';

export function getPerfumeVariants(perfume: Perfume): PerfumeVariant[] {
  if (perfume.variants && perfume.variants.length > 0) {
    return perfume.variants;
  }
  return [
    {
      label: perfume.size,
      price: perfume.price,
      originalPrice: perfume.originalPrice ?? null,
      inStock: perfume.inStock,
    },
  ];
}

export function isVariantDiscounted(variant: PerfumeVariant): boolean {
  return (
    variant.originalPrice != null &&
    Number.isFinite(variant.originalPrice) &&
    variant.originalPrice > variant.price
  );
}

/**
 * Returns true if the perfume has a before/after discount price either at the
 * product level or on any of its size/sample variants.
 */
export function hasBeforeAfterDiscount(perfume: Perfume): boolean {
  if (
    perfume.originalPrice != null &&
    Number.isFinite(perfume.originalPrice) &&
    perfume.originalPrice > perfume.price
  ) {
    return true;
  }
  return Boolean(perfume.variants?.some((v) => isVariantDiscounted(v)));
}

export function getPreferredDefaultVariant(
  perfume: Perfume,
  pickedLabel?: string,
  preferDiscounted = false
): PerfumeVariant {
  const variants = getPerfumeVariants(perfume);
  if (pickedLabel) {
    const matched = variants.find((v) => v.label === pickedLabel);
    if (matched) return matched;
  }
  if (preferDiscounted) {
    const discounted = variants.find((v) => isVariantDiscounted(v));
    if (discounted) return discounted;
  }
  return variants[0];
}

export function getDiscountSummary(
  price: number,
  originalPrice?: number | null
): { percent: number; saved: number } | null {
  if (
    originalPrice == null ||
    !Number.isFinite(originalPrice) ||
    originalPrice <= price ||
    originalPrice <= 0
  ) {
    return null;
  }
  const saved = Math.round(originalPrice - price);
  const percent = Math.max(1, Math.round((saved / originalPrice) * 100));
  return { percent, saved };
}
