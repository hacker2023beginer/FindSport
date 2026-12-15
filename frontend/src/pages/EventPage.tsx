import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Heart,
  Mail,
  MapPin,
  Phone,
  Share2,
  Star,
  Users,
  Video,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import {
  downloadEventIcs,
  formatBytes,
  formatDateTime,
  formatPhone,
  formatPrice,
  parseVideoEmbed,
} from '@/lib/format';
import { isSafeUrl } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import type {
  BookingResponse,
  EventDetailsResponse,
  EventListItemResponse,
  EventReviewsResponse,
  ProfileResponse,
  ReviewResponse,
} from '@/types/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { SportCover } from '@/components/ui/sport-placeholder';
import { LocationPickerMap } from '@/components/map/LocationPickerMap';

export function EventPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = Number(id);
  const { t } = useTranslation();
  const { user, lang } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();

  const fromCatalog = (location.state as { fromCatalog?: string } | null)?.fromCatalog || '';

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [selectedOfferId, setSelectedOfferId] = useState<string>('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [bookingDone, setBookingDone] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewBody, setReviewBody] = useState('');

  const { data: event, isLoading, isError } = useQuery<EventDetailsResponse>({
    queryKey: ['event', eventId, lang],
    queryFn: () => api.get<EventDetailsResponse>(`/api/v1/events/${eventId}`),
    enabled: Number.isInteger(eventId) && eventId > 0,
    retry: false,
  });

  const { data: reviewsData } = useQuery<EventReviewsResponse>({
    queryKey: ['event', eventId, 'reviews', lang],
    queryFn: () => api.get<EventReviewsResponse>(`/api/v1/events/${eventId}/reviews?size=20`),
    enabled: !!event,
  });

  const { data: profile } = useQuery<ProfileResponse>({
    queryKey: ['account', 'profile', lang],
    queryFn: () => api.get<ProfileResponse>('/api/v1/account/profile'),
    enabled: !!user,
    staleTime: 60_000,
  });

  const { data: favorites = [] } = useQuery<EventListItemResponse[]>({
    queryKey: ['account', 'favorites', lang],
    queryFn: () => api.get<EventListItemResponse[]>('/api/v1/account/favorites'),
    enabled: !!user,
  });

  const contactsPrefilled = useRef(false);
  useEffect(() => {
    if (contactsPrefilled.current) return;
    if (profile) {
      setContactName(profile.displayName || '');
      setContactPhone(profile.phone || '');
      setContactEmail(profile.email || user?.email || '');
      contactsPrefilled.current = true;
    } else if (user) {
      setContactName((prev) => prev || user.displayName || '');
      setContactEmail((prev) => prev || user.email || '');
    }
  }, [profile, user]);

  useEffect(() => {
    if (event?.offers.length && !selectedOfferId) {
      setSelectedOfferId(String(event.offers[0].id));
    }
  }, [event?.offers, selectedOfferId]);

  const isFavorite = favorites.some((f) => f.id === eventId);

  const toggleFavorite = useMutation({
    mutationFn: () =>
      isFavorite
        ? api.del(`/api/v1/account/favorites/${eventId}`)
        : api.post(`/api/v1/account/favorites/${eventId}`),
    onSuccess: () => {
      toast.success(isFavorite ? t('event.favoriteRemoved') : t('event.favoriteAdded'));
      void queryClient.invalidateQueries({ queryKey: ['account', 'favorites'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const submitBooking = useMutation({
    mutationFn: () => {
      const offerId = Number(selectedOfferId || event?.offers[0]?.id);
      return api.post<BookingResponse>(`/api/v1/events/${eventId}/bookings`, {
        offerId,
        contactName: contactName.trim(),
        contactPhone: contactPhone.trim() || null,
        contactEmail: contactEmail.trim() || null,
      });
    },
    onSuccess: () => {
      setBookingDone(true);
      toast.success(t('event.bookingSuccess'));
      void queryClient.invalidateQueries({ queryKey: ['event', eventId] });
      void queryClient.invalidateQueries({ queryKey: ['account', 'bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const submitReview = useMutation({
    mutationFn: () =>
      api.post<ReviewResponse>(`/api/v1/events/${eventId}/reviews`, {
        rating: reviewRating,
        body: reviewBody.trim(),
      }),
    onSuccess: (created) => {
      setReviewBody('');
      toast.success(
        created.status === 'PUBLISHED'
          ? t('event.reviewPublishedInstant')
          : t('event.reviewSubmittedModeration'),
      );
      void queryClient.invalidateQueries({ queryKey: ['event', eventId, 'reviews'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-12 w-3/4" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-96 lg:col-span-2 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (isError || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">{t('event.notFound')}</h1>
        <Button variant="outline" className="mt-6" asChild>
          <Link to={`/catalog${fromCatalog}`}>
            <ArrowLeft className="h-4 w-4" />
            {t('event.backToCatalog')}
          </Link>
        </Button>
      </div>
    );
  }

  const photos = event.media.filter((m) => m.type === 'IMAGE' && isSafeUrl(m.url));
  const docs = event.media.filter((m) => m.type === 'DOCUMENT' && isSafeUrl(m.url));
  const videos = event.media.filter((m) => m.type === 'VIDEO_LINK' && isSafeUrl(m.url));

  const fullAddress = [
    event.address.region,
    event.address.district,
    event.address.locality,
    event.address.street,
    event.address.building,
  ]
    .filter(Boolean)
    .join(', ');

  const handleShare = () => {
    void navigator.clipboard.writeText(window.location.href);
    toast.success(t('common.copied'));
  };

  const ageLabel =
    event.ageMin != null && event.ageMax != null
      ? t('catalog.ageRange', { min: event.ageMin, max: event.ageMax })
      : event.ageMin != null
        ? t('catalog.ageFrom', { min: event.ageMin })
        : event.ageMax != null
          ? t('catalog.ageTo', { max: event.ageMax })
          : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link
          to={`/catalog${fromCatalog}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('event.backToCatalog')}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleShare}>
            <Share2 className="h-4 w-4" />
            {t('event.share')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadEventIcs({
                id: event.id,
                title: event.title,
                description: event.description,
                startsAt: event.startsAt,
                endsAt: event.endsAt,
                location: fullAddress,
              })
            }
          >
            <CalendarPlus className="h-4 w-4" />
            {t('event.addToCalendar')}
          </Button>
          {user && (
            <Button
              variant={isFavorite ? 'dark' : 'outline'}
              size="sm"
              loading={toggleFavorite.isPending}
              onClick={() => toggleFavorite.mutate()}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`} />
              {isFavorite ? t('event.inFavorites') : t('event.addToFavorites')}
            </Button>
          )}
        </div>
      </div>

      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Badge variant="dark">{t(`eventTypes.${event.type}`)}</Badge>
          {event.sports.map((s) => (
            <Badge key={s.id} variant="emerald">
              {s.name}
            </Badge>
          ))}
          <Badge variant={event.registrationOpen ? 'emerald' : 'rose'}>
            {event.registrationOpen ? t('event.registrationOpen') : t('event.registrationClosed')}
          </Badge>
          {reviewsData?.averageRating && (
            <Badge variant="amber" className="tabular-nums">
              <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
              {reviewsData.averageRating} ({reviewsData.totalElements})
            </Badge>
          )}
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{event.title}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {t('event.organizer')}:{' '}
          <Link
            to={`/providers/${event.organizer.id}`}
            className="font-semibold text-emerald-700 hover:underline"
          >
            {event.organizer.name}
          </Link>
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Gallery */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            {photos.length > 0 ? (
              <div>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(0)}
                  className="block w-full aspect-[16/9] overflow-hidden bg-slate-100 cursor-zoom-in"
                >
                  <img
                    src={photos[0].url}
                    alt={`${event.title} — 1`}
                    className="h-full w-full object-cover hover:scale-[1.02] transition-transform duration-300"
                  />
                </button>
                {photos.length > 1 && (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 p-3 bg-slate-50 border-t border-slate-100">
                    {photos.map((photo, idx) => (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => setLightboxIdx(idx)}
                        className="aspect-square overflow-hidden rounded-lg border border-slate-200 hover:border-emerald-500 cursor-pointer"
                      >
                        <img
                          src={photo.url}
                          alt={`${event.title} — ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="aspect-[16/8]">
                <SportCover title={event.title} sportName={event.sports[0]?.name} seed={event.id} />
              </div>
            )}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t('event.description')}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{event.description}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('event.conditions')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{event.conditions}</p>
              {event.program && (
                <div className="border-t border-slate-100 pt-4">
                  <h3 className="text-sm font-bold text-slate-900 mb-2">{t('event.program')}</h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{event.program}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {videos.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Video className="h-5 w-5 text-emerald-600" />
                  {t('event.videos')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {videos.map((v) => {
                  const parsed = parseVideoEmbed(v.url);
                  return parsed ? (
                    <div key={v.id} className="overflow-hidden rounded-xl border border-slate-200 aspect-video">
                      <iframe
                        src={parsed.embedUrl}
                        title={`${event.title} (${parsed.provider})`}
                        className="h-full w-full"
                        allowFullScreen
                        sandbox="allow-scripts allow-same-origin allow-presentation"
                      />
                    </div>
                  ) : (
                    <a
                      key={v.id}
                      href={v.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:underline"
                    >
                      <Video className="h-4 w-4" />
                      {v.url}
                    </a>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {docs.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-emerald-600" />
                  {t('event.documents')}
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-slate-100">
                {docs.map((doc) => (
                  <a
                    key={doc.id}
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between py-3 text-sm hover:text-emerald-700"
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      <FileText className="h-4 w-4 text-slate-400" />
                      {doc.fileName || t('event.documentFallback')}
                    </span>
                    <span className="text-xs text-slate-400 tabular-nums">{formatBytes(doc.sizeBytes)}</span>
                  </a>
                ))}
              </CardContent>
            </Card>
          )}

          {event.latitude != null && event.longitude != null && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-emerald-600" />
                  {t('event.venueMap')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <LocationPickerMap latitude={event.latitude} longitude={event.longitude} readOnly heightClass="h-64" />
                <p className="mt-2.5 text-xs text-slate-500">{fullAddress}</p>
              </CardContent>
            </Card>
          )}

          {/* Reviews */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{t('event.reviewsTitle')}</CardTitle>
                {reviewsData?.averageRating && (
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-amber-600 tabular-nums">
                    <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                    {reviewsData.averageRating} / 5
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {reviewsData && reviewsData.content.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {reviewsData.content.map((rev) => (
                    <div key={rev.id} className="py-4 first:pt-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">{rev.author}</span>
                        <span className="text-xs text-slate-400 tabular-nums">
                          {formatDateTime(rev.createdAt, lang)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="mt-2 text-sm text-slate-700 leading-relaxed">{rev.body}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">{t('event.reviewsEmpty')}</p>
              )}

              {user && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!reviewBody.trim()) return;
                    submitReview.mutate();
                  }}
                  className="border-t border-slate-100 pt-5 space-y-3"
                >
                  <h3 className="text-sm font-bold text-slate-900">{t('event.writeReview')}</h3>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-600 mr-2">{t('event.ratingLabel')}:</span>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="p-0.5 cursor-pointer"
                        aria-label={`${star} / 5`}
                      >
                        <Star
                          className={`h-5 w-5 transition-colors ${
                            star <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <Textarea
                    value={reviewBody}
                    onChange={(e) => setReviewBody(e.target.value)}
                    placeholder={t('event.reviewPlaceholder')}
                    maxLength={2000}
                    required
                  />
                  <Button type="submit" loading={submitReview.isPending} disabled={!reviewBody.trim()}>
                    {t('event.submitReview')}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right sticky column: facts + offers + booking */}
        <div className="lg:col-span-4 space-y-6">
          <div className="sticky top-22 space-y-6">
            <Card>
              <CardContent className="pt-6 space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Calendar className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">{t('event.startsAt')}</p>
                    <p className="font-semibold text-slate-900 tabular-nums">{formatDateTime(event.startsAt, lang)}</p>
                    {event.endsAt && (
                      <p className="text-xs text-slate-500 tabular-nums">
                        {t('event.endsAt')}: {formatDateTime(event.endsAt, lang)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">{t('event.location')}</p>
                    <p className="font-medium text-slate-900">{fullAddress}</p>
                  </div>
                </div>

                {ageLabel && (
                  <div className="flex items-start gap-3">
                    <Users className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-slate-500">{t('event.age')}</p>
                      <p className="font-medium text-slate-900">{ageLabel}</p>
                    </div>
                  </div>
                )}

                {event.skillLevel && (
                  <div className="border-t border-slate-100 pt-3">
                    <p className="text-xs text-slate-500">{t('event.skillLevel')}</p>
                    <p className="font-medium text-slate-900">{event.skillLevel}</p>
                  </div>
                )}

                {event.participantLimit !== null && (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-500">{t('event.freeSeats')}</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {event.freeSeats ?? 0} / {event.participantLimit}
                    </span>
                  </div>
                )}

                {event.registrationDeadline && (
                  <div className="flex items-start gap-3 border-t border-slate-100 pt-3">
                    <Clock className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-slate-500">{t('event.deadline')}</p>
                      <p className="font-medium text-slate-900 tabular-nums">
                        {formatDateTime(event.registrationDeadline, lang)}
                      </p>
                    </div>
                  </div>
                )}

                {(event.contactPhone || event.contactEmail) && (
                  <div className="border-t border-slate-100 pt-3 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-500">{t('event.contacts')}</p>
                    {event.contactPhone && (
                      <a
                        href={`tel:${event.contactPhone}`}
                        className="flex items-center gap-2 font-medium text-emerald-700 hover:underline tabular-nums"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {formatPhone(event.contactPhone)}
                      </a>
                    )}
                    {event.contactEmail && (
                      <a
                        href={`mailto:${event.contactEmail}`}
                        className="flex items-center gap-2 font-medium text-emerald-700 hover:underline break-all"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {event.contactEmail}
                      </a>
                    )}
                  </div>
                )}

                <div className="border-t border-slate-100 pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    {t('event.offersTitle')}
                  </p>
                  <div className="space-y-2">
                    {event.offers.map((offer) => (
                      <div
                        key={offer.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm"
                      >
                        <span className="font-medium text-slate-800">{offer.title}</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {formatPrice(offer.price, offer.currency, lang)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Booking form */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('event.bookingTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                {!event.registrationOpen ? (
                  <p className="rounded-xl bg-rose-50 p-3.5 text-sm font-medium text-rose-800">
                    {t('event.registrationClosed')}
                  </p>
                ) : !user ? (
                  <div className="space-y-3">
                    <p className="text-sm text-slate-600">{t('event.loginToBook')}</p>
                    <Button className="w-full" asChild>
                      <Link to={`/login?redirect=${encodeURIComponent(`/events/${event.id}`)}`}>
                        {t('nav.login')}
                      </Link>
                    </Button>
                  </div>
                ) : bookingDone ? (
                  <div className="space-y-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950">
                    <p className="font-semibold">{t('event.bookingSuccess')}</p>
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/account/bookings">{t('account.tabBookings')}</Link>
                    </Button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitBooking.mutate();
                    }}
                    className="space-y-3.5"
                  >
                    <div>
                      <Label htmlFor="bk-offer" required>
                        {t('event.selectOffer')}
                      </Label>
                      {event.offers.length <= 4 ? (
                        <div className="space-y-1.5">
                          {event.offers.map((o) => {
                            const active = (selectedOfferId || String(event.offers[0]?.id || '')) === String(o.id);
                            return (
                              <label
                                key={o.id}
                                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs cursor-pointer transition-colors ${
                                  active
                                    ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 font-semibold'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="radio"
                                    name="booking-offer"
                                    value={String(o.id)}
                                    checked={active}
                                    onChange={() => setSelectedOfferId(String(o.id))}
                                    className="accent-emerald-600"
                                  />
                                  <span className="truncate">{o.title}</span>
                                </span>
                                <span className="font-bold tabular-nums shrink-0">
                                  {formatPrice(o.price, o.currency, lang)}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <Combobox
                          id="bk-offer"
                          value={selectedOfferId || String(event.offers[0]?.id || '')}
                          onChange={setSelectedOfferId}
                          options={event.offers.map((o) => ({
                            value: String(o.id),
                            label: `${o.title} — ${formatPrice(o.price, o.currency, lang)}`,
                          }))}
                          searchable={event.offers.length > 6}
                          ariaLabel={t('event.selectOffer')}
                        />
                      )}
                    </div>
                    <div>
                      <Label htmlFor="bk-name" required>
                        {t('event.contactName')}
                      </Label>
                      <Input
                        id="bk-name"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="bk-phone">{t('event.contactPhone')}</Label>
                      <Input
                        id="bk-phone"
                        type="tel"
                        placeholder="+375291234567"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="bk-email">{t('event.contactEmail')}</Label>
                      <Input
                        id="bk-email"
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                      />
                    </div>
                    <p className="text-xs text-slate-500">{t('event.contactHint')}</p>
                    <Button type="submit" className="w-full" loading={submitBooking.isPending}>
                      {t('event.submitBooking')}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Photo Lightbox */}
      <Dialog open={lightboxIdx !== null} onOpenChange={(open) => !open && setLightboxIdx(null)}>
        <DialogContent className="max-w-4xl bg-slate-950 border-slate-800 p-2 sm:p-4">
          <DialogTitle className="sr-only">{event.title}</DialogTitle>
          {lightboxIdx !== null && photos[lightboxIdx] && (
            <div className="relative flex flex-col items-center">
              <img
                src={photos[lightboxIdx].url}
                alt={`${event.title} — ${lightboxIdx + 1}`}
                className="max-h-[78vh] w-auto rounded-xl object-contain"
              />
              {photos.length > 1 && (
                <div className="mt-3 flex items-center gap-4 text-white">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setLightboxIdx((lightboxIdx - 1 + photos.length) % photos.length)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-xs font-semibold tabular-nums">
                    {lightboxIdx + 1} / {photos.length}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % photos.length)}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
