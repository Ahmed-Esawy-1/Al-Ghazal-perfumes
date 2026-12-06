import { ChevronDown, MapPin, Search, X } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { smartSearchScore } from '../../lib/store/smartSearch';
import { formatEgpPrice } from '../../lib/store/whatsapp';
import { ShippingRate } from '../../types/store';

interface GovernorateComboboxProps {
  id: string;
  rates: ShippingRate[];
  selectedRateId: string;
  onSelectRateId: (id: string) => void;
  placeholder?: string;
  compact?: boolean;
}

export const GovernorateCombobox = memo(function GovernorateCombobox({
  id,
  rates,
  selectedRateId,
  onSelectRateId,
  placeholder = 'ابحث أو اختر المحافظة...',
  compact = false,
}: GovernorateComboboxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');

  const sortedRates = useMemo(
    () =>
      [...rates]
        .filter((r) => r.isActive)
        .sort((a, b) => a.governorate.localeCompare(b.governorate, 'ar')),
    [rates]
  );

  const selectedRate = useMemo(
    () => sortedRates.find((r) => r.id === selectedRateId) || null,
    [sortedRates, selectedRateId]
  );

  useEffect(() => {
    if (!isOpen && selectedRate) {
      setQuery(selectedRate.governorate);
    } else if (!isOpen && !selectedRate) {
      setQuery('');
    }
  }, [isOpen, selectedRate]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filteredRates = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed || (selectedRate && trimmed === selectedRate.governorate && isOpen)) {
      return sortedRates;
    }
    return sortedRates
      .map((rate) => ({
        rate,
        score: smartSearchScore(trimmed, [rate.governorate, rate.estimatedDays]),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.rate.governorate.localeCompare(b.rate.governorate, 'ar');
      })
      .map((item) => item.rate);
  }, [isOpen, query, selectedRate, sortedRates]);

  const handleSelect = useCallback(
    (rate: ShippingRate) => {
      onSelectRateId(rate.id);
      setQuery(rate.governorate);
      setIsOpen(false);
    },
    [onSelectRateId]
  );

  const handleClear = useCallback(() => {
    onSelectRateId('');
    setQuery('');
    setIsOpen(true);
  }, [onSelectRateId]);

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search
          className={`text-ink-muted absolute right-3 pointer-events-none ${
            compact ? 'w-3.5 h-3.5' : 'w-4 h-4'
          }`}
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-controls={`${id}-listbox`}
          autoComplete="off"
          value={query}
          onFocus={() => setIsOpen(true)}
          onClick={() => setIsOpen(true)}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            setIsOpen(true);
            if (!val.trim() && selectedRateId) {
              onSelectRateId('');
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
            }
          }}
          placeholder={placeholder}
          className={`w-full pr-9 pl-14 rounded-lg border border-border bg-canvas text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent ${
            compact ? 'py-2 text-xs' : 'py-2.5 text-sm'
          }`}
        />
        <div className="absolute left-2 flex items-center gap-1">
          {(query || selectedRateId) && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="مسح اختيار المحافظة"
              className="p-1 rounded text-ink-muted hover:text-ink transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label="عرض قائمة المحافظات"
            className="p-1 rounded text-ink-muted hover:text-ink transition-colors"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          className="absolute z-40 mt-1.5 w-full max-h-56 overflow-y-auto rounded-xl border border-border bg-surface shadow-xl divide-y divide-border/60"
        >
          {filteredRates.length === 0 ? (
            <div className="px-4 py-3 text-xs text-ink-muted text-center">
              لا توجد محافظة مطابقة للاسم المكتوب
            </div>
          ) : (
            filteredRates.map((rate) => {
              const isSelected = rate.id === selectedRateId;
              return (
                <button
                  key={rate.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(rate)}
                  className={`w-full px-3.5 py-2.5 text-right flex items-center justify-between gap-2 transition-colors ${
                    isSelected
                      ? 'bg-accent/10 text-ink font-medium'
                      : 'hover:bg-surface-alt text-ink'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm truncate">{rate.governorate}</div>
                      <div className="text-[11px] text-ink-muted">{rate.estimatedDays}</div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-ink tabular-nums shrink-0">
                    {rate.price === 0 ? 'مجاني' : formatEgpPrice(rate.price)}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
});
