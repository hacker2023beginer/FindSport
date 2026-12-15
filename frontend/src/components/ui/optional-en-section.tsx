import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Globe } from 'lucide-react';
import { cn } from '@/lib/utils';

interface OptionalEnSectionProps {
  hasValue?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Collapsible wrapper for optional English free-text translations so Russian forms
 * stay clean by default and EN input is only revealed on demand.
 */
export function OptionalEnSection({ hasValue = false, children, className }: OptionalEnSectionProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(hasValue);

  return (
    <div className={cn('rounded-xl border border-slate-200 bg-slate-50/60', className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <span className="inline-flex items-center gap-2">
          <Globe className="h-3.5 w-3.5 text-slate-400" />
          <span>{t('common.optionalEnToggle')}</span>
          {hasValue && (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              EN
            </span>
          )}
        </span>
        <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform duration-150', open && 'rotate-180')} />
      </button>
      {open && <div className="border-t border-slate-200/80 p-4 space-y-3 bg-white rounded-b-xl">{children}</div>}
    </div>
  );
}
