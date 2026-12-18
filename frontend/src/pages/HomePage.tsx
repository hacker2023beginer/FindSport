import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Calendar, Compass, Map as MapIcon, Search, Sparkles, Trophy } from 'lucide-react';
import { api } from '@/lib/api';
import { buildCatalogUrl } from '@/lib/catalogUrl';
import { useAuth } from '@/context/AuthContext';
import type { DictionaryItemResponse, EventListItemResponse, HomeResponse } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { DateInput } from '@/components/ui/date-input';
import { Skeleton } from '@/components/ui/skeleton';
import { CatalogCard } from '@/components/catalog/CatalogCard';
import { Badge } from '@/components/ui/badge';
import { formatDateTime, formatPrice } from '@/lib/format';

export function HomePage() {
  const { t } = useTranslation();
  const { user, lang } = useAuth();
  const navigate = useNavigate();

  const [q, setQ] = useState('');
  const [sportId, setSportId] = useState('');
  const [regionId, setRegionId] = useState('');
  const [dateFrom, setDateFrom] = useState('');

  const { data: home, isLoading } = useQuery<HomeResponse>({
    queryKey: ['home', lang],
    queryFn: () => api.get<HomeResponse>('/api/v1/home'),
  });

  const { data: allSports = [] } = useQuery<DictionaryItemResponse[]>({
    queryKey: ['dict', 'sports', lang],
    queryFn: () => api.get<DictionaryItemResponse[]>('/api/v1/sports'),
    staleTime: 300_000,
  });

  const { data: recommendations = [] } = useQuery<EventListItemResponse[]>({
    queryKey: ['recommendations', lang, user?.id],
    queryFn: () => api.get<EventListItemResponse[]>('/api/v1/recommendations?limit=4'),
    enabled: !!user,
  });

  const sportOptions: ComboboxOption[] = useMemo(() => {
    const source = allSports.length > 0 ? allSports : (home?.popularSports ?? []);
    return source.map((s) => ({ value: String(s.id), label: s.name }));
  }, [allSports, home?.popularSports]);

  const regionOptions: ComboboxOption[] = useMemo(
    () => (home?.regions ?? []).map((r) => ({ value: String(r.id), label: r.name })),
    [home?.regions],
  );

  const canProvider = !!(user && ['PROVIDER', 'MODERATOR', 'ADMIN'].includes(user.role));

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(
      buildCatalogUrl({
        q,
        sportIds: sportId ? [Number(sportId)] : [],
        regionId,
        dateFrom,
      }),
    );
  };

  return (
    <div>
      {/* Hero section */}
      <section className="relative overflow-hidden bg-slate-900 text-white">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.22),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(14,165,233,0.14),_transparent_55%)]"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              {t('home.heroBadge')}
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl leading-[1.1]">
              {t('home.heroTitle')}
            </h1>
            <p className="mt-4 text-base text-slate-300 sm:text-lg leading-relaxed max-w-2xl">
              {t('home.heroSubtitle')}
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="mt-8 rounded-2xl bg-white p-3 shadow-2xl shadow-slate-950/30 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-12 text-slate-900"
          >
            <div className="lg:col-span-4 relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('home.searchPlaceholder')}
                className="pl-9 border-slate-200"
                aria-label={t('catalog.searchLabel')}
              />
            </div>

            <div className="lg:col-span-3">
              <Combobox
                value={sportId}
                onChange={setSportId}
                options={sportOptions}
                placeholder={t('home.allSports')}
                searchPlaceholder={t('catalog.sportSearch')}
                clearable
                searchable
                ariaLabel={t('home.sportLabel')}
              />
            </div>

            <div className="lg:col-span-2">
              <Combobox
                value={regionId}
                onChange={setRegionId}
                options={regionOptions}
                placeholder={t('home.allRegions')}
                clearable
                searchable={false}
                ariaLabel={t('home.regionLabel')}
              />
            </div>

            <div className="lg:col-span-2">
              <DateInput
                value={dateFrom}
                onChange={setDateFrom}
                aria-label={t('home.dateLabel')}
              />
            </div>

            <div className="lg:col-span-1">
              <Button type="submit" className="w-full">
                {t('common.search')}
              </Button>
            </div>
          </form>

          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
            <Link
              to="/map"
              className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 font-medium"
            >
              <MapIcon className="h-4 w-4" />
              {t('home.ctaExploreMap')}
            </Link>
            <span className="text-slate-600">•</span>
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white font-medium"
            >
              <Compass className="h-4 w-4" />
              {t('nav.catalog')}
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-16 px-4 pt-12 sm:px-6 lg:px-8">
        {/* Popular sports */}
        <section>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('home.sportsTitle')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('home.sportsSubtitle')}</p>
            </div>
            <Link
              to="/catalog"
              className="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
            >
              {t('common.viewAll')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {isLoading
              ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)
              : home?.popularSports.map((sport) => (
                  <Link
                    key={sport.id}
                    to={buildCatalogUrl({ sportIds: [sport.id] })}
                    className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 group-hover:text-emerald-700 truncate">
                        {sport.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {t('home.eventsCount', { count: sport.eventCount })}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                  </Link>
                ))}
          </div>
        </section>

        {/* Personalized recommendations (authenticated users) */}
        {user && recommendations.length > 0 && (
          <section>
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-slate-900">
                  <Sparkles className="h-5 w-5 text-emerald-600" />
                  {t('home.recommendationsTitle')}
                </h2>
                <p className="mt-1 text-sm text-slate-500">{t('home.recommendationsSubtitle')}</p>
              </div>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recommendations.map((ev) => (
                <Link
                  key={ev.id}
                  to={`/events/${ev.id}`}
                  className="flex flex-col rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm hover:border-emerald-400 hover:shadow-md transition-all"
                >
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {ev.sports.slice(0, 2).map((s) => (
                      <Badge key={s} variant="emerald">
                        {s}
                      </Badge>
                    ))}
                  </div>
                  <h3 className="font-bold text-slate-900 line-clamp-2">{ev.title}</h3>
                  <div className="mt-auto pt-3 text-xs text-slate-500 space-y-1">
                    <p className="flex items-center gap-1.5 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                      {formatDateTime(ev.startsAt, lang)}
                    </p>
                    <p className="truncate">{ev.address.locality}</p>
                    {ev.minPrice !== null && (
                      <p className="font-bold text-slate-900 pt-1">
                        {formatPrice(ev.minPrice, ev.currency, lang)}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Nearest events */}
        <section>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('home.nearestTitle')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('home.nearestSubtitle')}</p>
            </div>
            <Link
              to={buildCatalogUrl({ types: ['EVENT'], sort: 'DATE' })}
              className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
            >
              {t('common.viewAll')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {isLoading ? (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-80 rounded-2xl" />
              ))}
            </div>
          ) : home && home.nearestEvents.length > 0 ? (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {home.nearestEvents.map((item) => (
                <CatalogCard key={`e-${item.id}`} item={item} lang={lang} />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-4">
              <p className="text-sm text-slate-500 max-w-md mx-auto">{t('home.nearestEmpty')}</p>
              <Button variant="outline" size="sm" asChild>
                <Link to={canProvider ? '/provider/events' : '/catalog'}>
                  {canProvider ? t('home.ctaOpenCabinet') : t('nav.catalog')}
                </Link>
              </Button>
            </div>
          )}
        </section>

        {/* Organizations & Trainers */}
        <section>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('home.providersTitle')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('home.providersSubtitle')}</p>
            </div>
            <Link
              to={buildCatalogUrl({ types: ['ORGANIZATION', 'TRAINER'] })}
              className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
            >
              {t('common.viewAll')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {isLoading ? (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-72 rounded-2xl" />
              ))}
            </div>
          ) : home && home.featuredProviders.length > 0 ? (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {home.featuredProviders.map((item) => (
                <CatalogCard key={`p-${item.id}`} item={item} lang={lang} />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-4">
              <p className="text-sm text-slate-500 max-w-md mx-auto">{t('home.providersEmpty')}</p>
              <Button variant="outline" size="sm" asChild>
                <Link to={canProvider ? '/provider/profiles' : '/map'}>
                  {canProvider ? t('home.ctaOpenCabinet') : t('home.ctaExploreMap')}
                </Link>
              </Button>
            </div>
          )}
        </section>

        {/* Role-aware CTA */}
        <section className="overflow-hidden rounded-3xl bg-slate-900 px-6 py-10 text-white sm:px-12 sm:py-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                {user?.role === 'USER' ? t('home.userCtaBadge') : t('home.ctaBadge')}
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {user?.role === 'USER' ? t('home.userCtaTitle') : t('home.ctaTitle')}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-base">
                {user?.role === 'USER' ? t('home.userCtaSubtitle') : t('home.ctaSubtitle')}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              {!user ? (
                <Button size="lg" asChild>
                  <Link to="/register?role=PROVIDER">
                    {t('home.ctaButton')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              ) : canProvider ? (
                <Button size="lg" asChild>
                  <Link to="/provider/profiles">
                    {t('home.ctaOpenCabinet')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <Button size="lg" asChild>
                  <Link to="/catalog">
                    {t('home.ctaExploreCatalog')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
