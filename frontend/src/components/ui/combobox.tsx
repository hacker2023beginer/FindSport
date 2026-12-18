import * as React from 'react';
import * as Popover from '@radix-ui/react-popover';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  keywords?: string;
}

export interface ComboboxProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  clearable?: boolean;
  searchable?: boolean;
  allowCustom?: boolean;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Unified searchable dropdown built on Radix Popover so all filters and selectors share
 * the clean popover-with-search UX, keyboard navigation, and optional custom entry.
 */
const normalizeSearch = (value: string) => value.toLowerCase().replace(/ё/g, 'е');

export function Combobox({
  id,
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  clearable = false,
  searchable,
  allowCustom = false,
  disabled = false,
  required = false,
  className,
  ariaLabel,
}: ComboboxProps) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [highlightIdx, setHighlightIdx] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const listRef = React.useRef<HTMLDivElement | null>(null);

  const showSearch = searchable ?? (options.length > 6 || allowCustom);
  const selectedOption = React.useMemo(
    () =>
      options.find((opt) => opt.value === value) ??
      (value ? options.find((opt) => normalizeSearch(opt.value) === normalizeSearch(value)) : undefined),
    [options, value],
  );
  const displayLabel = selectedOption?.label ?? (value && allowCustom ? value : '');

  const filtered = React.useMemo(() => {
    const q = normalizeSearch(query.trim());
    if (!q) return options;
    return options.filter((opt) => {
      const hay = normalizeSearch(`${opt.label} ${opt.description ?? ''} ${opt.keywords ?? ''}`);
      return hay.includes(q);
    });
  }, [options, query]);

  const trimmedQuery = query.trim();
  const showCustomEntry =
    allowCustom &&
    trimmedQuery.length > 0 &&
    !options.some(
      (opt) =>
        normalizeSearch(opt.value) === normalizeSearch(trimmedQuery) ||
        normalizeSearch(opt.label) === normalizeSearch(trimmedQuery),
    );

  const totalItems = filtered.length + (showCustomEntry ? 1 : 0);

  React.useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const activeIdx = filtered.findIndex(
      (opt) => opt.value === value || normalizeSearch(opt.value) === normalizeSearch(value),
    );
    setHighlightIdx(activeIdx >= 0 ? activeIdx : 0);
    if (showSearch) {
      const timer = setTimeout(() => inputRef.current?.focus(), 10);
      return () => clearTimeout(timer);
    }
  }, [open, showSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    setHighlightIdx((prev) => (totalItems === 0 ? 0 : Math.min(prev, totalItems - 1)));
  }, [totalItems]);

  const selectValue = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalItems > 0) setHighlightIdx((i) => (i + 1) % totalItems);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalItems > 0) setHighlightIdx((i) => (i - 1 + totalItems) % totalItems);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightIdx < filtered.length && filtered[highlightIdx]) {
        selectValue(filtered[highlightIdx].value);
      } else if (showCustomEntry && highlightIdx === filtered.length) {
        selectValue(trimmedQuery);
      } else if (allowCustom && trimmedQuery) {
        selectValue(trimmedQuery);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={(next) => !disabled && setOpen(next)} modal={false}>
      <div className={cn('relative w-full', className)}>
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-label={ariaLabel}
            aria-required={required}
            disabled={disabled}
            className={cn(
              'flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm transition-colors duration-150 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 cursor-pointer',
              clearable && displayLabel && !disabled ? 'pr-14' : 'pr-8',
              displayLabel ? 'text-slate-900' : 'text-slate-400',
            )}
          >
            <span className="truncate">{displayLabel || placeholder || t('common.selectPlaceholder')}</span>
          </button>
        </Popover.Trigger>

        {required && (
          <input
            tabIndex={-1}
            aria-hidden="true"
            required
            value={value}
            onChange={() => {}}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-0 opacity-0"
          />
        )}

        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center gap-0.5 pr-2">
          {clearable && value && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              aria-label={t('common.clearSelection')}
              className="pointer-events-auto rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <ChevronDown
            className={cn('h-4 w-4 text-slate-400 transition-transform duration-150', open && 'rotate-180 text-emerald-600')}
            aria-hidden="true"
          />
        </div>
      </div>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          onKeyDown={handleKeyDown}
          onWheel={(e) => e.stopPropagation()}
          style={{ width: 'var(--radix-popover-trigger-width)', minWidth: '13rem' }}
          className="z-[70] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl focus:outline-none"
        >
          {showSearch && (
            <div className="relative border-b border-slate-100">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightIdx(0);
                }}
                placeholder={searchPlaceholder || placeholder || t('common.searchPlaceholder')}
                className="h-9 w-full bg-transparent pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label={t('common.clearSelection')}
                  className="absolute right-2 top-2 rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          <div ref={listRef} role="listbox" className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {clearable && !trimmedQuery && placeholder && (
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onClick={() => selectValue('')}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer',
                  !value ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:bg-slate-50',
                )}
              >
                <span className="truncate">{placeholder}</span>
                {!value && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
              </button>
            )}

            {filtered.map((opt, idx) => {
              const selected = opt.value === value;
              const highlighted = idx === highlightIdx;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onClick={() => selectValue(opt.value)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer',
                    selected
                      ? 'bg-emerald-50 text-emerald-950 font-semibold'
                      : highlighted
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-700 hover:bg-slate-50',
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate leading-snug">{opt.label}</p>
                    {opt.description && (
                      <p className="truncate text-[11px] font-normal text-slate-400">{opt.description}</p>
                    )}
                  </div>
                  {selected && <Check className="h-4 w-4 shrink-0 text-emerald-600" />}
                </button>
              );
            })}

            {showCustomEntry && (
              <button
                type="button"
                role="option"
                aria-selected={value === trimmedQuery}
                onMouseEnter={() => setHighlightIdx(filtered.length)}
                onClick={() => selectValue(trimmedQuery)}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer border-t border-slate-100 mt-1',
                  highlightIdx === filtered.length
                    ? 'bg-emerald-50 text-emerald-900 font-medium'
                    : 'text-emerald-700 hover:bg-emerald-50/70',
                )}
              >
                <span className="truncate">{t('common.useCustomValue', { value: trimmedQuery })}</span>
              </button>
            )}

            {filtered.length === 0 && !showCustomEntry && (
              <p className="py-4 text-center text-xs text-slate-400">{emptyLabel || t('common.noData')}</p>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
