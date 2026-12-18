import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useDropzone } from 'react-dropzone';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Archive,
  Building2,
  Calendar,
  Check,
  ClipboardList,
  FileText,
  Image as ImageIcon,
  Pencil,
  Plus,
  Send,
  Trash2,
  Upload,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatBytes, formatDateTime, formatPrice, fromMinskInputValue, toMinskInputValue } from '@/lib/format';
import { applySkillLevelChoice, SKILL_LEVEL_PRESETS } from '@/lib/skillLevel';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import type {
  BookingResponse,
  DictionaryItemResponse,
  EventType,
  Language,
  LocalityResponse,
  PageResponse,
  ProviderEventResponse,
  ProviderEventSummaryResponse,
  ProviderProfileResponse,
  ProviderType,
} from '@/types/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, statusBadgeVariant } from '@/components/ui/badge';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Input, Label, Textarea } from '@/components/ui/input';
import { OptionalEnSection } from '@/components/ui/optional-en-section';
import { Switch } from '@/components/ui/switch';
import { SportMultiSelect } from '@/components/ui/sport-multi-select';
import { WorkingHoursEditor } from '@/components/ui/working-hours-editor';
import { ConfirmDialog, Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { LocationPickerMap } from '@/components/map/LocationPickerMap';

type Section = 'profiles' | 'events' | 'bookings';
const VALID_SECTIONS: Section[] = ['profiles', 'events', 'bookings'];
const EVENT_TYPES: EventType[] = ['COMPETITION', 'TRAINING', 'MASTER_CLASS', 'RACE', 'TOURNAMENT', 'CAMP', 'OTHER'];

function formatProviderError(err: unknown, fallback: string): string {
  if (!(err instanceof ApiError)) return fallback;
  if (err.problem.errors && err.problem.errors.length > 0) {
    return err.problem.errors.map((e) => `${e.field}: ${e.message}`).join(' · ');
  }
  return err.message;
}

export function ProviderPage() {
  const { section } = useParams<{ section?: string }>();
  const activeSection: Section = VALID_SECTIONS.includes(section as Section) ? (section as Section) : 'profiles';
  const { t } = useTranslation();
  const { user, isLoading: authLoading, lang } = useAuth();

  const allowed = !!(user && (user.role === 'PROVIDER' || user.role === 'MODERATOR' || user.role === 'ADMIN'));

  const { data: profiles = [] } = useQuery<ProviderProfileResponse[]>({
    queryKey: ['provider', 'profiles', lang],
    queryFn: () => api.get<ProviderProfileResponse[]>('/api/v1/provider/profiles'),
    enabled: allowed,
  });

  const { data: eventsMeta } = useQuery<PageResponse<ProviderEventSummaryResponse>>({
    queryKey: ['provider', 'events', 0, lang],
    queryFn: () => api.get<PageResponse<ProviderEventSummaryResponse>>('/api/v1/provider/events?page=0&size=12'),
    enabled: allowed,
  });

  if (!authLoading && !user) {
    return <Navigate to={`/login?redirect=/provider/${activeSection}`} replace />;
  }

  const tabs: Array<{ id: Section; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'profiles', label: t('provider.tabProfiles'), icon: Building2 },
    { id: 'events', label: t('provider.tabEvents'), icon: Calendar },
    { id: 'bookings', label: t('provider.tabBookings'), icon: ClipboardList },
  ];

  const activeProfilesCount = profiles.filter((p) => p.status !== 'ARCHIVED').length;
  const totalEventsCount = eventsMeta?.totalElements ?? 0;
  const showOnboarding = allowed && (activeProfilesCount === 0 || totalEventsCount === 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">{t('provider.title')}</h1>
        {user && (
          <p className="mt-1 text-sm text-slate-500">
            {user.displayName || user.email} · {t(`roles.${user.role}`)}
          </p>
        )}
      </div>

      {authLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !allowed ? (
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-sm text-slate-600">{t('provider.accessDenied')}</p>
            <Button variant="outline" asChild>
              <Link to="/catalog">{t('nav.catalog')}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <nav aria-label={t('provider.title')} className="lg:col-span-3 flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeSection === tab.id;
              return (
                <Link
                  key={tab.id}
                  to={`/provider/${tab.id}`}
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
            {showOnboarding && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Link
                  to="/provider/profiles?create=1"
                  className={cn(
                    'flex items-start gap-3 rounded-2xl border p-4 transition-colors',
                    activeProfilesCount > 0
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : 'border-emerald-400 bg-white shadow-xs hover:border-emerald-500',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                      activeProfilesCount > 0 ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-800',
                    )}
                  >
                    {activeProfilesCount > 0 ? <Check className="h-4 w-4" /> : '1'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">{t('provider.step1Title')}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{t('provider.step1Desc')}</p>
                  </div>
                </Link>

                <Link
                  to={activeProfilesCount > 0 ? '/provider/events?create=1' : '/provider/events'}
                  className={cn(
                    'flex items-start gap-3 rounded-2xl border p-4 transition-colors',
                    totalEventsCount > 0
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : activeProfilesCount > 0
                        ? 'border-emerald-400 bg-white shadow-xs hover:border-emerald-500'
                        : 'border-slate-200 bg-slate-50/60 text-slate-400',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                      totalEventsCount > 0
                        ? 'bg-emerald-600 text-white'
                        : activeProfilesCount > 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-500',
                    )}
                  >
                    {totalEventsCount > 0 ? <Check className="h-4 w-4" /> : '2'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">{t('provider.step2Title')}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{t('provider.step2Desc')}</p>
                  </div>
                </Link>

                <Link
                  to="/provider/bookings"
                  className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                    3
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">{t('provider.step3Title')}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{t('provider.step3Desc')}</p>
                  </div>
                </Link>
              </div>
            )}

            {activeSection === 'profiles' && <ProviderProfilesSection lang={lang} />}
            {activeSection === 'events' && <ProviderEventsSection lang={lang} />}
            {activeSection === 'bookings' && <ProviderBookingsSection lang={lang} />}
          </div>
        </div>
      )}
    </div>
  );
}

interface ProfileFormState {
  type: ProviderType;
  nameRu: string;
  nameEn: string;
  descRu: string;
  descEn: string;
  sportIds: number[];
  regionId: string;
  district: string;
  locality: string;
  street: string;
  building: string;
  latitude: number | null;
  longitude: number | null;
  serviceAreaRu: string;
  serviceAreaEn: string;
  workingHoursRu: string;
  workingHoursEn: string;
  contactPhone: string;
  contactEmail: string;
  phonePublic: boolean;
  emailPublic: boolean;
}

const emptyProfileForm = (): ProfileFormState => ({
  type: 'ORGANIZATION',
  nameRu: '',
  nameEn: '',
  descRu: '',
  descEn: '',
  sportIds: [],
  regionId: '',
  district: '',
  locality: '',
  street: '',
  building: '',
  latitude: null,
  longitude: null,
  serviceAreaRu: '',
  serviceAreaEn: '',
  workingHoursRu: 'Пн–Пт 09:00–21:00',
  workingHoursEn: 'Mon–Fri 09:00–21:00',
  contactPhone: '',
  contactEmail: '',
  phonePublic: true,
  emailPublic: true,
});

function ProviderProfilesSection({ lang }: { lang: Language }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [editingId, setEditingId] = useState<number | 'new' | null>(null);
  const [editingStatus, setEditingStatus] = useState<string>('DRAFT');
  const [form, setForm] = useState<ProfileFormState>(emptyProfileForm());
  const [submitIntent, setSubmitIntent] = useState<'save' | 'submit'>('save');
  const [archiveId, setArchiveId] = useState<number | null>(null);

  const { data: profiles = [], isLoading } = useQuery<ProviderProfileResponse[]>({
    queryKey: ['provider', 'profiles', lang],
    queryFn: () => api.get<ProviderProfileResponse[]>('/api/v1/provider/profiles'),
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

  const { data: localities = [] } = useQuery<LocalityResponse[]>({
    queryKey: ['dict', 'localities', lang],
    queryFn: () => api.get<LocalityResponse[]>('/api/v1/localities'),
    staleTime: 300_000,
  });

  const startCreate = useCallback(() => {
    setEditingStatus('DRAFT');
    setForm({
      ...emptyProfileForm(),
      regionId: '',
      contactEmail: user?.email || '',
    });
    setEditingId('new');
  }, [user?.email]);

  useEffect(() => {
    if (searchParams.get('create') === '1' && regions.length > 0 && editingId === null) {
      startCreate();
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, regions.length, editingId, startCreate]);

  const startEdit = (p: ProviderProfileResponse) => {
    setEditingStatus(p.status);
    setForm({
      type: p.type,
      nameRu: p.name.ru,
      nameEn: p.name.en || '',
      descRu: p.description.ru,
      descEn: p.description.en || '',
      sportIds: p.sportIds,
      regionId: String(p.regionId),
      district: p.address?.district || '',
      locality: p.address?.locality || '',
      street: p.address?.street || '',
      building: p.address?.building || '',
      latitude: p.latitude,
      longitude: p.longitude,
      serviceAreaRu: p.serviceArea?.ru || '',
      serviceAreaEn: p.serviceArea?.en || '',
      workingHoursRu: p.workingHours.ru,
      workingHoursEn: p.workingHours.en || '',
      contactPhone: p.contactPhone || '',
      contactEmail: p.contactEmail || '',
      phonePublic: p.phonePublic,
      emailPublic: p.emailPublic,
    });
    setEditingId(p.id);
  };

  const regionByCode = useMemo(() => new Map(regions.map((r) => [r.code, r])), [regions]);
  const selectedRegionCode = useMemo(
    () => regions.find((r) => String(r.id) === form.regionId)?.code ?? '',
    [regions, form.regionId],
  );

  const regionOptions: ComboboxOption[] = useMemo(
    () => regions.map((r) => ({ value: String(r.id), label: r.name })),
    [regions],
  );

  const localityOptions: ComboboxOption[] = useMemo(() => {
    const ordered = selectedRegionCode
      ? [...localities].sort((a, b) => Number(b.regionCode === selectedRegionCode) - Number(a.regionCode === selectedRegionCode))
      : localities;
    return ordered.map((l) => ({
      value: l.nameRu,
      label: lang === 'EN' ? l.name : l.nameRu,
      description: regionByCode.get(l.regionCode)?.name || l.regionCode,
      keywords: `${l.nameRu} ${l.nameEn || ''}`,
    }));
  }, [localities, selectedRegionCode, regionByCode, lang]);

  const handleLocalitySelect = (localityValue: string) => {
    const match = localities.find(
      (l) =>
        l.nameRu.toLowerCase() === localityValue.toLowerCase() ||
        l.name.toLowerCase() === localityValue.toLowerCase(),
    );
    setForm((f) => {
      const matchedRegionId = match ? String(regionByCode.get(match.regionCode)?.id || '') : '';
      return {
        ...f,
        locality: match ? match.nameRu : localityValue,
        regionId: matchedRegionId || f.regionId,
        latitude: match ? match.latitude : f.latitude,
        longitude: match ? match.longitude : f.longitude,
      };
    });
  };

  const saveProfile = useMutation({
    mutationFn: async (mode: 'save' | 'submit') => {
      const payload = {
        type: form.type,
        name: { ru: form.nameRu.trim(), en: form.nameEn.trim() || null },
        description: { ru: form.descRu.trim(), en: form.descEn.trim() || null },
        sportIds: form.sportIds,
        regionId: Number(form.regionId),
        address:
          form.type === 'ORGANIZATION' && form.locality.trim()
            ? {
                district: form.district.trim() || null,
                locality: form.locality.trim(),
                street: form.street.trim(),
                building: form.building.trim(),
              }
            : null,
        latitude: form.latitude,
        longitude: form.longitude,
        serviceArea: form.serviceAreaRu.trim()
          ? { ru: form.serviceAreaRu.trim(), en: form.serviceAreaEn.trim() || null }
          : null,
        workingHours: { ru: form.workingHoursRu.trim(), en: form.workingHoursEn.trim() || null },
        contactPhone: form.contactPhone.trim() || null,
        contactEmail: form.contactEmail.trim() || null,
        phonePublic: form.phonePublic && form.contactPhone.trim() !== '',
        emailPublic: form.emailPublic && form.contactEmail.trim() !== '',
      };
      const saved =
        editingId === 'new'
          ? await api.post<ProviderProfileResponse>('/api/v1/provider/profiles', payload)
          : await api.put<ProviderProfileResponse>(`/api/v1/provider/profiles/${editingId}`, payload);

      if (mode === 'submit' && (saved.status === 'DRAFT' || saved.status === 'REJECTED')) {
        await api.post(`/api/v1/provider/profiles/${saved.id}/submit`);
      }
      return { saved, submitted: mode === 'submit' };
    },
    onSuccess: ({ submitted }) => {
      toast.success(submitted ? t('provider.profileSubmitted') : t('provider.profileSaved'));
      setEditingId(null);
      void queryClient.invalidateQueries({ queryKey: ['provider', 'profiles'] });
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'badge'] });
    },
    onError: (err) => toast.error(formatProviderError(err, t('common.errorGeneric'))),
  });

  const submitMod = useMutation({
    mutationFn: (id: number) => api.post(`/api/v1/provider/profiles/${id}/submit`),
    onSuccess: () => {
      toast.success(t('provider.profileSubmitted'));
      void queryClient.invalidateQueries({ queryKey: ['provider', 'profiles'] });
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'badge'] });
    },
    onError: (err) => toast.error(formatProviderError(err, t('common.errorGeneric'))),
  });

  const archiveProf = useMutation({
    mutationFn: (id: number) => api.post(`/api/v1/provider/profiles/${id}/archive`),
    onSuccess: () => {
      setArchiveId(null);
      toast.success(t('provider.profileArchived'));
      void queryClient.invalidateQueries({ queryKey: ['provider', 'profiles'] });
    },
    onError: (err) => toast.error(formatProviderError(err, t('common.errorGeneric'))),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const canSaveAndSubmit = editingId === 'new' || editingStatus === 'DRAFT' || editingStatus === 'REJECTED';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-900">{t('provider.tabProfiles')}</h2>
        <Button onClick={startCreate}>
          <Plus className="h-4 w-4" />
          {t('provider.newProfile')}
        </Button>
      </div>

      {profiles.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-sm text-slate-500 max-w-md mx-auto">{t('provider.profilesEmpty')}</p>
            <Button onClick={startCreate}>
              <Plus className="h-4 w-4" />
              {t('provider.newProfile')}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profiles.map((p) => (
            <Card key={p.id}>
              <CardContent className="pt-6 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="sky">{t(`objectTypes.${p.type}`)}</Badge>
                    <h3 className="mt-1.5 text-lg font-bold text-slate-900">{p.name.ru}</h3>
                    {p.name.en && <p className="text-xs text-slate-400">{p.name.en}</p>}
                  </div>
                  <Badge variant={statusBadgeVariant(p.status)}>{p.statusLabel}</Badge>
                </div>

                {p.revision?.status === 'ON_MODERATION' && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                    {t('provider.pendingRevisionBanner')}
                  </div>
                )}

                {(p.rejectionReason || p.revision?.rejectionReason) && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800 flex items-start gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{t('provider.rejectedBanner', { reason: p.rejectionReason || p.revision?.rejectionReason })}</span>
                  </div>
                )}

                <p className="text-sm text-slate-600 line-clamp-2">{p.description.ru}</p>
                <p className="text-xs text-slate-400">{lang === 'EN' ? p.workingHours.en || p.workingHours.ru : p.workingHours.ru}</p>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {p.status !== 'ARCHIVED' && (
                    <Button variant="outline" size="sm" onClick={() => startEdit(p)}>
                      <Pencil className="h-3.5 w-3.5" />
                      {t('common.edit')}
                    </Button>
                  )}
                  {(p.status === 'DRAFT' || p.status === 'REJECTED') && (
                    <Button size="sm" onClick={() => submitMod.mutate(p.id)} loading={submitMod.isPending}>
                      <Send className="h-3.5 w-3.5" />
                      {t('provider.submitModeration')}
                    </Button>
                  )}
                  {p.status === 'PUBLISHED' && (
                    <>
                      <Link to={`/providers/${p.id}`}>
                        <Button variant="ghost" size="sm">
                          {t('common.open')}
                        </Button>
                      </Link>
                      <Button variant="destructiveOutline" size="sm" onClick={() => setArchiveId(p.id)}>
                        <Archive className="h-3.5 w-3.5" />
                        {t('provider.archive')}
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={editingId !== null} onOpenChange={(open) => !open && setEditingId(null)}>
        <DialogContent className="max-w-3xl">
          <DialogTitle>
            {editingId === 'new' ? t('provider.newProfile') : t('provider.editProfile')}
          </DialogTitle>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveProfile.mutate(submitIntent);
            }}
            className="mt-4 space-y-4"
          >
            <div>
              <Label required>{t('provider.profileType')}</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['ORGANIZATION', 'TRAINER'] as ProviderType[]).map((ptype) => {
                  const Icon = ptype === 'ORGANIZATION' ? Building2 : UserCheck;
                  const active = form.type === ptype;
                  const locked = editingId !== 'new';
                  return (
                    <button
                      key={ptype}
                      type="button"
                      disabled={locked}
                      onClick={() => setForm((f) => ({ ...f, type: ptype }))}
                      className={cn(
                        'flex items-center gap-3 rounded-xl border p-3 text-left transition-colors',
                        active
                          ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                        locked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer',
                      )}
                    >
                      <Icon className={cn('h-5 w-5 shrink-0', active ? 'text-emerald-600' : 'text-slate-400')} />
                      <span className="text-sm font-semibold">{t(`objectTypes.${ptype}`)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label required>{t('provider.nameLabel')}</Label>
                <Input
                  required
                  value={form.nameRu}
                  onChange={(e) => setForm((f) => ({ ...f, nameRu: e.target.value }))}
                  placeholder={t('provider.namePlaceholder')}
                />
              </div>
              <div>
                <Label required>{t('catalog.region')}</Label>
                <Combobox
                  required
                  value={form.regionId}
                  onChange={(v) => setForm((f) => ({ ...f, regionId: v }))}
                  options={regionOptions}
                  placeholder={t('account.noRegion')}
                  searchable={false}
                  ariaLabel={t('catalog.region')}
                />
              </div>
            </div>

            <div>
              <Label required>{t('provider.descLabel')}</Label>
              <Textarea
                required
                value={form.descRu}
                onChange={(e) => setForm((f) => ({ ...f, descRu: e.target.value }))}
                placeholder={t('provider.descPlaceholder')}
              />
            </div>

            <div>
              <Label required>{t('catalog.sports')}</Label>
              <SportMultiSelect
                sports={sports}
                selected={form.sportIds}
                onChange={(sportIds) => setForm((f) => ({ ...f, sportIds }))}
                placeholder={t('catalog.sportSearch')}
              />
            </div>

            <WorkingHoursEditor
              ru={form.workingHoursRu}
              en={form.workingHoursEn}
              lang={lang}
              onChange={({ ru, en }) => setForm((f) => ({ ...f, workingHoursRu: ru, workingHoursEn: en }))}
            />

            {form.type === 'ORGANIZATION' ? (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <Label>{t('provider.district')}</Label>
                  <Input value={form.district} onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))} />
                </div>
                <div>
                  <Label required>{t('provider.locality')}</Label>
                  <Combobox
                    required
                    value={form.locality}
                    onChange={handleLocalitySelect}
                    options={localityOptions}
                    placeholder={t('catalog.cityPlaceholder')}
                    searchPlaceholder={t('catalog.citySearchPlaceholder')}
                    searchable
                    allowCustom={false}
                    ariaLabel={t('provider.locality')}
                  />
                </div>
                <div>
                  <Label required>{t('provider.street')}</Label>
                  <Input
                    required
                    value={form.street}
                    onChange={(e) => setForm((f) => ({ ...f, street: e.target.value }))}
                  />
                </div>
                <div>
                  <Label required>{t('provider.building')}</Label>
                  <Input
                    required
                    value={form.building}
                    onChange={(e) => setForm((f) => ({ ...f, building: e.target.value }))}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>{t('provider.locality')}</Label>
                  <Combobox
                    value={form.locality}
                    onChange={handleLocalitySelect}
                    options={localityOptions}
                    placeholder={t('catalog.cityPlaceholder')}
                    searchPlaceholder={t('catalog.citySearchPlaceholder')}
                    clearable
                    searchable
                    allowCustom={false}
                    ariaLabel={t('provider.locality')}
                  />
                </div>
                <div>
                  <Label required>{t('provider.serviceAreaLabel')}</Label>
                  <Input
                    required
                    value={form.serviceAreaRu}
                    onChange={(e) => setForm((f) => ({ ...f, serviceAreaRu: e.target.value }))}
                    placeholder={t('provider.serviceAreaPlaceholder')}
                  />
                </div>
              </div>
            )}

            <OptionalEnSection
              hasValue={Boolean(form.nameEn.trim() || form.descEn.trim() || form.serviceAreaEn.trim())}
            >
              <div>
                <Label className="text-xs">{t('provider.nameEn')}</Label>
                <Input value={form.nameEn} onChange={(e) => setForm((f) => ({ ...f, nameEn: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs">{t('provider.descEn')}</Label>
                <Textarea value={form.descEn} onChange={(e) => setForm((f) => ({ ...f, descEn: e.target.value }))} />
              </div>
              {form.type === 'TRAINER' && (
                <div>
                  <Label className="text-xs">{t('provider.serviceAreaEn')}</Label>
                  <Input
                    value={form.serviceAreaEn}
                    onChange={(e) => setForm((f) => ({ ...f, serviceAreaEn: e.target.value }))}
                  />
                </div>
              )}
            </OptionalEnSection>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label className="mb-0">{t('provider.pickLocation')}</Label>
                {form.latitude != null && (
                  <button
                    type="button"
                    className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                    onClick={() => setForm((f) => ({ ...f, latitude: null, longitude: null }))}
                  >
                    {t('provider.clearLocation')} ({form.latitude.toFixed(4)}, {form.longitude?.toFixed(4)})
                  </button>
                )}
              </div>
              <LocationPickerMap
                latitude={form.latitude}
                longitude={form.longitude}
                onChange={(lat, lon) => setForm((f) => ({ ...f, latitude: lat, longitude: lon }))}
                heightClass="h-52"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{t('event.contactPhone')}</Label>
                <Input
                  value={form.contactPhone}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      contactPhone: e.target.value,
                      phonePublic: e.target.value.trim() ? f.phonePublic : false,
                    }))
                  }
                  placeholder="+375291234567"
                />
                <div
                  className="mt-2 flex items-center gap-2"
                  title={!form.contactPhone.trim() ? t('provider.publicRequiresContact') : undefined}
                >
                  <Switch
                    checked={form.phonePublic && form.contactPhone.trim() !== ''}
                    disabled={form.contactPhone.trim() === ''}
                    onCheckedChange={(v) => setForm((f) => ({ ...f, phonePublic: v }))}
                    aria-label={t('provider.phonePublic')}
                  />
                  <span className="text-xs text-slate-600">{t('provider.phonePublic')}</span>
                </div>
              </div>
              <div>
                <Label>{t('event.contactEmail')}</Label>
                <Input
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      contactEmail: e.target.value,
                      emailPublic: e.target.value.trim() ? f.emailPublic : false,
                    }))
                  }
                />
                <div
                  className="mt-2 flex items-center gap-2"
                  title={!form.contactEmail.trim() ? t('provider.publicRequiresContact') : undefined}
                >
                  <Switch
                    checked={form.emailPublic && form.contactEmail.trim() !== ''}
                    disabled={form.contactEmail.trim() === ''}
                    onCheckedChange={(v) => setForm((f) => ({ ...f, emailPublic: v }))}
                    aria-label={t('provider.emailPublic')}
                  />
                  <span className="text-xs text-slate-600">{t('provider.emailPublic')}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => setEditingId(null)}>
                {t('common.cancel')}
              </Button>
              {canSaveAndSubmit ? (
                <>
                  <Button
                    type="submit"
                    variant="outline"
                    loading={saveProfile.isPending && submitIntent === 'save'}
                    disabled={form.sportIds.length === 0 || saveProfile.isPending}
                    onClick={() => setSubmitIntent('save')}
                  >
                    {t('provider.saveDraft')}
                  </Button>
                  <Button
                    type="submit"
                    loading={saveProfile.isPending && submitIntent === 'submit'}
                    disabled={form.sportIds.length === 0 || saveProfile.isPending}
                    onClick={() => setSubmitIntent('submit')}
                  >
                    <Send className="h-4 w-4" />
                    {t('provider.saveAndSubmit')}
                  </Button>
                </>
              ) : (
                <Button
                  type="submit"
                  loading={saveProfile.isPending}
                  disabled={form.sportIds.length === 0}
                  onClick={() => setSubmitIntent('save')}
                >
                  {t('common.save')}
                </Button>
              )}
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && setArchiveId(null)}
        title={t('provider.archiveConfirmTitle')}
        description={t('provider.archiveConfirmDesc')}
        confirmLabel={t('provider.archive')}
        cancelLabel={t('common.cancel')}
        loading={archiveProf.isPending}
        onConfirm={() => archiveId !== null && archiveProf.mutate(archiveId)}
      />
    </div>
  );
}

interface OfferDraft {
  key: string;
  id: number | null;
  titleRu: string;
  titleEn: string;
  price: string;
}

interface EventFormState {
  providerId: string;
  type: EventType;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
  condRu: string;
  condEn: string;
  progRu: string;
  progEn: string;
  skillRu: string;
  skillEn: string;
  sportIds: number[];
  startsAt: string;
  endsAt: string;
  regionId: string;
  district: string;
  locality: string;
  street: string;
  building: string;
  latitude: number | null;
  longitude: number | null;
  ageMin: string;
  ageMax: string;
  participantLimit: string;
  registrationDeadline: string;
  contactPhone: string;
  contactEmail: string;
  offers: OfferDraft[];
}

const makeOffer = (): OfferDraft => ({
  key: `${Date.now()}-${Math.random()}`,
  id: null,
  titleRu: '',
  titleEn: '',
  price: '0',
});

const emptyEventForm = (providerId: string, regionId: string, contactEmail = ''): EventFormState => ({
  providerId,
  type: 'COMPETITION',
  titleRu: '',
  titleEn: '',
  descRu: '',
  descEn: '',
  condRu: '',
  condEn: '',
  progRu: '',
  progEn: '',
  skillRu: '',
  skillEn: '',
  sportIds: [],
  startsAt: '',
  endsAt: '',
  regionId,
  district: '',
  locality: '',
  street: '',
  building: '',
  latitude: null,
  longitude: null,
  ageMin: '',
  ageMax: '',
  participantLimit: '',
  registrationDeadline: '',
  contactPhone: '',
  contactEmail,
  offers: [makeOffer()],
});

function ProviderEventsSection({ lang }: { lang: Language }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(0);
  const [editingId, setEditingId] = useState<number | 'new' | null>(null);
  const [editingDetail, setEditingDetail] = useState<ProviderEventResponse | null>(null);
  const [form, setForm] = useState<EventFormState | null>(null);
  const [submitIntent, setSubmitIntent] = useState<'save' | 'submit'>('save');
  const [videoUrl, setVideoUrl] = useState('');
  const [pendingImages, setPendingImages] = useState<File[]>([]);
  const [pendingDocs, setPendingDocs] = useState<File[]>([]);
  const [pendingVideos, setPendingVideos] = useState<string[]>([]);
  const [archiveId, setArchiveId] = useState<number | null>(null);

  const { data: profiles = [] } = useQuery<ProviderProfileResponse[]>({
    queryKey: ['provider', 'profiles', lang],
    queryFn: () => api.get<ProviderProfileResponse[]>('/api/v1/provider/profiles'),
  });

  const { data: eventsPage, isLoading } = useQuery<PageResponse<ProviderEventSummaryResponse>>({
    queryKey: ['provider', 'events', page, lang],
    queryFn: () => api.get<PageResponse<ProviderEventSummaryResponse>>(`/api/v1/provider/events?page=${page}&size=12`),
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

  const { data: localities = [] } = useQuery<LocalityResponse[]>({
    queryKey: ['dict', 'localities', lang],
    queryFn: () => api.get<LocalityResponse[]>('/api/v1/localities'),
    staleTime: 300_000,
  });

  const activeProfiles = useMemo(() => profiles.filter((p) => p.status !== 'ARCHIVED'), [profiles]);

  const resetPendingMedia = () => {
    setPendingImages([]);
    setPendingDocs([]);
    setPendingVideos([]);
    setVideoUrl('');
  };

  const startCreate = useCallback(() => {
    if (activeProfiles.length === 0) {
      navigate('/provider/profiles?create=1');
      return;
    }
    const defaultProfile = activeProfiles[0];
    setEditingDetail(null);
    resetPendingMedia();
    setForm({
      ...emptyEventForm(
        String(defaultProfile.id),
        defaultProfile.regionId ? String(defaultProfile.regionId) : (regions[0] ? String(regions[0].id) : ''),
        defaultProfile.contactEmail || user?.email || '',
      ),
      locality: defaultProfile.address?.locality || '',
      district: defaultProfile.address?.district || '',
      street: defaultProfile.address?.street || '',
      building: defaultProfile.address?.building || '',
      latitude: defaultProfile.latitude,
      longitude: defaultProfile.longitude,
      contactPhone: defaultProfile.contactPhone || '',
    });
    setEditingId('new');
  }, [activeProfiles, regions, user?.email, navigate]);

  useEffect(() => {
    if (searchParams.get('create') === '1' && activeProfiles.length > 0 && editingId === null) {
      startCreate();
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, activeProfiles.length, editingId, startCreate]);

  const openEdit = async (id: number) => {
    try {
      const detail = await api.get<ProviderEventResponse>(`/api/v1/provider/events/${id}`);
      setEditingDetail(detail);
      resetPendingMedia();
      setForm({
        providerId: String(detail.providerId),
        type: detail.type,
        titleRu: detail.title.ru,
        titleEn: detail.title.en || '',
        descRu: detail.description.ru,
        descEn: detail.description.en || '',
        condRu: detail.conditions.ru,
        condEn: detail.conditions.en || '',
        progRu: detail.program?.ru || '',
        progEn: detail.program?.en || '',
        skillRu: detail.skillLevel?.ru || '',
        skillEn: detail.skillLevel?.en || '',
        sportIds: detail.sportIds,
        startsAt: toMinskInputValue(detail.startsAt),
        endsAt: toMinskInputValue(detail.endsAt),
        regionId: String(detail.regionId),
        district: detail.address.district || '',
        locality: detail.address.locality,
        street: detail.address.street || '',
        building: detail.address.building || '',
        latitude: detail.latitude,
        longitude: detail.longitude,
        ageMin: detail.ageMin != null ? String(detail.ageMin) : '',
        ageMax: detail.ageMax != null ? String(detail.ageMax) : '',
        participantLimit: detail.participantLimit != null ? String(detail.participantLimit) : '',
        registrationDeadline: toMinskInputValue(detail.registrationDeadline),
        contactPhone: detail.contactPhone || '',
        contactEmail: detail.contactEmail || '',
        offers:
          detail.offers.length > 0
            ? detail.offers.map((o) => ({
                key: String(o.id),
                id: o.id,
                titleRu: o.title.ru,
                titleEn: o.title.en || '',
                price: String(o.price),
              }))
            : [makeOffer()],
      });
      setEditingId(id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric'));
    }
  };

  const refreshEditingDetail = async (id: number) => {
    const detail = await api.get<ProviderEventResponse>(`/api/v1/provider/events/${id}`);
    setEditingDetail(detail);
  };

  const regionByCode = useMemo(() => new Map(regions.map((r) => [r.code, r])), [regions]);
  const selectedRegionCode = useMemo(
    () => regions.find((r) => String(r.id) === form?.regionId)?.code ?? '',
    [regions, form?.regionId],
  );

  const providerOptions: ComboboxOption[] = useMemo(
    () => activeProfiles.map((p) => ({ value: String(p.id), label: lang === 'EN' ? p.name.en || p.name.ru : p.name.ru })),
    [activeProfiles, lang],
  );

  const formatOptions: ComboboxOption[] = useMemo(
    () => EVENT_TYPES.map((et) => ({ value: et, label: t(`eventTypes.${et}`) })),
    [t],
  );

  const regionOptions: ComboboxOption[] = useMemo(
    () => regions.map((r) => ({ value: String(r.id), label: r.name })),
    [regions],
  );

  const localityOptions: ComboboxOption[] = useMemo(() => {
    const ordered = selectedRegionCode
      ? [...localities].sort((a, b) => Number(b.regionCode === selectedRegionCode) - Number(a.regionCode === selectedRegionCode))
      : localities;
    return ordered.map((l) => ({
      value: l.nameRu,
      label: lang === 'EN' ? l.name : l.nameRu,
      description: regionByCode.get(l.regionCode)?.name || l.regionCode,
      keywords: `${l.nameRu} ${l.nameEn || ''}`,
    }));
  }, [localities, selectedRegionCode, regionByCode, lang]);

  const skillOptions: ComboboxOption[] = useMemo(
    () =>
      SKILL_LEVEL_PRESETS.map((p) => ({
        value: p.ru,
        label: lang === 'EN' ? p.en : p.ru,
        keywords: `${p.ru} ${p.en}`,
      })),
    [lang],
  );

  const handleLocalitySelect = (localityValue: string) => {
    const match = localities.find(
      (l) =>
        l.nameRu.toLowerCase() === localityValue.toLowerCase() ||
        l.name.toLowerCase() === localityValue.toLowerCase(),
    );
    setForm((f) => {
      if (!f) return f;
      const matchedRegionId = match ? String(regionByCode.get(match.regionCode)?.id || '') : '';
      return {
        ...f,
        locality: match ? match.nameRu : localityValue,
        regionId: matchedRegionId || f.regionId,
        latitude: match ? match.latitude : f.latitude,
        longitude: match ? match.longitude : f.longitude,
      };
    });
  };

  const handleSkillChange = (val: string) => {
    const { ru, en } = applySkillLevelChoice(val);
    setForm((f) => (f ? { ...f, skillRu: ru, skillEn: en || (ru === f.skillRu ? f.skillEn : '') } : f));
  };

  const saveEvent = useMutation({
    mutationFn: async (mode: 'save' | 'submit') => {
      if (!form) throw new Error('No form');
      const payload = {
        providerId: Number(form.providerId),
        type: form.type,
        title: { ru: form.titleRu.trim(), en: form.titleEn.trim() || null },
        description: { ru: form.descRu.trim(), en: form.descEn.trim() || null },
        conditions: { ru: form.condRu.trim(), en: form.condEn.trim() || null },
        program: form.progRu.trim() ? { ru: form.progRu.trim(), en: form.progEn.trim() || null } : null,
        skillLevel: form.skillRu.trim() ? { ru: form.skillRu.trim(), en: form.skillEn.trim() || null } : null,
        sportIds: form.sportIds,
        startsAt: fromMinskInputValue(form.startsAt),
        endsAt: fromMinskInputValue(form.endsAt),
        regionId: Number(form.regionId),
        address: {
          district: form.district.trim() || null,
          locality: form.locality.trim(),
          street: form.street.trim() || null,
          building: form.building.trim() || null,
        },
        latitude: form.latitude,
        longitude: form.longitude,
        ageMin: form.ageMin ? Number(form.ageMin) : null,
        ageMax: form.ageMax ? Number(form.ageMax) : null,
        participantLimit: form.participantLimit ? Number(form.participantLimit) : null,
        registrationDeadline: fromMinskInputValue(form.registrationDeadline),
        contactPhone: form.contactPhone.trim() || null,
        contactEmail: form.contactEmail.trim() || null,
        offers: form.offers.map((o) => ({
          id: o.id,
          title: { ru: o.titleRu.trim(), en: o.titleEn.trim() || null },
          price: Number(o.price || 0),
        })),
      };

      let saved =
        editingId === 'new'
          ? await api.post<ProviderEventResponse>('/api/v1/provider/events', payload)
          : await api.put<ProviderEventResponse>(`/api/v1/provider/events/${editingId}`, payload);

      if (editingId === 'new') {
        for (const img of pendingImages) {
          const fd = new FormData();
          fd.append('file', img);
          await api.post(`/api/v1/provider/events/${saved.id}/images`, fd);
        }
        for (const doc of pendingDocs) {
          const fd = new FormData();
          fd.append('file', doc);
          await api.post(`/api/v1/provider/events/${saved.id}/documents`, fd);
        }
        for (const vUrl of pendingVideos) {
          await api.post(`/api/v1/provider/events/${saved.id}/videos`, { url: vUrl });
        }
      }

      let submitted = false;
      if (mode === 'submit' && (saved.status === 'DRAFT' || saved.status === 'REJECTED')) {
        saved = await api.post<ProviderEventResponse>(`/api/v1/provider/events/${saved.id}/submit`);
        submitted = true;
      }

      return { saved, submitted };
    },
    onSuccess: ({ saved, submitted }) => {
      toast.success(submitted ? t('provider.eventSubmitted') : t('provider.eventSaved'));
      resetPendingMedia();
      setEditingDetail(saved);
      if (submitted) {
        setEditingId(null);
      } else {
        setEditingId(saved.id);
      }
      void queryClient.invalidateQueries({ queryKey: ['provider', 'events'] });
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'badge'] });
    },
    onError: (err) => toast.error(formatProviderError(err, t('common.errorGeneric'))),
  });

  const submitMod = useMutation({
    mutationFn: (id: number) => api.post(`/api/v1/provider/events/${id}/submit`),
    onSuccess: async (_, id) => {
      toast.success(t('provider.eventSubmitted'));
      void queryClient.invalidateQueries({ queryKey: ['provider', 'events'] });
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'badge'] });
      if (editingDetail?.id === id) {
        await refreshEditingDetail(id);
      }
    },
    onError: (err) => toast.error(formatProviderError(err, t('common.errorGeneric'))),
  });

  const archiveEv = useMutation({
    mutationFn: (id: number) => api.post(`/api/v1/provider/events/${id}/archive`),
    onSuccess: () => {
      setArchiveId(null);
      toast.success(t('provider.eventArchived'));
      void queryClient.invalidateQueries({ queryKey: ['provider', 'events'] });
    },
    onError: (err) => toast.error(formatProviderError(err, t('common.errorGeneric'))),
  });

  const uploadFile = useCallback(
    async (kind: 'images' | 'documents', files: File[]) => {
      if (files.length === 0) return;
      if (!editingDetail) {
        if (kind === 'images') setPendingImages((prev) => [...prev, ...files]);
        else setPendingDocs((prev) => [...prev, ...files]);
        return;
      }
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        try {
          await api.post(`/api/v1/provider/events/${editingDetail.id}/${kind}`, fd);
          toast.success(t('provider.mediaUploaded'));
        } catch (err) {
          toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric'));
        }
      }
      await refreshEditingDetail(editingDetail.id);
    },
    [editingDetail, t],
  );

  const imageDropzone = useDropzone({
    accept: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] },
    onDrop: (files) => void uploadFile('images', files),
  });

  const docDropzone = useDropzone({
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    },
    onDrop: (files) => void uploadFile('documents', files),
  });

  const addVideo = async () => {
    const trimmed = videoUrl.trim();
    if (!trimmed) return;
    if (!editingDetail) {
      setPendingVideos((prev) => [...prev, trimmed]);
      setVideoUrl('');
      return;
    }
    try {
      await api.post(`/api/v1/provider/events/${editingDetail.id}/videos`, { url: trimmed });
      setVideoUrl('');
      toast.success(t('provider.mediaUploaded'));
      await refreshEditingDetail(editingDetail.id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric'));
    }
  };

  const deleteMedia = async (mediaId: number) => {
    if (!editingDetail) return;
    try {
      await api.del(`/api/v1/provider/events/${editingDetail.id}/media/${mediaId}`);
      toast.success(t('provider.mediaDeleted'));
      await refreshEditingDetail(editingDetail.id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric'));
    }
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const items = eventsPage?.content ?? [];
  const hasEnEventFields = Boolean(
    form &&
      (form.titleEn.trim() ||
        form.descEn.trim() ||
        form.condEn.trim() ||
        form.progEn.trim() ||
        form.offers.some((o) => o.titleEn.trim())),
  );
  const canSaveAndSubmit =
    editingId === 'new' || editingDetail?.status === 'DRAFT' || editingDetail?.status === 'REJECTED';
  const hasPendingMediaChanges = Boolean(
    editingDetail &&
      editingDetail.status === 'PUBLISHED' &&
      editingDetail.media.some((m) => m.change && m.change !== 'UNCHANGED') &&
      editingDetail.revision?.status !== 'ON_MODERATION',
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-900">{t('provider.tabEvents')}</h2>
        {activeProfiles.length > 0 && (
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" />
            {t('provider.newEvent')}
          </Button>
        )}
      </div>

      {activeProfiles.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-sm text-slate-500 max-w-md mx-auto">{t('provider.needProfileFirst')}</p>
            <Button asChild>
              <Link to="/provider/profiles?create=1">
                <Plus className="h-4 w-4" />
                {t('provider.newProfile')}
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-sm text-slate-500">{t('provider.eventsEmpty')}</p>
            <Button onClick={startCreate}>
              <Plus className="h-4 w-4" />
              {t('provider.newEvent')}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((ev) => (
            <Card key={ev.id}>
              <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900 truncate">{ev.title}</h3>
                    <Badge variant={statusBadgeVariant(ev.status)}>{ev.statusLabel}</Badge>
                    {ev.revision?.status === 'ON_MODERATION' && (
                      <Badge variant="amber">{ev.revision.statusLabel}</Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {ev.providerName} · {formatDateTime(ev.startsAt, lang)}
                  </p>
                  {(ev.rejectionReason || ev.revision?.rejectionReason) && (
                    <p className="text-xs text-rose-700">
                      {t('provider.rejectedBanner', { reason: ev.rejectionReason || ev.revision?.rejectionReason })}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {ev.status !== 'ARCHIVED' && (
                    <Button variant="outline" size="sm" onClick={() => void openEdit(ev.id)}>
                      <Pencil className="h-3.5 w-3.5" />
                      {t('common.edit')}
                    </Button>
                  )}
                  {(ev.status === 'DRAFT' || ev.status === 'REJECTED') && (
                    <Button size="sm" onClick={() => submitMod.mutate(ev.id)} loading={submitMod.isPending}>
                      <Send className="h-3.5 w-3.5" />
                      {t('provider.submitModeration')}
                    </Button>
                  )}
                  {ev.status === 'PUBLISHED' && (
                    <>
                      <Link to={`/events/${ev.id}`}>
                        <Button variant="ghost" size="sm">
                          {t('common.open')}
                        </Button>
                      </Link>
                      <Button variant="destructiveOutline" size="sm" onClick={() => setArchiveId(ev.id)}>
                        <Archive className="h-3.5 w-3.5" />
                        {t('provider.archive')}
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {eventsPage && eventsPage.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button variant="outline" size="sm" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
            {t('common.back')}
          </Button>
          <span className="text-xs text-slate-500">
            {t('common.pageOf', { page: page + 1, total: eventsPage.totalPages })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= eventsPage.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            {t('common.next')}
          </Button>
        </div>
      )}

      <Dialog open={editingId !== null && form !== null} onOpenChange={(open) => !open && setEditingId(null)}>
        <DialogContent className="max-w-4xl">
          <DialogTitle>
            {editingId === 'new' ? t('provider.newEvent') : t('provider.editEvent')}
          </DialogTitle>
          {form && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveEvent.mutate(submitIntent);
              }}
              className="mt-4 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <Label required>{t('provider.selectProvider')}</Label>
                  <Combobox
                    required
                    value={form.providerId}
                    onChange={(v) => setForm((f) => (f ? { ...f, providerId: v } : f))}
                    options={providerOptions}
                    disabled={editingId !== 'new'}
                    searchable={providerOptions.length > 6}
                    ariaLabel={t('provider.selectProvider')}
                  />
                </div>
                <div>
                  <Label required>{t('catalog.format')}</Label>
                  <Combobox
                    required
                    value={form.type}
                    onChange={(v) => setForm((f) => (f ? { ...f, type: v as EventType } : f))}
                    options={formatOptions}
                    searchable={false}
                    ariaLabel={t('catalog.format')}
                  />
                </div>
                <div>
                  <Label required>{t('catalog.region')}</Label>
                  <Combobox
                    required
                    value={form.regionId}
                    onChange={(v) => setForm((f) => (f ? { ...f, regionId: v } : f))}
                    options={regionOptions}
                    placeholder={t('account.noRegion')}
                    searchable={false}
                    ariaLabel={t('catalog.region')}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <Label required>{t('provider.titleLabel')}</Label>
                  <Input
                    required
                    value={form.titleRu}
                    onChange={(e) => setForm((f) => (f ? { ...f, titleRu: e.target.value } : f))}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label required>{t('provider.descLabel')}</Label>
                    <Textarea
                      required
                      value={form.descRu}
                      onChange={(e) => setForm((f) => (f ? { ...f, descRu: e.target.value } : f))}
                    />
                  </div>
                  <div>
                    <Label required>{t('provider.conditionsLabel')}</Label>
                    <Textarea
                      required
                      value={form.condRu}
                      onChange={(e) => setForm((f) => (f ? { ...f, condRu: e.target.value } : f))}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label>{t('provider.programLabel')}</Label>
                    <Textarea
                      value={form.progRu}
                      onChange={(e) => setForm((f) => (f ? { ...f, progRu: e.target.value } : f))}
                    />
                  </div>
                  <div>
                    <Label>{t('event.skillLevel')}</Label>
                    <Combobox
                      value={form.skillRu}
                      onChange={handleSkillChange}
                      options={skillOptions}
                      placeholder={t('provider.skillPlaceholder')}
                      clearable
                      searchable
                      allowCustom
                      ariaLabel={t('event.skillLevel')}
                    />
                  </div>
                </div>
              </div>

              <div>
                <Label required>{t('catalog.sports')}</Label>
                <SportMultiSelect
                  sports={sports}
                  selected={form.sportIds}
                  onChange={(sportIds) => setForm((f) => (f ? { ...f, sportIds } : f))}
                  placeholder={t('catalog.sportSearch')}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <Label required>{t('event.startsAt')} (UTC+3)</Label>
                  <Input
                    type="datetime-local"
                    required
                    value={form.startsAt}
                    onChange={(e) => setForm((f) => (f ? { ...f, startsAt: e.target.value } : f))}
                  />
                </div>
                <div>
                  <Label>{t('event.endsAt')} (UTC+3)</Label>
                  <Input
                    type="datetime-local"
                    min={form.startsAt || undefined}
                    value={form.endsAt}
                    onChange={(e) => setForm((f) => (f ? { ...f, endsAt: e.target.value } : f))}
                  />
                </div>
                <div>
                  <Label>{t('event.deadline')} (UTC+3)</Label>
                  <Input
                    type="datetime-local"
                    max={form.startsAt || undefined}
                    value={form.registrationDeadline}
                    onChange={(e) => setForm((f) => (f ? { ...f, registrationDeadline: e.target.value } : f))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <Label>{t('provider.district')}</Label>
                  <Input
                    value={form.district}
                    onChange={(e) => setForm((f) => (f ? { ...f, district: e.target.value } : f))}
                  />
                </div>
                <div>
                  <Label required>{t('provider.locality')}</Label>
                  <Combobox
                    required
                    value={form.locality}
                    onChange={handleLocalitySelect}
                    options={localityOptions}
                    placeholder={t('catalog.cityPlaceholder')}
                    searchPlaceholder={t('catalog.citySearchPlaceholder')}
                    searchable
                    allowCustom={false}
                    ariaLabel={t('provider.locality')}
                  />
                </div>
                <div>
                  <Label required>{t('provider.street')}</Label>
                  <Input
                    required
                    value={form.street}
                    onChange={(e) => setForm((f) => (f ? { ...f, street: e.target.value } : f))}
                  />
                </div>
                <div>
                  <Label required>{t('provider.building')}</Label>
                  <Input
                    required
                    value={form.building}
                    onChange={(e) => setForm((f) => (f ? { ...f, building: e.target.value } : f))}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label className="mb-0">{t('provider.pickLocation')}</Label>
                  {form.latitude != null && (
                    <button
                      type="button"
                      className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                      onClick={() => setForm((f) => (f ? { ...f, latitude: null, longitude: null } : f))}
                    >
                      {t('provider.clearLocation')} ({form.latitude.toFixed(4)}, {form.longitude?.toFixed(4)})
                    </button>
                  )}
                </div>
                <LocationPickerMap
                  latitude={form.latitude}
                  longitude={form.longitude}
                  onChange={(lat, lon) => setForm((f) => (f ? { ...f, latitude: lat, longitude: lon } : f))}
                  heightClass="h-48"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <div>
                  <Label>{t('provider.ageMin')}</Label>
                  <Input
                    type="number"
                    min={0}
                    max={120}
                    value={form.ageMin}
                    onChange={(e) => setForm((f) => (f ? { ...f, ageMin: e.target.value } : f))}
                  />
                </div>
                <div>
                  <Label>{t('provider.ageMax')}</Label>
                  <Input
                    type="number"
                    min={0}
                    max={120}
                    value={form.ageMax}
                    onChange={(e) => setForm((f) => (f ? { ...f, ageMax: e.target.value } : f))}
                  />
                </div>
                <div>
                  <Label>{t('provider.participantLimit')}</Label>
                  <Input
                    type="number"
                    min={1}
                    value={form.participantLimit}
                    onChange={(e) => setForm((f) => (f ? { ...f, participantLimit: e.target.value } : f))}
                  />
                </div>
                <div>
                  <Label>{t('event.contactPhone')}</Label>
                  <Input
                    value={form.contactPhone}
                    placeholder="+375291234567"
                    onChange={(e) => setForm((f) => (f ? { ...f, contactPhone: e.target.value } : f))}
                  />
                </div>
                <div>
                  <Label>{t('event.contactEmail')}</Label>
                  <Input
                    type="email"
                    value={form.contactEmail}
                    onChange={(e) => setForm((f) => (f ? { ...f, contactEmail: e.target.value } : f))}
                  />
                </div>
              </div>

              {/* Dynamic offers */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <Label required className="mb-0">
                    {t('provider.offers')}
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setForm((f) => (f ? { ...f, offers: [...f.offers, makeOffer()] } : f))}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t('provider.addOffer')}
                  </Button>
                </div>
                {form.offers.map((offer, idx) => (
                  <div key={offer.key} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div className="sm:col-span-8">
                      <Label className="text-xs">{t('provider.offerNameLabel')}</Label>
                      <Input
                        required
                        value={offer.titleRu}
                        onChange={(e) =>
                          setForm((f) =>
                            f
                              ? {
                                  ...f,
                                  offers: f.offers.map((o, i) => (i === idx ? { ...o, titleRu: e.target.value } : o)),
                                }
                              : f,
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Label className="text-xs">{t('provider.offerPrice')}</Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        required
                        value={offer.price}
                        onChange={(e) =>
                          setForm((f) =>
                            f
                              ? {
                                  ...f,
                                  offers: f.offers.map((o, i) => (i === idx ? { ...o, price: e.target.value } : o)),
                                }
                              : f,
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      {form.offers.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setForm((f) =>
                              f ? { ...f, offers: f.offers.filter((_, i) => i !== idx) } : f,
                            )
                          }
                        >
                          <X className="h-4 w-4 text-rose-500" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <OptionalEnSection hasValue={hasEnEventFields}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">{t('provider.titleEn')}</Label>
                    <Input
                      value={form.titleEn}
                      onChange={(e) => setForm((f) => (f ? { ...f, titleEn: e.target.value } : f))}
                    />
                  </div>
                  <div>
                    <Label className="text-xs">{t('provider.skillEn')}</Label>
                    <Input
                      value={form.skillEn}
                      onChange={(e) => setForm((f) => (f ? { ...f, skillEn: e.target.value } : f))}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">{t('provider.descEn')}</Label>
                    <Textarea
                      value={form.descEn}
                      onChange={(e) => setForm((f) => (f ? { ...f, descEn: e.target.value } : f))}
                    />
                  </div>
                  <div>
                    <Label className="text-xs">{t('provider.conditionsEn')}</Label>
                    <Textarea
                      value={form.condEn}
                      onChange={(e) => setForm((f) => (f ? { ...f, condEn: e.target.value } : f))}
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs">{t('provider.programEn')}</Label>
                  <Textarea
                    value={form.progEn}
                    onChange={(e) => setForm((f) => (f ? { ...f, progEn: e.target.value } : f))}
                  />
                </div>
                {form.offers.map((offer, idx) => (
                  <div key={offer.key}>
                    <Label className="text-xs">
                      {t('provider.offerNameEn')} — #{idx + 1} ({offer.titleRu || '…'})
                    </Label>
                    <Input
                      value={offer.titleEn}
                      onChange={(e) =>
                        setForm((f) =>
                          f
                            ? {
                                ...f,
                                offers: f.offers.map((o, i) => (i === idx ? { ...o, titleEn: e.target.value } : o)),
                              }
                            : f,
                        )
                      }
                    />
                  </div>
                ))}
              </OptionalEnSection>

              {/* Media section available both during creation (queued) and edit (live) */}
              <div className="border-t border-slate-200 pt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">{t('provider.mediaTitle')}</h3>
                  {hasPendingMediaChanges && editingDetail && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => submitMod.mutate(editingDetail.id)}
                      loading={submitMod.isPending}
                    >
                      <Send className="h-3.5 w-3.5" />
                      {t('provider.submitMediaChanges')}
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div
                    {...imageDropzone.getRootProps()}
                    className={cn(
                      'rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors',
                      imageDropzone.isDragActive
                        ? 'border-emerald-500 bg-emerald-50'
                        : 'border-slate-200 hover:border-emerald-400',
                    )}
                  >
                    <input {...imageDropzone.getInputProps()} />
                    <Upload className="mx-auto h-6 w-6 text-emerald-600 mb-2" />
                    <p className="text-xs text-slate-600">{t('provider.dropImage')}</p>
                  </div>
                  <div
                    {...docDropzone.getRootProps()}
                    className={cn(
                      'rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors',
                      docDropzone.isDragActive
                        ? 'border-emerald-500 bg-emerald-50'
                        : 'border-slate-200 hover:border-emerald-400',
                    )}
                  >
                    <input {...docDropzone.getInputProps()} />
                    <FileText className="mx-auto h-6 w-6 text-emerald-600 mb-2" />
                    <p className="text-xs text-slate-600">{t('provider.dropDoc')}</p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Input
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder={t('provider.videoUrlLabel')}
                  />
                  <Button type="button" variant="outline" onClick={() => void addVideo()} disabled={!videoUrl.trim()}>
                    <Video className="h-4 w-4" />
                    {t('provider.addVideo')}
                  </Button>
                </div>

                {/* Queued files when creating a new event */}
                {!editingDetail && (pendingImages.length > 0 || pendingDocs.length > 0 || pendingVideos.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {pendingImages.map((f, idx) => (
                      <div
                        key={`img-${idx}-${f.name}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ImageIcon className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span className="text-xs text-slate-800 truncate">{f.name}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setPendingImages((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    ))}
                    {pendingDocs.map((f, idx) => (
                      <div
                        key={`doc-${idx}-${f.name}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span className="text-xs text-slate-800 truncate">{f.name}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setPendingDocs((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    ))}
                    {pendingVideos.map((v, idx) => (
                      <div
                        key={`vid-${idx}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Video className="h-4 w-4 text-sky-600 shrink-0" />
                          <span className="text-xs text-slate-800 truncate">{v}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setPendingVideos((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {editingDetail && editingDetail.media.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {editingDetail.media.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {m.type === 'IMAGE' ? (
                            <img src={m.url} alt="" className="h-10 w-10 rounded-lg object-cover shrink-0" />
                          ) : m.type === 'VIDEO_LINK' ? (
                            <Video className="h-5 w-5 text-sky-600 shrink-0" />
                          ) : (
                            <FileText className="h-5 w-5 text-emerald-600 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 truncate">{m.fileName || m.url}</p>
                            <p className="text-[11px] text-slate-400">
                              {m.type} {m.sizeBytes ? `· ${formatBytes(m.sizeBytes)}` : ''}
                              {m.change && m.change !== 'UNCHANGED' ? ` · ${m.change}` : ''}
                            </p>
                          </div>
                        </div>
                        <Button type="button" variant="ghost" size="icon" onClick={() => void deleteMedia(m.id)}>
                          <Trash2 className="h-4 w-4 text-rose-500" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={() => setEditingId(null)}>
                  {t('common.close')}
                </Button>
                {canSaveAndSubmit ? (
                  <>
                    <Button
                      type="submit"
                      variant="outline"
                      loading={saveEvent.isPending && submitIntent === 'save'}
                      disabled={form.sportIds.length === 0 || saveEvent.isPending}
                      onClick={() => setSubmitIntent('save')}
                    >
                      {t('provider.saveDraft')}
                    </Button>
                    <Button
                      type="submit"
                      loading={saveEvent.isPending && submitIntent === 'submit'}
                      disabled={form.sportIds.length === 0 || saveEvent.isPending}
                      onClick={() => setSubmitIntent('submit')}
                    >
                      <Send className="h-4 w-4" />
                      {t('provider.saveAndSubmit')}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="submit"
                    loading={saveEvent.isPending}
                    disabled={form.sportIds.length === 0}
                    onClick={() => setSubmitIntent('save')}
                  >
                    {t('common.save')}
                  </Button>
                )}
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && setArchiveId(null)}
        title={t('provider.archiveConfirmTitle')}
        description={t('provider.archiveConfirmDesc')}
        confirmLabel={t('provider.archive')}
        cancelLabel={t('common.cancel')}
        loading={archiveEv.isPending}
        onConfirm={() => archiveId !== null && archiveEv.mutate(archiveId)}
      />
    </div>
  );
}

function ProviderBookingsSection({ lang }: { lang: Language }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [rejectTarget, setRejectTarget] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const { data, isLoading } = useQuery<PageResponse<BookingResponse>>({
    queryKey: ['provider', 'bookings', page, lang],
    queryFn: () => api.get<PageResponse<BookingResponse>>(`/api/v1/provider/bookings?page=${page}&size=15`),
  });

  const confirmBooking = useMutation({
    mutationFn: (id: number) => api.post(`/api/v1/provider/bookings/${id}/confirm`),
    onSuccess: () => {
      toast.success(t('provider.bookingConfirmed'));
      void queryClient.invalidateQueries({ queryKey: ['provider', 'bookings'] });
    },
    onError: (err) => toast.error(formatProviderError(err, t('common.errorGeneric'))),
  });

  const rejectBooking = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      api.post(`/api/v1/provider/bookings/${id}/reject`, { reason }),
    onSuccess: () => {
      setRejectTarget(null);
      setRejectReason('');
      toast.success(t('provider.bookingRejected'));
      void queryClient.invalidateQueries({ queryKey: ['provider', 'bookings'] });
    },
    onError: (err) => toast.error(formatProviderError(err, t('common.errorGeneric'))),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const items = data?.content ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('provider.tabBookings')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">{t('provider.bookingsEmpty')}</p>
        ) : (
          items.map((b) => (
            <div
              key={b.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{b.contactName}</span>
                  <Badge variant={statusBadgeVariant(b.status)}>{b.statusLabel}</Badge>
                </div>
                <p className="text-xs text-slate-600">
                  {b.eventTitle} · {b.offerTitle} ({formatPrice(b.price, b.currency, lang)})
                </p>
                <p className="text-xs text-slate-500">
                  {[b.contactPhone, b.contactEmail].filter(Boolean).join(' · ')} · {formatDateTime(b.createdAt, lang)}
                </p>
                {b.rejectionReason && <p className="text-xs text-rose-700">{b.rejectionReason}</p>}
              </div>
              {b.status === 'SUBMITTED' && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    onClick={() => confirmBooking.mutate(b.id)}
                    loading={confirmBooking.isPending}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t('provider.confirmBooking')}
                  </Button>
                  <Button
                    variant="destructiveOutline"
                    size="sm"
                    onClick={() => {
                      setRejectReason('');
                      setRejectTarget(b.id);
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    {t('provider.rejectBooking')}
                  </Button>
                </div>
              )}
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

      <Dialog open={rejectTarget !== null} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <DialogContent>
          <DialogTitle>{t('provider.rejectBookingTitle')}</DialogTitle>
          <DialogDescription>{t('provider.rejectReasonLabel')}</DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (rejectTarget !== null && rejectReason.trim()) {
                rejectBooking.mutate({ id: rejectTarget, reason: rejectReason.trim() });
              }
            }}
            className="mt-4 space-y-4"
          >
            <Textarea
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={t('provider.rejectReasonPlaceholder')}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                loading={rejectBooking.isPending}
                disabled={!rejectReason.trim()}
              >
                {t('provider.rejectBooking')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
