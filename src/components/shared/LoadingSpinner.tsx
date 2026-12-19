interface LoadingSpinnerProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  minHeightClass?: string;
}

const SIZE_CLASSES: Record<NonNullable<LoadingSpinnerProps['size']>, string> = {
  sm: 'w-5 h-5 border-2',
  md: 'w-9 h-9 border-2',
  lg: 'w-11 h-11 border-[3px]',
};

export function LoadingSpinner({
  label,
  size = 'md',
  className = '',
  minHeightClass = 'min-h-[200px]',
}: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full flex flex-col items-center justify-center gap-3.5 text-center ${minHeightClass} ${className}`}
    >
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className={`${SIZE_CLASSES[size]} rounded-full border-accent/20 border-t-accent animate-spin`}
        />
      </div>
      {label ? (
        <span className="text-xs sm:text-sm font-medium text-ink-muted tracking-wide">
          {label}
        </span>
      ) : (
        <span className="sr-only">جاري التحميل...</span>
      )}
    </div>
  );
}
