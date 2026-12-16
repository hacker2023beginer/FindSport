import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Bell,
  Calendar,
  Check,
  CheckCheck,
  Download,
  ExternalLink,
  Heart,
  MapPin,
  Shield,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, formatPrice } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import type {
  BookingResponse,
  DictionaryItemResponse,
  EventListItemResponse,
  Language,
  NotificationResponse,
  PageResponse,
  ProfileResponse,
} from '@/types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, statusBadgeVariant } from '@/components/ui/badge';
import { Input, Label, PasswordInput } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { Switch } from '@/components/ui/switch';
import { SportMultiSelect } from '@/components/ui/sport-multi-select';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { MfaManagerCard } from '@/components/mfa/MfaManagerCard';

type Section = 'profile' | 'bookings' | 'favorites' | 'notifications' | 'security';
const VALID_SECTIONS: Section[] = ['profile', 'bookings', 'favorites', 'notifications', 'security'];

export function AccountPage() {
  const { section } = useParams<{ section?: string }>();
  const activeSection: Section = VALID_SECTIONS.includes(section as Section) ? (section as Section) : 'profile';
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isLoading: authLoading, lang, setLang, logout, unreadNotifications } = useAuth();

  if (!authLoading && !user) {
    return <Navigate to={`/login?redirect=/account/${activeSection}`} replace />;
  }

  const tabs: Array<{ id: Section; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'profile', label: t('account.tabProfile'), icon: UserIcon },
    { id: 'bookings', label: t('account.tabBookings'), icon: Calendar },
    { id: 'favorites', label: t('account.tabFavorites'), icon: Heart },
    { id: 'notifications', label: t('account.tabNotifications'), icon: Bell, badge: unreadNotifications },
    { id: 'security', label: t('account.tabSecurity'), icon: Shield },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">{t('account.title')}</h1>
        {user && (
          <p className="mt-1 text-sm text-slate-500">
            {user.displayName || user.email} · {t(`roles.${user.role}`)}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <nav aria-label="Account sections" className="lg:col-span-3 flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <Link
                key={tab.id}
                to={`/account/${tab.id}`}
                className={cn(
                  'flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {tab.label}
                </span>
                {tab.badge && tab.badge > 0 ? (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
                      active ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-700',
                    )}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="lg:col-span-9 space-y-6">
          {authLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <>
              {activeSection === 'profile' && <ProfileSection lang={lang} setLang={setLang} />}
              {activeSection === 'bookings' && <BookingsSection lang={lang} />}
              {activeSection === 'favorites' && <FavoritesSection lang={lang} />}
              {activeSection === 'notifications' && <NotificationsSection lang={lang} />}
              {activeSection === 'security' && (
                <SecuritySection
                  canUseMfa={!!user?.canUseMfa}
                  onAccountDeleted={async () => {
                    await logout();
                    queryClient.clear();
                    navigate('/', { replace: true });
                  }}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ProfileSection({ lang, setLang }: { lang: Language; setLang: (l: Language) => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: profile, isLoading } = useQuery<ProfileResponse>({
    queryKey: ['account', 'profile', lang],
    queryFn: () => api.get<ProfileResponse>('/api/v1/account/profile'),
  });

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

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [regionId, setRegionId] = useState<string>('');
  const [sportIds, setSportIds] = useState<number[]>([]);
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(lang);
  const [personalization, setPersonalization] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setPhone(profile.phone || '');
    setRegionId(profile.region ? String(profile.region.id) : '');
    setSportIds(profile.sportInterests.map((s) => s.id));
    setPreferredLanguage(profile.preferredLanguage);
    setPersonalization(profile.personalizationConsent);
    setEmailNotifications(profile.emailNotifications);
  }, [profile]);

  const saveProfile = useMutation({
    mutationFn: () =>
      api.put<ProfileResponse>('/api/v1/account/profile', {
        displayName: displayName.trim() || null,
        phone: phone.trim() || null,
        regionId: regionId ? Number(regionId) : null,
        sportIds,
        preferredLanguage,
      }),
    onSuccess: (updated) => {
      if (updated.preferredLanguage !== lang) {
        setLang(updated.preferredLanguage);
      }
      void queryClient.invalidateQueries({ queryKey: ['account', 'profile'] });
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success(t('account.profileSaved'));
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const saveSettings = useMutation({
    mutationFn: (next: { personalizationConsent: boolean; emailNotifications: boolean }) =>
      api.put<ProfileResponse>('/api/v1/account/settings', next),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['account', 'profile'] });
      toast.success(t('account.settingsSaved'));
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('account.profileTitle')}</CardTitle>
          <CardDescription>{profile?.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveProfile.mutate();
            }}
            className="space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="prof-name">{t('auth.displayName')}</Label>
                <Input
                  id="prof-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={100}
                />
              </div>
              <div>
                <Label htmlFor="prof-phone">{t('account.phone')}</Label>
                <Input
                  id="prof-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+375291234567"
                />
              </div>
              <div>
                <Label htmlFor="prof-region">{t('account.region')}</Label>
                <Combobox
                  id="prof-region"
                  value={regionId}
                  onChange={setRegionId}
                  options={regions.map((r) => ({ value: String(r.id), label: r.name }))}
                  placeholder={t('account.noRegion')}
                  clearable
                  searchable={false}
                  ariaLabel={t('account.region')}
                />
              </div>
              <div>
                <Label htmlFor="prof-lang">{t('account.preferredLanguage')}</Label>
                <Combobox
                  id="prof-lang"
                  value={preferredLanguage}
                  onChange={(v) => setPreferredLanguage((v || 'RU') as Language)}
                  options={[
                    { value: 'RU', label: 'Русский (RU)' },
                    { value: 'EN', label: 'English (EN)' },
                  ]}
                  searchable={false}
                  ariaLabel={t('account.preferredLanguage')}
                />
              </div>
            </div>

            <div>
              <Label>{t('account.interests')}</Label>
              <SportMultiSelect
                sports={sports}
                selected={sportIds}
                onChange={setSportIds}
                placeholder={t('catalog.sportSearch')}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={saveProfile.isPending}>
                {t('common.save')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('account.consentsTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">{t('account.personalizationConsent')}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t('account.personalizationDesc')}</p>
            </div>
            <Switch
              checked={personalization}
              onCheckedChange={(checked) => {
                setPersonalization(checked);
                saveSettings.mutate({ personalizationConsent: checked, emailNotifications });
              }}
              aria-label={t('account.personalizationConsent')}
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">{t('account.emailNotifications')}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t('account.emailNotificationsDesc')}</p>
            </div>
            <Switch
              checked={emailNotifications}
              onCheckedChange={(checked) => {
                setEmailNotifications(checked);
                saveSettings.mutate({ personalizationConsent: personalization, emailNotifications: checked });
              }}
              aria-label={t('account.emailNotifications')}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function BookingsSection({ lang }: { lang: Language }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [cancelId, setCancelId] = useState<number | null>(null);

  const { data, isLoading } = useQuery<PageResponse<BookingResponse>>({
    queryKey: ['account', 'bookings', page, lang],
    queryFn: () => api.get<PageResponse<BookingResponse>>(`/api/v1/account/bookings?page=${page}&size=10`),
  });

  const cancelBooking = useMutation({
    mutationFn: (id: number) => api.post(`/api/v1/account/bookings/${id}/cancel`),
    onSuccess: () => {
      setCancelId(null);
      toast.success(t('account.bookingCancelled'));
      void queryClient.invalidateQueries({ queryKey: ['account', 'bookings'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const items = data?.content ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.tabBookings')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-slate-500">{t('account.bookingsEmpty')}</p>
            <Link to="/catalog">
              <Button variant="outline">{t('nav.catalog')}</Button>
            </Link>
          </div>
        ) : (
          items.map((b) => (
            <div
              key={b.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/events/${b.eventId}`}
                    className="font-semibold text-slate-900 hover:text-emerald-700 truncate"
                  >
                    {b.eventTitle}
                  </Link>
                  <Badge variant={statusBadgeVariant(b.status)}>{b.statusLabel}</Badge>
                </div>
                <p className="text-xs text-slate-500">
                  {b.offerTitle} · {formatPrice(b.price, b.currency, lang)}
                  {b.eventStartsAt ? ` · ${formatDateTime(b.eventStartsAt, lang)}` : ''}
                </p>
                {b.rejectionReason && (
                  <p className="text-xs text-rose-700 bg-rose-50 rounded-lg px-2.5 py-1.5 mt-1">
                    {b.rejectionReason}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link to={`/events/${b.eventId}`}>
                  <Button variant="outline" size="sm">
                    {t('common.open')}
                  </Button>
                </Link>
                {b.cancelable && (
                  <Button variant="destructiveOutline" size="sm" onClick={() => setCancelId(b.id)}>
                    {t('account.cancelBooking')}
                  </Button>
                )}
              </div>
            </div>
          ))
        )}

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <Button variant="outline" size="sm" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
              {t('common.back')}
            </Button>
            <span className="text-xs text-slate-500">
              {t('common.pageOf', { page: page + 1, total: data.totalPages })}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page + 1 >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('common.next')}
            </Button>
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={cancelId !== null}
        onOpenChange={(open) => !open && setCancelId(null)}
        title={t('account.cancelBookingTitle')}
        description={t('account.cancelBookingDesc')}
        confirmLabel={t('account.cancelBooking')}
        cancelLabel={t('common.cancel')}
        loading={cancelBooking.isPending}
        onConfirm={() => cancelId !== null && cancelBooking.mutate(cancelId)}
      />
    </Card>
  );
}

function FavoritesSection({ lang }: { lang: Language }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: items = [], isLoading } = useQuery<EventListItemResponse[]>({
    queryKey: ['account', 'favorites', lang],
    queryFn: () => api.get<EventListItemResponse[]>('/api/v1/account/favorites'),
  });

  const removeFavorite = useMutation({
    mutationFn: (eventId: number) => api.del(`/api/v1/account/favorites/${eventId}`),
    onSuccess: () => {
      toast.success(t('event.favoriteRemoved'));
      void queryClient.invalidateQueries({ queryKey: ['account', 'favorites'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.tabFavorites')}</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-slate-500">{t('account.favoritesEmpty')}</p>
            <Link to="/catalog">
              <Button variant="outline">{t('nav.catalog')}</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 hover:border-emerald-300 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="emerald">{t(`eventTypes.${ev.type}`)}</Badge>
                    {ev.sports.slice(0, 2).map((sp) => (
                      <Badge key={sp}>{sp}</Badge>
                    ))}
                  </div>
                  <Link
                    to={`/events/${ev.id}`}
                    className="block text-base font-bold text-slate-900 hover:text-emerald-700"
                  >
                    {ev.title}
                  </Link>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {formatDateTime(ev.startsAt, lang)}
                  </p>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {ev.address.locality}, {ev.address.region}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    {formatPrice(ev.minPrice, ev.currency, lang)}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFavorite.mutate(ev.id)}
                      loading={removeFavorite.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('account.removeFavorite')}
                    </Button>
                    <Link to={`/events/${ev.id}`}>
                      <Button variant="outline" size="sm">
                        {t('common.open')}
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function NotificationsSection({ lang }: { lang: Language }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);

  const { data, isLoading } = useQuery<PageResponse<NotificationResponse>>({
    queryKey: ['notifications', 'list', page],
    queryFn: () => api.get<PageResponse<NotificationResponse>>(`/api/v1/account/notifications?page=${page}&size=15`),
  });

  const markRead = useMutation({
    mutationFn: (id: number) => api.post(`/api/v1/account/notifications/${id}/read`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => api.post('/api/v1/account/notifications/read-all'),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const items = data?.content ?? [];
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle>{t('account.tabNotifications')}</CardTitle>
        {items.some((n) => !n.read) && (
          <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()} loading={markAllRead.isPending}>
            <CheckCheck className="h-4 w-4" />
            {t('account.markAllRead')}
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-2.5">
        {items.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">{t('account.notificationsEmpty')}</p>
        ) : (
          items.map((n) => {
            const safeLink = n.link && n.link.startsWith('/') && !n.link.startsWith('//') ? n.link : null;
            return (
              <div
                key={n.id}
                className={cn(
                  'rounded-xl border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 transition-colors',
                  n.read ? 'border-slate-200 bg-white' : 'border-emerald-200 bg-emerald-50/50',
                )}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {!n.read && <span className="h-2 w-2 rounded-full bg-emerald-600 shrink-0" />}
                    <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                  </div>
                  {n.body && <p className="text-sm text-slate-600">{n.body}</p>}
                  <p className="text-xs text-slate-400">{formatDateTime(n.createdAt, lang)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {safeLink && (
                    <Link to={safeLink}>
                      <Button variant="outline" size="sm">
                        <ExternalLink className="h-3.5 w-3.5" />
                        {t('common.open')}
                      </Button>
                    </Link>
                  )}
                  {!n.read && (
                    <Button variant="ghost" size="sm" onClick={() => markRead.mutate(n.id)}>
                      <Check className="h-3.5 w-3.5" />
                      {t('account.markRead')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <Button variant="outline" size="sm" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
              {t('common.back')}
            </Button>
            <span className="text-xs text-slate-500">
              {t('common.pageOf', { page: page + 1, total: data.totalPages })}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page + 1 >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('common.next')}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SecuritySection({
  canUseMfa,
  onAccountDeleted,
}: {
  canUseMfa: boolean;
  onAccountDeleted: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const changePassword = useMutation({
    mutationFn: () => api.put('/api/v1/account/password', { currentPassword, newPassword }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      toast.success(t('account.passwordChanged'));
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const deleteAccount = useMutation({
    mutationFn: () => api.del('/api/v1/account'),
    onSuccess: async () => {
      setDeleteOpen(false);
      toast.success(t('account.accountDeleted'));
      await onAccountDeleted();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('account.passwordTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              changePassword.mutate();
            }}
            className="max-w-md space-y-4"
          >
            <div>
              <Label htmlFor="pw-curr" required>
                {t('account.currentPassword')}
              </Label>
              <PasswordInput
                id="pw-curr"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="pw-new" required>
                {t('account.newPassword')}
              </Label>
              <PasswordInput
                id="pw-new"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <p className="mt-1 text-xs text-slate-500">{t('auth.passwordHint')}</p>
            </div>
            <Button type="submit" loading={changePassword.isPending}>
              {t('account.changePasswordBtn')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {canUseMfa && <MfaManagerCard />}

      <Card>
        <CardHeader>
          <CardTitle>{t('account.dataExportTitle')}</CardTitle>
          <CardDescription>{t('account.dataExportDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <a href="/api/v1/account/export" download="findsport-personal-data.json">
            <Button variant="outline" type="button">
              <Download className="h-4 w-4" />
              {t('account.downloadExport')}
            </Button>
          </a>
        </CardContent>
      </Card>

      <Card className="border-rose-200">
        <CardHeader>
          <CardTitle className="text-rose-700">{t('account.dangerZone')}</CardTitle>
          <CardDescription>{t('account.deleteAccountDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" />
            {t('account.deleteAccountBtn')}
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t('account.deleteAccountConfirmTitle')}
        description={t('account.deleteAccountConfirmDesc')}
        confirmLabel={t('account.deleteAccountBtn')}
        cancelLabel={t('common.cancel')}
        loading={deleteAccount.isPending}
        onConfirm={() => deleteAccount.mutate()}
      />
    </div>
  );
}
