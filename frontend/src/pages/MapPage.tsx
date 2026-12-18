import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Calendar, Compass, MapPin, RotateCcw, Search, X } from 'lucide-react';
import { api } from '@/lib/api';
import { buildCatalogQuery, parseCatalogParams, type CatalogFilters } from '@/lib/catalogUrl';
import { useAuth } from '@/context/AuthContext';
import type { DictionaryItemResponse, LocalityResponse, MapMarkerResponse } from '@/types/api';
import { BelarusMap, type MapBounds } from '@/components/map/BelarusMap';
import { Button } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { DateInput } from '@/components/ui/date-input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

export function MapPage() {
  const { t } = useTranslation();
  const { lang } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [useAreaFilter, setUseAreaFilter] = useState(false);

  const filters = useMemo(() => parseCatalogParams(searchParams), [searchParams]);
  const [searchInput, setSearchInput] = useState(filters.q);

  useEffect(() => {
    setSearchInput(filters.q);
  }, [filters.q]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === filters.q.trim()) return;
    const timer = window.setTimeout(() => {
      setSearchParams(buildCatalogQuery({ ...filters, q: trimmed, page: 0 }), { replace: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateFilters = (patch: Partial<CatalogFilters>) => {
    setSearchParams(buildCatalogQuery({ ...filters, ...patch, page: 0 }), { replace: true });
  };

  const mapQueryString = useMemo(() => {
    const params = buildCatalogQuery(filters);
    if (useAreaFilter && bounds) {
      params.set('minLat', String(bounds.minLat));
      params.set('maxLat', String(bounds.maxLat));
      params.set('minLon', String(bounds.minLon));
      params.set('maxLon', String(bounds.maxLon));
    }
    return params.toString();
  }, [filters, useAreaFilter, bounds]);

  const { data: regions = [] } = useQuery<DictionaryItemResponse[]>({
    queryKey: ['dict', 'regions', lang],
    queryFn: () => api.get<DictionaryItemResponse[]>('/api/v1/regions'),
    staleTime: 300_000,
  });

  const { data: sports = [] } = useQuery<DictionaryItemResponse[]>({
    queryKey: ['dict', 'sports', lang],
    queryFn: () => api.get<DictionaryItemResponse[]>('/api/v1/sports'),
    staleTime: 300_000,
  });

  const { data: localities = [] } = useQuery<LocalityResponse[]>({
    queryKey: ['dict', 'localities', lang],
    queryFn: () => api.get<LocalityResponse[]>('/api/v1/localities'),
    staleTime: 300_000,
  });

  const regionByCode = useMemo(() => new Map(regions.map((r) => [r.code, r.name])), [regions]);
  const selectedRegionCode = useMemo(
    () => regions.find((r) => String(r.id) === filters.regionId)?.code ?? '',
    [regions, filters.regionId],
  );

  const regionOptions: ComboboxOption[] = useMemo(
    () => regions.map((r) => ({ value: String(r.id), label: r.name, keywords: r.code })),
    [regions],
  );

  const localityOptions: ComboboxOption[] = useMemo(() => {
    const scoped = selectedRegionCode ? localities.filter((l) => l.regionCode === selectedRegionCode) : localities;
    return scoped.map((l) => ({
      value: l.name,
      label: l.name,
      description: regionByCode.get(l.regionCode) || l.regionCode,
      keywords: `${l.nameRu} ${l.nameEn || ''}`,
    }));
  }, [localities, selectedRegionCode, regionByCode]);

  const sportOptions: ComboboxOption[] = useMemo(
    () => sports.map((s) => ({ value: String(s.id), label: s.name })),
    [sports],
  );

  const { data: markers = [], isLoading } = useQuery<MapMarkerResponse[]>({
    queryKey: ['catalog', 'map', mapQueryString, lang],
    queryFn: () => api.get<MapMarkerResponse[]>(`/api/v1/catalog/map${mapQueryString ? `?${mapQueryString}` : ''}`),
  });

  const handleBoundsChange = useCallback((b: MapBounds) => {
    setBounds(b);
  }, []);

  const handleOpenEvent = useCallback(
    (id: number) => {
      navigate(`/events/${id}`);
    },
    [navigate],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{t('map.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('map.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={useAreaFilter ? 'dark' : 'outline'}
            size="sm"
            onClick={() => setUseAreaFilter((v) => !v)}
          >
            {useAreaFilter ? t('map.resetArea') : t('map.syncArea')}
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to={`/catalog${buildCatalogQuery(filters).toString() ? `?${buildCatalogQuery(filters).toString()}` : ''}`}>
              <Compass className="h-4 w-4 text-emerald-600" />
              {t('nav.catalog')}
            </Link>
          </Button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="mt-5 grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative lg:col-span-3">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('catalog.searchPlaceholder')}
            className="pl-9 pr-8"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                updateFilters({ q: '' });
              }}
              aria-label={t('common.clearSelection')}
              className="absolute right-2.5 top-2.5 rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="lg:col-span-2">
          <Combobox
            value={filters.regionId}
            onChange={(v) => updateFilters({ regionId: v })}
            options={regionOptions}
            placeholder={t('home.allRegions')}
            clearable
            searchable={false}
            ariaLabel={t('catalog.region')}
          />
        </div>
        <div className="lg:col-span-2">
          <Combobox
            value={filters.city}
            onChange={(v) => updateFilters({ city: v })}
            options={localityOptions}
            placeholder={t('catalog.city')}
            searchPlaceholder={t('catalog.citySearchPlaceholder')}
            clearable
            searchable
            allowCustom
            ariaLabel={t('catalog.city')}
          />
        </div>
        <div className="lg:col-span-2">
          <Combobox
            value={filters.sportIds[0] ? String(filters.sportIds[0]) : ''}
            onChange={(v) => updateFilters({ sportIds: v ? [Number(v)] : [] })}
            options={sportOptions}
            placeholder={t('home.allSports')}
            searchPlaceholder={t('catalog.sportSearch')}
            clearable
            searchable
            ariaLabel={t('home.sportLabel')}
          />
        </div>
        <div className="lg:col-span-2">
          <DateInput
            value={filters.dateFrom}
            onChange={(nextDate) => updateFilters({ dateFrom: nextDate })}
            aria-label={t('catalog.dateFrom')}
          />
        </div>
        <div className="lg:col-span-1">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              setUseAreaFilter(false);
              setSearchInput('');
              setSearchParams(new URLSearchParams(), { replace: true });
            }}
            title={t('common.reset')}
            aria-label={t('common.reset')}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {useAreaFilter && (
        <div className="mt-3 flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-medium text-emerald-900">
          <span>{t('map.areaActiveHint')}</span>
          <button
            type="button"
            onClick={() => setUseAreaFilter(false)}
            className="font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            {t('map.resetArea')}
          </button>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="h-[540px]">
            <BelarusMap
              markers={markers}
              lang={lang}
              selectedId={selectedId}
              onSelectMarker={(m) => setSelectedId(m.id)}
              onBoundsChange={handleBoundsChange}
              onOpenEvent={handleOpenEvent}
              openLabel={t('map.openEvent')}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">{t('map.attribution')}</p>
        </div>

        <div className="lg:col-span-4 flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden h-[540px]">
          <div className="border-b border-slate-100 px-4 py-3.5 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">{t('map.listHeading')}</h2>
            <Badge variant="emerald" className="tabular-nums">
              {markers.length}
            </Badge>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 rounded-xl" />
                ))}
              </div>
            ) : markers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">{t('map.emptyList')}</div>
            ) : (
              markers.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    'p-4 transition-colors cursor-pointer hover:bg-slate-50',
                    selectedId === item.id && 'bg-emerald-50/70',
                  )}
                >
                  <div className="flex flex-wrap gap-1 mb-1">
                    {item.sports.slice(0, 2).map((s) => (
                      <Badge key={s} variant="emerald" className="text-[10px]">
                        {s}
                      </Badge>
                    ))}
                  </div>
                  <Link
                    to={`/events/${item.id}`}
                    className="text-sm font-bold text-slate-900 hover:text-emerald-700 line-clamp-2"
                  >
                    {item.title}
                  </Link>
                  <div className="mt-1.5 space-y-0.5 text-xs text-slate-500">
                    <p className="flex items-center gap-1.5 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                      {formatDateTime(item.startsAt, lang)}
                    </p>
                    <p className="flex items-center gap-1.5 truncate">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {item.address || `${item.locality}, ${item.region}`}
                    </p>
                  </div>
                  {item.price !== null && (
                    <p className="mt-2 text-xs font-bold text-slate-900 tabular-nums">
                      {formatPrice(item.price, item.currency, lang)}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
