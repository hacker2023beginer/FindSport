import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Calendar, MapPin, Users } from 'lucide-react';
import type { CatalogItemResponse } from '@/types/api';
import { formatDateTime, formatPrice } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { SportCover } from '@/components/ui/sport-placeholder';

interface CatalogCardProps {
  item: CatalogItemResponse;
  lang: 'RU' | 'EN';
  fromSearch?: string;
}

export function CatalogCard({ item, lang, fromSearch }: CatalogCardProps) {
  const { t } = useTranslation();
  const isEvent = item.objectType === 'EVENT';
  const to = isEvent ? `/events/${item.id}` : `/providers/${item.id}`;
  const priceText = isEvent ? formatPrice(item.minPrice, item.currency, lang) : '';

  return (
    <Link
      to={to}
      state={fromSearch ? { fromCatalog: fromSearch } : undefined}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-lg hover:shadow-slate-900/5"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <SportCover
          imageUrl={item.imageUrl}
          title={item.title}
          sportName={item.sports[0]}
          objectType={item.objectType}
          seed={item.id}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge variant={isEvent ? 'dark' : 'sky'} className="shadow-sm">
            {t(`objectTypes.${item.objectType}`)}
          </Badge>
          {item.format && (
            <Badge variant="neutral" className="bg-white/95 text-slate-800 shadow-sm">
              {t(`eventTypes.${item.format}`)}
            </Badge>
          )}
        </div>
        {priceText && (
          <div className="absolute bottom-3 right-3 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-bold text-slate-900 shadow-sm tabular-nums backdrop-blur-sm">
            {priceText}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap gap-1.5 mb-2">
          {item.sports.slice(0, 3).map((sport) => (
            <Badge key={sport} variant="emerald">
              {sport}
            </Badge>
          ))}
        </div>

        <h3 className="text-base font-bold leading-snug text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-2">
          {item.title}
        </h3>

        {item.description && (
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 line-clamp-2">{item.description}</p>
        )}

        <div className="mt-auto pt-4 space-y-1.5 border-t border-slate-100 text-xs text-slate-600">
          {item.startsAt && (
            <div className="flex items-center gap-1.5 tabular-nums">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{formatDateTime(item.startsAt, lang)}</span>
            </div>
          )}
          {item.address && (
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate">{item.address}</span>
            </div>
          )}
          {isEvent && item.freeSeats !== null && (
            <div className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className={item.freeSeats === 0 ? 'font-semibold text-rose-600' : 'tabular-nums'}>
                {t('catalog.seatsLeft', { count: item.freeSeats })}
              </span>
            </div>
          )}
          {isEvent && item.organizer && (
            <p className="text-[11px] text-slate-400 truncate pt-0.5">{item.organizer}</p>
          )}
        </div>
      </div>
    </Link>
  );
}
