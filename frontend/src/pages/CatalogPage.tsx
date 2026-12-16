import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Map as MapIcon, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { api } from '@/lib/api';
import {
  buildCatalogQuery,
  EMPTY_FILTERS,
  formatPriceFilterChip,
  normalizeAge,
  normalizePriceMax,
  normalizePriceMin,
  parseCatalogParams,
  type CatalogFilters,
} from '@/lib/catalogUrl';
import { useAuth } from '@/context/AuthContext';
import type {
  CatalogObjectType,
  CatalogResponse,
  DictionaryItemResponse,
  EventType,
  LocalityResponse,
} from '@/types/api';
import { Button } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Input, Label } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { SportMultiSelect } from '@/components/ui/sport-multi-select';
import { CatalogCard } from '@/components/catalog/CatalogCard';
import { cn } from '@/lib/utils';

const OBJECT_TYPES: CatalogObjectType[] = ['EVENT', 'ORGANIZATION', 'TRAINER'];
const EVENT_FORMATS: EventType[] = ['COMPETITION', 'TRAINING', 'MASTER_CLASS', 'RACE', 'TOURNAMENT', 'CAMP', 'OTHER'];

function visiblePages(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);
  const pages: Array<number | 'ellipsis'> = [0];
  if (current > 2) pages.push('ellipsis');
  for (let i = Math.max(1, current - 1); i <= Math.min(total - 2, current + 1); i++) {
    pages.push(i);
  }
  if (current < total - 3) pages.push('ellipsis');
  pages.push(total - 1);
  return pages;
}

export function CatalogPage() {
  const { t } = useTranslation();
  const { lang } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const filters = useMemo(() => parseCatalogParams(searchParams), [searchParams]);
  const apiQuery = useMemo(() => buildCatalogQuery(filters).toString(), [filters]);

  const [searchInput, setSearchInput] = useState(filters.q);

  useEffect(() => {
    setSearchInput(filters.q);
  }, [filters.q]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === filters.q.trim()) return;
    const timer = window.setTimeout(() => {
      const next: CatalogFilters = { ...filters, q: trimmed, page: 0 };
      setSearchParams(buildCatalogQuery(next), { replace: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateFilters = (patch: Partial<CatalogFilters>, resetPage = true) => {
    const next: CatalogFilters = { ...filters, ...patch, page: resetPage ? 0 : (patch.page ?? filters.page) };
    setSearchParams(buildCatalogQuery(next), { replace: true });
  };

  const resetAll = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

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

  const { data, isLoading, isFetching } = useQuery<CatalogResponse>({
    queryKey: ['catalog', apiQuery, lang],
    queryFn: () => api.get<CatalogResponse>(`/api/v1/catalog${apiQuery ? `?${apiQuery}` : ''}`),
    placeholderData: (prev) => prev,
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
    const scoped = selectedRegionCode
      ? localities.filter((l) => l.regionCode === selectedRegionCode)
      : localities;
    return scoped.map((l) => ({
      value: l.name,
      label: l.name,
      description: regionByCode.get(l.regionCode) || l.regionCode,
      keywords: `${l.nameRu} ${l.nameEn || ''}`,
    }));
  }, [localities, selectedRegionCode, regionByCode]);

  const formatOptions: ComboboxOption[] = useMemo(
    () => EVENT_FORMATS.map((fmt) => ({ value: fmt, label: t(`eventTypes.${fmt}`) })),
    [t],
  );

  const sortOptions: ComboboxOption[] = useMemo(
    () => [
      { value: 'NEWEST', label: t('catalog.sortNewest') },
      { value: 'DATE', label: t('catalog.sortDate') },
      { value: 'PRICE', label: t('catalog.sortPrice') },
    ],
    [t],
  );

  const toggleType = (type: CatalogObjectType) => {
    const next = filters.types.includes(type)
      ? filters.types.filter((tItem) => tItem !== type)
      : [...filters.types, type];
    updateFilters({ types: next });
  };

  const isFreeOnly = !filters.priceMin && filters.priceMax === '0';

  const activeChips: Array<{ id: string; label: string; onRemove: () => void }> = [];
  if (filters.q) {
    activeChips.push({
      id: 'q',
      label: `«${filters.q}»`,
      onRemove: () => {
        setSearchInput('');
        updateFilters({ q: '' });
      },
    });
  }
  filters.types.forEach((type) => {
    activeChips.push({
      id: `type-${type}`,
      label: t(`objectTypes.${type}`),
      onRemove: () => updateFilters({ types: filters.types.filter((x) => x !== type) }),
    });
  });
  if (filters.regionId) {
    const r = regions.find((x) => String(x.id) === filters.regionId);
    activeChips.push({
      id: 'region',
      label: r?.name || filters.regionId,
      onRemove: () => updateFilters({ regionId: '' }),
    });
  }
  if (filters.city) {
    activeChips.push({ id: 'city', label: filters.city, onRemove: () => updateFilters({ city: '' }) });
  }
  filters.sportIds.forEach((id) => {
    const s = sports.find((x) => x.id === id);
    activeChips.push({
      id: `sport-${id}`,
      label: s?.name || `#${id}`,
      onRemove: () => updateFilters({ sportIds: filters.sportIds.filter((x) => x !== id) }),
    });
  });
  if (filters.format) {
    activeChips.push({
      id: 'format',
      label: t(`eventTypes.${filters.format}`),
      onRemove: () => updateFilters({ format: '' }),
    });
  }
  if (filters.age) {
    activeChips.push({
      id: 'age',
      label: `${t('catalog.age')}: ${filters.age}`,
      onRemove: () => updateFilters({ age: '' }),
    });
  }
  const priceChipLabel = formatPriceFilterChip(filters.priceMin, filters.priceMax, lang);
  if (priceChipLabel) {
    activeChips.push({
      id: 'price',
      label: priceChipLabel,
      onRemove: () => updateFilters({ priceMin: '', priceMax: '' }),
    });
  }
  if (filters.dateFrom || filters.dateTo) {
    activeChips.push({
      id: 'dates',
      label: `${filters.dateFrom || '…'} → ${filters.dateTo || '…'}`,
      onRemove: () => updateFilters({ dateFrom: '', dateTo: '' }),
    });
  }
  if (filters.hasFreeSeats) {
    activeChips.push({
      id: 'seats',
      label: t('catalog.onlyFreeSeats'),
      onRemove: () => updateFilters({ hasFreeSeats: false }),
    });
  }

  const filterPanel = (
    <div className="space-y-5">
      <div>
        <Label htmlFor="cat-q">{t('catalog.searchLabel')}</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <Input
            id="cat-q"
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
      </div>

      <div>
        <Label>{t('catalog.objectType')}</Label>
        <div className="space-y-1.5">
          {OBJECT_TYPES.map((type) => {
            const checked = filters.types.includes(type);
            const count = data?.countsByType?.[type] ?? 0;
            return (
              <label
                key={type}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50/50"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleType(type)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600"
                  />
                  <span className="font-medium text-slate-800">{t(`objectTypes.${type}_PLURAL`)}</span>
                </span>
                <span className="text-xs font-medium text-slate-400 tabular-nums">{count}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div>
        <Label htmlFor="cat-region">{t('catalog.region')}</Label>
        <Combobox
          id="cat-region"
          value={filters.regionId}
          onChange={(v) => updateFilters({ regionId: v })}
          options={regionOptions}
          placeholder={t('home.allRegions')}
          clearable
          searchable={false}
          ariaLabel={t('catalog.region')}
        />
      </div>

      <div>
        <Label htmlFor="cat-city">{t('catalog.city')}</Label>
        <Combobox
          id="cat-city"
          value={filters.city}
          onChange={(v) => updateFilters({ city: v })}
          options={localityOptions}
          placeholder={t('catalog.cityPlaceholder')}
          searchPlaceholder={t('catalog.citySearchPlaceholder')}
          clearable
          searchable
          allowCustom
          ariaLabel={t('catalog.city')}
        />
      </div>

      <div>
        <Label>{t('catalog.sports')}</Label>
        <SportMultiSelect
          sports={sports}
          selected={filters.sportIds}
          onChange={(sportIds) => updateFilters({ sportIds })}
          counts={data?.countsBySport}
          placeholder={t('catalog.sportSearch')}
        />
      </div>

      <div>
        <Label htmlFor="cat-format">{t('catalog.format')}</Label>
        <Combobox
          id="cat-format"
          value={filters.format}
          onChange={(v) => updateFilters({ format: v as EventType | '' })}
          options={formatOptions}
          placeholder={t('catalog.anyFormat')}
          clearable
          searchable={false}
          ariaLabel={t('catalog.format')}
        />
      </div>

      <div>
        <Label htmlFor="cat-age">{t('catalog.age')}</Label>
        <Input
          id="cat-age"
          type="number"
          min={0}
          max={120}
          value={filters.age}
          onChange={(e) => updateFilters({ age: normalizeAge(e.target.value) })}
          placeholder={t('catalog.agePlaceholder')}
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <Label className="mb-0">{t('catalog.priceRange')}</Label>
          <button
            type="button"
            onClick={() =>
              isFreeOnly ? updateFilters({ priceMin: '', priceMax: '' }) : updateFilters({ priceMin: '', priceMax: '0' })
            }
            aria-pressed={isFreeOnly}
            className={cn(
              'rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer',
              isFreeOnly
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
            )}
          >
            {t('common.free')}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            min={0}
            step="1"
            value={filters.priceMin}
            onChange={(e) => updateFilters({ priceMin: normalizePriceMin(e.target.value) })}
            placeholder={t('catalog.priceFrom')}
            aria-label={t('catalog.priceFrom')}
          />
          <Input
            type="number"
            min={0}
            step="1"
            value={filters.priceMax}
            onChange={(e) => updateFilters({ priceMax: normalizePriceMax(e.target.value) })}
            placeholder={t('catalog.priceTo')}
            aria-label={t('catalog.priceTo')}
          />
        </div>
      </div>

      <div>
        <Label>{t('catalog.dateRange')}</Label>
        <div className="grid grid-cols-1 gap-2">
          <Input
            type="date"
            value={filters.dateFrom}
            max={filters.dateTo || undefined}
            onChange={(e) => {
              const nextFrom = e.target.value;
              const nextTo = filters.dateTo && nextFrom && filters.dateTo < nextFrom ? '' : filters.dateTo;
              updateFilters({ dateFrom: nextFrom, dateTo: nextTo });
            }}
            aria-label={t('catalog.dateFrom')}
          />
          <Input
            type="date"
            value={filters.dateTo}
            min={filters.dateFrom || undefined}
            onChange={(e) => updateFilters({ dateTo: e.target.value })}
            aria-label={t('catalog.dateTo')}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
        <label htmlFor="cat-seats" className="text-sm font-medium text-slate-700 cursor-pointer">
          {t('catalog.onlyFreeSeats')}
        </label>
        <Switch
          id="cat-seats"
          checked={filters.hasFreeSeats}
          onCheckedChange={(checked) => updateFilters({ hasFreeSeats: checked })}
        />
      </div>

      {activeChips.length > 0 && (
        <Button variant="outline" className="w-full" onClick={resetAll}>
          <RotateCcw className="h-4 w-4" />
          {t('catalog.resetFilters')}
        </Button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{t('catalog.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('catalog.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/map${apiQuery ? `?${apiQuery}` : ''}`}>
              <MapIcon className="h-4 w-4 text-emerald-600" />
              {t('catalog.openMap')}
            </Link>
          </Button>
          <Dialog.Root open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
            <Dialog.Trigger asChild>
              <Button variant="outline" size="sm" className="lg:hidden">
                <SlidersHorizontal className="h-4 w-4" />
                {t('catalog.showFilters')}
                {activeChips.length > 0 && (
                  <span className="ml-1 rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                    {activeChips.length}
                  </span>
                )}
              </Button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50" />
              <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-80 max-w-[88vw] overflow-y-auto bg-white p-5 shadow-2xl">
                <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                  <Dialog.Title className="text-base font-bold text-slate-900">{t('catalog.filters')}</Dialog.Title>
                  <Dialog.Close asChild>
                    <button type="button" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer">
                      <X className="h-5 w-5" />
                    </button>
                  </Dialog.Close>
                </div>
                {filterPanel}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* Desktop filter sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-22 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">{t('catalog.filters')}</h2>
              {activeChips.length > 0 && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  {t('common.reset')}
                </button>
              )}
            </div>
            {filterPanel}
          </div>
        </aside>

        {/* Results */}
        <div className="lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <p aria-live="polite" className="text-sm font-semibold text-slate-700 tabular-nums">
              {isLoading ? t('common.loading') : t('common.totalFound', { count: data?.totalElements ?? 0 })}
              {isFetching && !isLoading && <span className="ml-2 text-xs text-slate-400">…</span>}
            </p>
            <div className="flex items-center gap-2">
              <label htmlFor="cat-sort" className="text-xs font-medium text-slate-500 whitespace-nowrap">
                {t('catalog.sortLabel')}:
              </label>
              <div className="w-52">
                <Combobox
                  id="cat-sort"
                  value={filters.sort}
                  onChange={(v) => updateFilters({ sort: (v || 'NEWEST') as CatalogFilters['sort'] })}
                  options={sortOptions}
                  searchable={false}
                  ariaLabel={t('catalog.sortLabel')}
                  className="text-xs"
                />
              </div>
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <span
                  key={chip.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-2xs"
                >
                  {chip.label}
                  <button
                    type="button"
                    onClick={chip.onRemove}
                    className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    aria-label={`Remove ${chip.label}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={resetAll}
                className="text-xs font-semibold text-emerald-700 hover:underline px-1 cursor-pointer"
              >
                {t('catalog.resetFilters')}
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-80 rounded-2xl" />
              ))}
            </div>
          ) : data && data.content.length > 0 ? (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.content.map((item) => (
                  <CatalogCard
                    key={`${item.objectType}-${item.id}`}
                    item={item}
                    lang={lang}
                    fromSearch={apiQuery ? `?${apiQuery}` : ''}
                  />
                ))}
              </div>

              {data.totalPages > 1 && (
                <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page <= 0}
                    onClick={() => {
                      updateFilters({ page: data.page - 1 }, false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    {t('common.back')}
                  </Button>

                  {visiblePages(data.page, data.totalPages).map((entry, idx) =>
                    entry === 'ellipsis' ? (
                      <span key={`e-${idx}`} className="px-2 text-sm text-slate-400">
                        …
                      </span>
                    ) : (
                      <Button
                        key={entry}
                        size="sm"
                        variant={entry === data.page ? 'dark' : 'outline'}
                        aria-current={entry === data.page ? 'page' : undefined}
                        className="min-w-9 tabular-nums"
                        onClick={() => {
                          updateFilters({ page: entry }, false);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        {entry + 1}
                      </Button>
                    ),
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page >= data.totalPages - 1}
                    onClick={() => {
                      updateFilters({ page: data.page + 1 }, false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    {t('common.next')}
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </nav>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Search className="mx-auto h-10 w-10 text-slate-300" />
              <h2 className="mt-4 text-lg font-bold text-slate-900">{t('catalog.emptyTitle')}</h2>
              <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">{t('catalog.emptySubtitle')}</p>
              {JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS) && (
                <Button variant="outline" className="mt-5" onClick={resetAll}>
                  <RotateCcw className="h-4 w-4" />
                  {t('catalog.resetFilters')}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
