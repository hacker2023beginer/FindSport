import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { api } from '@/lib/api';
import { formatPhone } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import type { CatalogResponse, PublicProviderResponse } from '@/types/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CatalogCard } from '@/components/catalog/CatalogCard';
import { LocationPickerMap } from '@/components/map/LocationPickerMap';

export function ProviderCardPage() {
  const { id } = useParams<{ id: string }>();
  const providerId = Number(id);
  const { t } = useTranslation();
  const { lang } = useAuth();

  const { data: provider, isLoading, isError } = useQuery<PublicProviderResponse>({
    queryKey: ['provider', 'public', providerId, lang],
    queryFn: () => api.get<PublicProviderResponse>(`/api/v1/providers/${providerId}`),
    enabled: Number.isInteger(providerId) && providerId > 0,
    retry: false,
  });

  const { data: eventsData } = useQuery<CatalogResponse>({
    queryKey: ['catalog', 'provider', providerId, lang],
    queryFn: () => api.get<CatalogResponse>(`/api/v1/catalog?providerId=${providerId}&sort=DATE&size=6`),
    enabled: !!provider,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 space-y-5">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (isError || !provider) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">{t('providerCard.notFound')}</h1>
        <Button variant="outline" className="mt-6" asChild>
          <Link to="/catalog">
            <ArrowLeft className="h-4 w-4" />
            {t('providerCard.backToCatalog')}
          </Link>
        </Button>
      </div>
    );
  }

  const addressLine = provider.address
    ? [
        provider.region,
        provider.address.district,
        provider.address.locality,
        provider.address.street,
        provider.address.building,
      ]
        .filter(Boolean)
        .join(', ')
    : provider.region;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Link
          to="/catalog"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('providerCard.backToCatalog')}
        </Link>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge variant="sky">{t(`objectTypes.${provider.type}`)}</Badge>
          {provider.sports.map((s) => (
            <Badge key={s.id} variant="emerald">
              {s.name}
            </Badge>
          ))}
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{provider.name}</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t('providerCard.about')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{provider.description}</p>
            {provider.serviceArea && (
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-slate-500">{t('providerCard.serviceArea')}</p>
                <p className="mt-1 text-sm text-slate-800">{provider.serviceArea}</p>
              </div>
            )}
            {provider.latitude != null && provider.longitude != null && (
              <div className="border-t border-slate-100 pt-4">
                <LocationPickerMap
                  latitude={provider.latitude}
                  longitude={provider.longitude}
                  readOnly
                  heightClass="h-56"
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardContent className="pt-6 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">{t('providerCard.address')}</p>
                <p className="font-medium text-slate-900">{addressLine}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">{t('providerCard.workingHours')}</p>
                <p className="font-medium text-slate-900">{provider.workingHours}</p>
              </div>
            </div>
            <div className="border-t border-slate-100 pt-4 space-y-2">
              <p className="text-xs font-semibold text-slate-500">{t('providerCard.contacts')}</p>
              {provider.contactPhone || provider.contactEmail ? (
                <>
                  {provider.contactPhone && (
                    <a
                      href={`tel:${provider.contactPhone}`}
                      className="flex items-center gap-2 font-medium text-emerald-700 hover:underline tabular-nums"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {formatPhone(provider.contactPhone)}
                    </a>
                  )}
                  {provider.contactEmail && (
                    <a
                      href={`mailto:${provider.contactEmail}`}
                      className="flex items-center gap-2 font-medium text-emerald-700 hover:underline break-all"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      {provider.contactEmail}
                    </a>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-500">{t('providerCard.contactsHidden')}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-extrabold text-slate-900">{t('providerCard.upcomingEvents')}</h2>
          {eventsData && eventsData.totalElements > 6 && (
            <Link
              to={`/catalog?providerId=${provider.id}`}
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              {t('common.viewAll')} ({eventsData.totalElements})
            </Link>
          )}
        </div>
        {eventsData && eventsData.content.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {eventsData.content.map((item) => (
              <CatalogCard key={item.id} item={item} lang={lang} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            {t('providerCard.noUpcomingEvents')}
          </p>
        )}
      </section>
    </div>
  );
}
