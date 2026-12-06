import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { parseRichTextBlocks, RichTextSpan } from '../../lib/utils/richText';

interface FormattedTextProps {
  text: string;
  compact?: boolean;
  className?: string;
  onReadMore?: () => void;
  readMoreLabel?: string;
}

function renderSpans(spans: RichTextSpan[], keyPrefix: string) {
  return spans.map((span, idx) =>
    span.bold ? (
      <strong key={`${keyPrefix}-${idx}`} className="font-bold text-ink">
        {span.text}
      </strong>
    ) : (
      <span key={`${keyPrefix}-${idx}`}>{span.text}</span>
    )
  );
}

export const FormattedText = memo(function FormattedText({
  text,
  compact = false,
  className = '',
  onReadMore,
  readMoreLabel = 'المزيد',
}: FormattedTextProps) {
  const blocks = useMemo(() => parseRichTextBlocks(text), [text]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useEffect(() => {
    if (!compact || !onReadMore) {
      setIsOverflowing(false);
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const checkOverflow = () => {
      setIsOverflowing(el.scrollHeight > el.clientHeight + 2);
    };

    checkOverflow();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [blocks, compact, onReadMore]);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div>
      <div
        ref={containerRef}
        className={`space-y-2 text-sm text-ink-muted leading-relaxed ${
          compact ? 'max-h-[4.4rem] overflow-hidden' : ''
        } ${className}`}
      >
        {blocks.map((block, index) => {
          if (block.type === 'heading') {
            return (
              <h4 key={index} className="font-bold text-ink text-sm pt-0.5">
                {renderSpans(block.spans, `h-${index}`)}
              </h4>
            );
          }

          if (block.type === 'bullet-list') {
            return (
              <ul key={index} className="list-disc list-inside space-y-1 pr-1">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderSpans(item, `ul-${index}-${itemIdx}`)}</li>
                ))}
              </ul>
            );
          }

          if (block.type === 'ordered-list') {
            return (
              <ol key={index} className="list-decimal list-inside space-y-1 pr-1">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderSpans(item, `ol-${index}-${itemIdx}`)}</li>
                ))}
              </ol>
            );
          }

          return (
            <p key={index} className="whitespace-pre-line">
              {renderSpans(block.spans, `p-${index}`)}
            </p>
          );
        })}
      </div>

      {compact && isOverflowing && onReadMore && (
        <button
          type="button"
          onClick={onReadMore}
          className="mt-1 inline-flex items-center text-xs font-bold text-accent hover:text-accent-hover underline underline-offset-4 transition-colors"
        >
          {readMoreLabel}
        </button>
      )}
    </div>
  );
});
