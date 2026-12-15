import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import type { DictionaryItemResponse } from '@/types/api';
import { cn } from '@/lib/utils';

interface SportMultiSelectProps {
  sports: DictionaryItemResponse[];
  selected: number[];
  onChange: (ids: number[]) => void;
  counts?: Record<string, number>;
  placeholder?: string;
  maxHeightClass?: string;
}

export function SportMultiSelect({
  sports,
  selected,
  onChange,
  counts,
  placeholder = 'Filter…',
  maxHeightClass = 'max-h-56',
}: SportMultiSelectProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sports;
    return sports.filter((s) => s.name.toLowerCase().includes(q));
  }, [sports, query]);

  const toggle = (id: number) => {
    if (selected.includes(id)) {
      onChange(selected.filter((x) => x !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  return (
    <div className="space-y-2">
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((id) => {
            const sport = sports.find((s) => s.id === id);
            if (!sport) return null;
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-600/20"
              >
                {sport.name}
                <button
                  type="button"
                  onClick={() => toggle(id)}
                  className="rounded-full p-0.5 hover:bg-emerald-200/70 cursor-pointer"
                  aria-label={`Remove ${sport.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="relative border-b border-slate-100">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            className="h-9 w-full bg-transparent pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
        </div>
        <div className={cn('overflow-y-auto p-1.5 space-y-0.5', maxHeightClass)}>
          {filtered.map((sport) => {
            const isChecked = selected.includes(sport.id);
            const count = counts ? counts[String(sport.id)] ?? 0 : undefined;
            return (
              <button
                key={sport.id}
                type="button"
                onClick={() => toggle(sport.id)}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors cursor-pointer',
                  isChecked
                    ? 'bg-emerald-50 text-emerald-950 font-medium'
                    : 'text-slate-700 hover:bg-slate-50',
                )}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                      isChecked
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white',
                    )}
                  >
                    {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span className="truncate">{sport.name}</span>
                </span>
                {count !== undefined && (
                  <span className="ml-2 text-xs tabular-nums text-slate-400">{count}</span>
                )}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="py-3 text-center text-xs text-slate-400">—</p>
          )}
        </div>
      </div>
    </div>
  );
}
