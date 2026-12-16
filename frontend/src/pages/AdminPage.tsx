import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  Download,
  KeyRound,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Trash2,
  Users,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import type {
  AdminBookingRow,
  AdminDashboardResponse,
  AdminSportResponse,
  AdminUserResponse,
  BookingStatus,
  CardStatus,
  DictionaryItemResponse,
  Language,
  LocalityResponse,
  PageResponse,
  ReviewResponse,
  UserRole,
} from '@/types/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, statusBadgeVariant } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { OptionalEnSection } from '@/components/ui/optional-en-section';
import { Switch } from '@/components/ui/switch';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { MfaManagerCard } from '@/components/mfa/MfaManagerCard';

type Section = 'dashboard' | 'users' | 'dictionaries' | 'bookings' | 'reviews' | 'settings' | 'security';
const VALID_SECTIONS: Section[] = ['dashboard', 'users', 'dictionaries', 'bookings', 'reviews', 'settings', 'security'];
const ALL_ROLES: UserRole[] = ['USER', 'PROVIDER', 'MODERATOR', 'ADMIN'];

export function AdminPage() {
  const { section } = useParams<{ section?: string }>();
  const activeSection: Section = VALID_SECTIONS.includes(section as Section) ? (section as Section) : 'dashboard';
  const { t } = useTranslation();
  const { user, isLoading: authLoading, lang } = useAuth();

  if (!authLoading && !user) {
    return <Navigate to={`/login?redirect=/admin/${activeSection}`} replace />;
  }

  const allowed = user?.role === 'ADMIN';

  const tabs: Array<{ id: Section; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: t('admin.tabDashboard'), icon: BarChart3 },
    { id: 'users', label: t('admin.tabUsers'), icon: Users },
    { id: 'dictionaries', label: t('admin.tabDictionaries'), icon: BookOpen },
    { id: 'bookings', label: t('admin.tabBookings'), icon: ClipboardList },
    { id: 'reviews', label: t('admin.tabReviews'), icon: MessageSquare },
    { id: 'settings', label: t('admin.tabSettings'), icon: Settings },
    { id: 'security', label: t('admin.tabSecurity'), icon: KeyRound },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">{t('admin.title')}</h1>
      </div>

      {authLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !allowed ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-600">{t('provider.accessDenied')}</CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <nav aria-label="Admin sections" className="lg:col-span-3 flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeSection === tab.id;
              return (
                <Link
                  key={tab.id}
                  to={`/admin/${tab.id}`}
                  className={cn(
                    'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          <div className="lg:col-span-9 space-y-6">
            {activeSection === 'dashboard' && <DashboardSection lang={lang} />}
            {activeSection === 'users' && <UsersSection lang={lang} currentUserId={user.id} />}
            {activeSection === 'dictionaries' && <DictionariesSection lang={lang} />}
            {activeSection === 'bookings' && <AdminBookingsSection lang={lang} />}
            {activeSection === 'reviews' && <AdminReviewsSection lang={lang} />}
            {activeSection === 'settings' && <SettingsSection />}
            {activeSection === 'security' && <MfaManagerCard />}
          </div>
        </div>
      )}
    </div>
  );
}

function DashboardSection({ lang }: { lang: Language }) {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery<AdminDashboardResponse>({
    queryKey: ['admin', 'dashboard', lang],
    queryFn: () => api.get<AdminDashboardResponse>('/api/v1/admin/dashboard'),
  });

  if (isLoading || !data) return <Skeleton className="h-80 w-full" />;

  const kpis = [
    { label: t('admin.kpiUsers'), value: data.users },
    { label: t('admin.kpiProviders'), value: data.providers },
    { label: t('admin.kpiEvents'), value: data.events },
    { label: t('admin.kpiPublished'), value: data.publishedEvents },
    { label: t('admin.kpiBookings'), value: data.bookings },
    { label: t('admin.kpiActiveBookings'), value: data.pendingBookings },
    { label: t('admin.kpiReviews'), value: data.reviews },
    { label: t('admin.kpiPendingModeration'), value: data.pendingModerations },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="pt-5 pb-5">
              <p className="text-xs font-medium text-slate-500">{k.label}</p>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">{k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <a href="/api/v1/admin/exports/bookings.csv" download="bookings.csv">
          <Button variant="outline">
            <Download className="h-4 w-4" />
            {t('admin.exportBookings')}
          </Button>
        </a>
        <a href="/api/v1/admin/exports/events.csv" download="events.csv">
          <Button variant="outline">
            <Download className="h-4 w-4" />
            {t('admin.exportEvents')}
          </Button>
        </a>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('admin.chartBySport')}</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {data.eventsBySport.length === 0 ? (
              <p className="pt-20 text-center text-sm text-slate-400">{t('common.noData')}</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.eventsBySport} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#059669" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('admin.chartByRegion')}</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {data.eventsByRegion.length === 0 ? (
              <p className="pt-20 text-center text-sm text-slate-400">{t('common.noData')}</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.eventsByRegion} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function UsersSection({ lang, currentUserId }: { lang: Language; currentUserId: number }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [blocked, setBlocked] = useState('');
  const [page, setPage] = useState(0);
  const [confirmBlock, setConfirmBlock] = useState<AdminUserResponse | null>(null);

  const queryParams = new URLSearchParams({ page: String(page), size: '15' });
  if (q.trim()) queryParams.set('q', q.trim());
  if (role) queryParams.set('role', role);
  if (blocked) queryParams.set('blocked', blocked);

  const { data, isLoading } = useQuery<PageResponse<AdminUserResponse>>({
    queryKey: ['admin', 'users', q, role, blocked, page],
    queryFn: () => api.get<PageResponse<AdminUserResponse>>(`/api/v1/admin/users?${queryParams.toString()}`),
  });

  const changeRole = useMutation({
    mutationFn: ({ id, nextRole }: { id: number; nextRole: UserRole }) =>
      api.put(`/api/v1/admin/users/${id}/role`, { role: nextRole }),
    onSuccess: () => {
      toast.success(t('admin.roleUpdated'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const toggleBlock = useMutation({
    mutationFn: (u: AdminUserResponse) =>
      api.post(`/api/v1/admin/users/${u.id}/${u.blocked ? 'unblock' : 'block'}`),
    onSuccess: () => {
      setConfirmBlock(null);
      toast.success(t('admin.blockUpdated'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('admin.tabUsers')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
              placeholder={t('admin.usersSearch')}
              className="pl-9"
            />
          </div>
          <Combobox
            value={role}
            onChange={(v) => {
              setRole(v);
              setPage(0);
            }}
            options={ALL_ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) }))}
            placeholder={t('admin.allRoles')}
            clearable
            searchable={false}
            ariaLabel={t('admin.colRole')}
          />
          <Combobox
            value={blocked}
            onChange={(v) => {
              setBlocked(v);
              setPage(0);
            }}
            options={[
              { value: 'false', label: t('admin.active') },
              { value: 'true', label: t('admin.blocked') },
            ]}
            placeholder={t('admin.allStatuses')}
            clearable
            searchable={false}
            ariaLabel={t('admin.colStatus')}
          />
        </div>

        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5">{t('admin.colUser')}</th>
                  <th className="px-3.5 py-2.5">{t('admin.colRole')}</th>
                  <th className="px-3.5 py-2.5">{t('admin.colStatus')}</th>
                  <th className="px-3.5 py-2.5 text-right">{t('admin.colAction')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.content ?? []).map((u) => (
                  <tr key={u.id}>
                    <td className="px-3.5 py-3">
                      <p className="font-semibold text-slate-900">{u.displayName || u.email}</p>
                      <p className="text-xs text-slate-500">
                        {u.email} · {formatDateTime(u.createdAt, lang)}
                      </p>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="w-44">
                        <Combobox
                          value={u.role}
                          disabled={u.id === currentUserId}
                          onChange={(v) => changeRole.mutate({ id: u.id, nextRole: v as UserRole })}
                          options={ALL_ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) }))}
                          searchable={false}
                          ariaLabel={t('admin.colRole')}
                        />
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <Badge variant={u.blocked ? 'rose' : 'emerald'}>
                        {u.blocked ? t('admin.blocked') : t('admin.active')}
                      </Badge>
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      {u.id !== currentUserId && (
                        <Button
                          size="sm"
                          variant={u.blocked ? 'outline' : 'destructiveOutline'}
                          onClick={() => setConfirmBlock(u)}
                        >
                          {u.blocked ? t('admin.unblockUser') : t('admin.blockUser')}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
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
        open={confirmBlock !== null}
        onOpenChange={(open) => !open && setConfirmBlock(null)}
        title={confirmBlock?.blocked ? t('admin.unblockUser') : t('admin.blockUser')}
        description={confirmBlock?.email || ''}
        confirmLabel={confirmBlock?.blocked ? t('admin.unblockUser') : t('admin.blockUser')}
        cancelLabel={t('common.cancel')}
        destructive={!confirmBlock?.blocked}
        loading={toggleBlock.isPending}
        onConfirm={() => confirmBlock && toggleBlock.mutate(confirmBlock)}
      />
    </Card>
  );
}

function DictionariesSection({ lang }: { lang: Language }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: sports = [] } = useQuery<AdminSportResponse[]>({
    queryKey: ['admin', 'sports'],
    queryFn: () => api.get<AdminSportResponse[]>('/api/v1/admin/sports'),
  });

  const { data: regions = [] } = useQuery<DictionaryItemResponse[]>({
    queryKey: ['dict', 'regions', lang],
    queryFn: () => api.get<DictionaryItemResponse[]>('/api/v1/regions'),
    staleTime: 300_000,
  });

  const { data: localities = [] } = useQuery<LocalityResponse[]>({
    queryKey: ['admin', 'localities', lang],
    queryFn: () => api.get<LocalityResponse[]>('/api/v1/admin/localities'),
  });

  const [sportCode, setSportCode] = useState('');
  const [sportRu, setSportRu] = useState('');
  const [sportEn, setSportEn] = useState('');

  const [locRu, setLocRu] = useState('');
  const [locEn, setLocEn] = useState('');
  const [locRegion, setLocRegion] = useState('MINSK');
  const [locLat, setLocLat] = useState('53.9006');
  const [locLon, setLocLon] = useState('27.5590');
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'sport' | 'locality'; id: number; name: string } | null>(null);

  const regionNameByCode = useMemo(() => new Map(regions.map((r) => [r.code, r.name])), [regions]);

  const addSport = useMutation({
    mutationFn: () =>
      api.post('/api/v1/admin/sports', {
        code: sportCode.trim().toLowerCase(),
        name: { ru: sportRu.trim(), en: sportEn.trim() || null },
      }),
    onSuccess: () => {
      setSportCode('');
      setSportRu('');
      setSportEn('');
      toast.success(t('admin.itemAdded'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'sports'] });
      void queryClient.invalidateQueries({ queryKey: ['dict', 'sports'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const deleteSport = useMutation({
    mutationFn: (id: number) => api.del(`/api/v1/admin/sports/${id}`),
    onSuccess: () => {
      setDeleteTarget(null);
      toast.success(t('admin.itemDeleted'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'sports'] });
      void queryClient.invalidateQueries({ queryKey: ['dict', 'sports'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const addLocality = useMutation({
    mutationFn: () =>
      api.post('/api/v1/admin/localities', {
        nameRu: locRu.trim(),
        nameEn: locEn.trim() || null,
        regionCode: locRegion,
        latitude: Number(locLat),
        longitude: Number(locLon),
      }),
    onSuccess: () => {
      setLocRu('');
      setLocEn('');
      toast.success(t('admin.itemAdded'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'localities'] });
      void queryClient.invalidateQueries({ queryKey: ['dict', 'localities'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const deleteLocality = useMutation({
    mutationFn: (id: number) => api.del(`/api/v1/admin/localities/${id}`),
    onSuccess: () => {
      setDeleteTarget(null);
      toast.success(t('admin.itemDeleted'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'localities'] });
      void queryClient.invalidateQueries({ queryKey: ['dict', 'localities'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.sportsTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addSport.mutate();
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div>
                <Label required>{t('admin.code')}</Label>
                <Input required value={sportCode} onChange={(e) => setSportCode(e.target.value)} placeholder="biathlon" />
              </div>
              <div>
                <Label required>{t('provider.nameLabel')}</Label>
                <Input required value={sportRu} onChange={(e) => setSportRu(e.target.value)} placeholder="Биатлон" />
              </div>
              <Button type="submit" loading={addSport.isPending}>
                <Plus className="h-4 w-4" />
                {t('admin.addSport')}
              </Button>
            </div>
            <OptionalEnSection hasValue={Boolean(sportEn.trim())}>
              <div>
                <Label className="text-xs">{t('provider.nameEn')}</Label>
                <Input value={sportEn} onChange={(e) => setSportEn(e.target.value)} placeholder="Biathlon" />
              </div>
            </OptionalEnSection>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {sports.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">{s.name.ru}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {s.code} {s.name.en ? `· ${s.name.en}` : ''}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDeleteTarget({ kind: 'sport', id: s.id, name: s.name.ru })}
                  aria-label={t('common.delete')}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.localitiesTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addLocality.mutate();
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end">
              <div>
                <Label required>{t('provider.nameLabel')}</Label>
                <Input required value={locRu} onChange={(e) => setLocRu(e.target.value)} placeholder="Борисов" />
              </div>
              <div>
                <Label required>{t('catalog.region')}</Label>
                <Combobox
                  required
                  value={locRegion}
                  onChange={setLocRegion}
                  options={regions.map((r) => ({ value: r.code, label: r.name }))}
                  searchable={false}
                  ariaLabel={t('catalog.region')}
                />
              </div>
              <div>
                <Label required>{t('admin.latitude')}</Label>
                <Input type="number" step="0.0001" required value={locLat} onChange={(e) => setLocLat(e.target.value)} />
              </div>
              <div>
                <Label required>{t('admin.longitude')}</Label>
                <Input type="number" step="0.0001" required value={locLon} onChange={(e) => setLocLon(e.target.value)} />
              </div>
              <Button type="submit" loading={addLocality.isPending}>
                <Plus className="h-4 w-4" />
                {t('admin.addLocality')}
              </Button>
            </div>
            <OptionalEnSection hasValue={Boolean(locEn.trim())}>
              <div>
                <Label className="text-xs">{t('provider.nameEn')}</Label>
                <Input value={locEn} onChange={(e) => setLocEn(e.target.value)} placeholder="Barysaw" />
              </div>
            </OptionalEnSection>
          </form>

          <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
            {localities.map((l) => (
              <div key={l.id} className="flex items-center justify-between px-3.5 py-2 text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{l.nameRu}</span>
                  {l.nameEn && <span className="ml-1.5 text-slate-400">({l.nameEn})</span>}
                  <span className="ml-2 text-slate-500">
                    {regionNameByCode.get(l.regionCode) || l.regionCode} · {l.latitude.toFixed(4)}, {l.longitude.toFixed(4)}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDeleteTarget({ kind: 'locality', id: l.id, name: l.nameRu })}
                  aria-label={t('common.delete')}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('admin.deleteDictTitle')}
        description={t('admin.deleteDictDesc', { name: deleteTarget?.name || '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        loading={deleteSport.isPending || deleteLocality.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'sport') deleteSport.mutate(deleteTarget.id);
          else deleteLocality.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}

function AdminBookingsSection({ lang }: { lang: Language }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<BookingStatus | ''>('');
  const [page, setPage] = useState(0);

  const params = new URLSearchParams({ page: String(page), size: '20' });
  if (status) params.set('status', status);

  const { data, isLoading } = useQuery<PageResponse<AdminBookingRow>>({
    queryKey: ['admin', 'bookings', status, page, lang],
    queryFn: () => api.get<PageResponse<AdminBookingRow>>(`/api/v1/admin/bookings?${params.toString()}`),
  });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle>{t('admin.tabBookings')}</CardTitle>
        <div className="w-52">
          <Combobox
            value={status}
            onChange={(v) => {
              setStatus(v as BookingStatus | '');
              setPage(0);
            }}
            options={(['SUBMITTED', 'CONFIRMED', 'REJECTED', 'CANCELLED_BY_USER'] as BookingStatus[]).map((s) => ({
              value: s,
              label: t(`bookingStatuses.${s}`),
            }))}
            placeholder={t('admin.allStatuses')}
            clearable
            searchable={false}
            ariaLabel={t('admin.colStatus')}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : (data?.content ?? []).length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">{t('common.noData')}</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">{t('admin.colEvent')}</th>
                  <th className="px-3 py-2.5">{t('admin.colUser')}</th>
                  <th className="px-3 py-2.5">{t('admin.colStatus')}</th>
                  <th className="px-3 py-2.5">{t('admin.colDate')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.content ?? []).map((b) => (
                  <tr key={b.id}>
                    <td className="px-3 py-2.5 font-mono text-slate-500">{b.id}</td>
                    <td className="px-3 py-2.5">
                      <Link to={`/events/${b.eventId}`} className="font-medium text-emerald-700 hover:underline">
                        {b.eventTitle}
                      </Link>
                      <p className="text-slate-400">{b.providerName}</p>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{b.userEmail}</td>
                    <td className="px-3 py-2.5">
                      <Badge variant={statusBadgeVariant(b.status)}>{b.statusLabel}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">{formatDateTime(b.createdAt, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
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

function AdminReviewsSection({ lang }: { lang: Language }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<CardStatus | ''>('');
  const [page, setPage] = useState(0);

  const params = new URLSearchParams({ page: String(page), size: '20' });
  if (status) params.set('status', status);

  const { data, isLoading } = useQuery<PageResponse<ReviewResponse>>({
    queryKey: ['admin', 'reviews', status, page, lang],
    queryFn: () => api.get<PageResponse<ReviewResponse>>(`/api/v1/admin/reviews?${params.toString()}`),
  });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle>{t('admin.tabReviews')}</CardTitle>
        <div className="w-52">
          <Combobox
            value={status}
            onChange={(v) => {
              setStatus(v as CardStatus | '');
              setPage(0);
            }}
            options={(['ON_MODERATION', 'PUBLISHED', 'REJECTED'] as CardStatus[]).map((s) => ({
              value: s,
              label: t(`cardStatuses.${s}`),
            }))}
            placeholder={t('admin.allStatuses')}
            clearable
            searchable={false}
            ariaLabel={t('admin.colStatus')}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : (data?.content ?? []).length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">{t('common.noData')}</p>
        ) : (
          (data?.content ?? []).map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 p-3.5 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  {r.author} · {r.rating}/5 · {r.eventTitle}
                </span>
                <Badge variant={statusBadgeVariant(r.status)}>{r.statusLabel}</Badge>
              </div>
              <p className="text-sm text-slate-600">{r.body}</p>
              <p className="text-xs text-slate-400">{formatDateTime(r.createdAt, lang)}</p>
            </div>
          ))
        )}

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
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

function SettingsSection() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery<Record<string, string>>({
    queryKey: ['admin', 'settings'],
    queryFn: () => api.get<Record<string, string>>('/api/v1/admin/settings'),
  });

  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (settings) setValues(settings);
  }, [settings]);

  const save = useMutation({
    mutationFn: () => api.put<Record<string, string>>('/api/v1/admin/settings/batch', values),
    onSuccess: (updated) => {
      setValues(updated);
      toast.success(t('admin.settingsSaved'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      void queryClient.invalidateQueries({ queryKey: ['system', 'status'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('admin.settingsTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-5 max-w-2xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>{t('admin.settingCatalogPageSize')}</Label>
              <Input
                type="number"
                min={5}
                max={50}
                value={values['catalog.page_size'] ?? '20'}
                onChange={(e) => setValues((v) => ({ ...v, 'catalog.page_size': e.target.value }))}
              />
            </div>
            <div>
              <Label>{t('admin.settingBookingWindow')}</Label>
              <Input
                type="number"
                min={1}
                max={365}
                value={values['booking.window_days'] ?? '30'}
                onChange={(e) => setValues((v) => ({ ...v, 'booking.window_days': e.target.value }))}
              />
            </div>
            <div>
              <Label>{t('admin.settingImageMaxMb')}</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={values['uploads.image_max_mb'] ?? '5'}
                onChange={(e) => setValues((v) => ({ ...v, 'uploads.image_max_mb': e.target.value }))}
              />
            </div>
            <div>
              <Label>{t('admin.settingDocMaxMb')}</Label>
              <Input
                type="number"
                min={1}
                max={25}
                value={values['uploads.document_max_mb'] ?? '20'}
                onChange={(e) => setValues((v) => ({ ...v, 'uploads.document_max_mb': e.target.value }))}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4">
            <span className="text-sm font-medium text-slate-900">{t('admin.settingReviewAutoPublish')}</span>
            <Switch
              checked={values['review.auto_publish'] === 'true'}
              onCheckedChange={(checked) =>
                setValues((v) => ({ ...v, 'review.auto_publish': String(checked) }))
              }
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <span className="text-sm font-medium text-slate-900">{t('admin.settingMaintenanceEnabled')}</span>
            <Switch
              checked={values['maintenance.enabled'] === 'true'}
              onCheckedChange={(checked) =>
                setValues((v) => ({ ...v, 'maintenance.enabled': String(checked) }))
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>{t('admin.settingMaintenanceRu')}</Label>
              <Input
                value={values['maintenance.message_ru'] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, 'maintenance.message_ru': e.target.value }))}
              />
            </div>
            <div>
              <Label>{t('admin.settingMaintenanceEn')}</Label>
              <Input
                value={values['maintenance.message_en'] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, 'maintenance.message_en': e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={save.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
