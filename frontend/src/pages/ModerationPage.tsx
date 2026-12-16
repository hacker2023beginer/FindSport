import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  History,
  MessageSquare,
  Star,
  Video,
  XCircle,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import type {
  DictionaryItemResponse,
  Language,
  ModerationHistoryItemResponse,
  ModerationQueueItemResponse,
  ModerationReviewResponse,
  PageResponse,
  ProviderModerationQueueItemResponse,
  ProviderModerationReviewResponse,
  ReviewResponse,
} from '@/types/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, statusBadgeVariant } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

type Section = 'events' | 'providers' | 'reviews';
const VALID_SECTIONS: Section[] = ['events', 'providers', 'reviews'];

export function ModerationPage() {
  const { section } = useParams<{ section?: string }>();
  const activeSection: Section = VALID_SECTIONS.includes(section as Section) ? (section as Section) : 'events';
  const { t } = useTranslation();
  const { user, isLoading: authLoading, lang } = useAuth();

  const allowed = !!(user && (user.role === 'MODERATOR' || user.role === 'ADMIN'));

  const { data: eventsQueue } = useQuery<PageResponse<ModerationQueueItemResponse>>({
    queryKey: ['moderation', 'events', 'queue'],
    queryFn: () => api.get<PageResponse<ModerationQueueItemResponse>>('/api/v1/moderation/events?size=50'),
    enabled: allowed,
  });

  const { data: providersQueue } = useQuery<PageResponse<ProviderModerationQueueItemResponse>>({
    queryKey: ['moderation', 'providers', 'queue'],
    queryFn: () => api.get<PageResponse<ProviderModerationQueueItemResponse>>('/api/v1/moderation/providers?size=50'),
    enabled: allowed,
  });

  const { data: reviewsQueue } = useQuery<PageResponse<ReviewResponse>>({
    queryKey: ['moderation', 'reviews', 'queue', lang],
    queryFn: () => api.get<PageResponse<ReviewResponse>>('/api/v1/moderation/reviews?size=50'),
    enabled: allowed,
  });

  const { data: sports = [] } = useQuery<DictionaryItemResponse[]>({
    queryKey: ['dict', 'sports', lang],
    queryFn: () => api.get<DictionaryItemResponse[]>('/api/v1/sports'),
    staleTime: 300_000,
    enabled: allowed,
  });

  const { data: regions = [] } = useQuery<DictionaryItemResponse[]>({
    queryKey: ['dict', 'regions', lang],
    queryFn: () => api.get<DictionaryItemResponse[]>('/api/v1/regions'),
    staleTime: 300_000,
    enabled: allowed,
  });

  const sportMap = useMemo(() => new Map(sports.map((s) => [s.id, s.name])), [sports]);
  const regionMap = useMemo(() => new Map(regions.map((r) => [r.id, r.name])), [regions]);

  if (!authLoading && !user) {
    return <Navigate to={`/login?redirect=/moderation/${activeSection}`} replace />;
  }

  const tabs: Array<{
    id: Section;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count: number;
  }> = [
    { id: 'events', label: t('moderation.tabEvents'), icon: Calendar, count: eventsQueue?.totalElements ?? 0 },
    { id: 'providers', label: t('moderation.tabProviders'), icon: Building2, count: providersQueue?.totalElements ?? 0 },
    { id: 'reviews', label: t('moderation.tabReviews'), icon: MessageSquare, count: reviewsQueue?.totalElements ?? 0 },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">{t('moderation.title')}</h1>
      </div>

      {authLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !allowed ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-600">{t('provider.accessDenied')}</CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <nav aria-label={t('moderation.title')} className="lg:col-span-3 flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeSection === tab.id;
              return (
                <Link
                  key={tab.id}
                  to={`/moderation/${tab.id}`}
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
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-xs font-bold tabular-nums',
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700',
                    )}
                  >
                    {tab.count}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="lg:col-span-9 space-y-6">
            {activeSection === 'events' && (
              <EventModerationTab
                items={eventsQueue?.content ?? []}
                lang={lang}
                sportMap={sportMap}
                regionMap={regionMap}
              />
            )}
            {activeSection === 'providers' && (
              <ProviderModerationTab
                items={providersQueue?.content ?? []}
                lang={lang}
                sportMap={sportMap}
                regionMap={regionMap}
              />
            )}
            {activeSection === 'reviews' && <ReviewModerationTab items={reviewsQueue?.content ?? []} lang={lang} />}
          </div>
        </div>
      )}
    </div>
  );
}

function parseSnapshot(value: Record<string, unknown> | string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return value;
}

function formatSnapshotValue(
  key: string,
  val: unknown,
  sportMap: Map<number, string>,
  regionMap: Map<number, string>,
  t: (k: string) => string,
  lang: Language,
): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') {
    return val ? t('common.yes') : t('common.no');
  }
  if (key === 'sportIds' && Array.isArray(val)) {
    return val.map((id) => sportMap.get(Number(id)) || `#${id}`).join(', ');
  }
  if (key === 'regionId') {
    return regionMap.get(Number(val)) || String(val);
  }
  if (key === 'type' && typeof val === 'string') {
    const evKey = `eventTypes.${val}`;
    const objKey = `objectTypes.${val}`;
    const translated = t(evKey) !== evKey ? t(evKey) : t(objKey) !== objKey ? t(objKey) : val;
    return translated;
  }
  if ((key === 'startsAt' || key === 'endsAt' || key === 'registrationDeadline') && typeof val === 'string') {
    return formatDateTime(val, lang);
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('ru' in obj) {
      return [obj.ru, obj.en ? `(EN: ${obj.en})` : ''].filter(Boolean).join(' ');
    }
    if ('locality' in obj) {
      return [obj.district, obj.locality, obj.street, obj.building].filter(Boolean).join(', ');
    }
    if (Array.isArray(val)) {
      return val
        .map((item) => {
          if (item && typeof item === 'object') {
            const o = item as Record<string, unknown>;
            if (o.title && typeof o.title === 'object') {
              const titleObj = o.title as Record<string, unknown>;
              return `${titleObj.ru ?? ''} (${o.price ?? 0} BYN)`;
            }
          }
          return JSON.stringify(item);
        })
        .join('; ');
    }
    return JSON.stringify(val);
  }
  return String(val);
}

function SnapshotDiffTable({
  approvedVersion,
  submittedVersion,
  changedFields,
  sportMap,
  regionMap,
  lang,
}: {
  approvedVersion: Record<string, unknown> | null;
  submittedVersion: Record<string, unknown>;
  changedFields: string[];
  sportMap: Map<number, string>;
  regionMap: Map<number, string>;
  lang: Language;
}) {
  const { t } = useTranslation();
  const before = useMemo(() => parseSnapshot(approvedVersion), [approvedVersion]);
  const after = useMemo(() => parseSnapshot(submittedVersion), [submittedVersion]);
  const keys = useMemo(() => {
    const set = new Set<string>([...Object.keys(before), ...Object.keys(after)]);
    return Array.from(set);
  }, [before, after]);

  const changedSet = useMemo(() => new Set(changedFields), [changedFields]);

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
          <tr>
            <th className="px-3 py-2 font-semibold">{t('moderation.field')}</th>
            {approvedVersion && <th className="px-3 py-2 font-semibold">{t('moderation.before')}</th>}
            <th className="px-3 py-2 font-semibold">{t('moderation.after')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {keys.map((key) => {
            const isChanged = changedSet.has(key);
            const fieldKey = `moderation.fields.${key}`;
            const fieldLabel = t(fieldKey) !== fieldKey ? t(fieldKey) : key;
            return (
              <tr key={key} className={isChanged ? 'bg-amber-50/70' : 'bg-white'}>
                <td className="px-3 py-2 font-medium text-slate-700 align-top">
                  {fieldLabel}
                  {isChanged && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />}
                </td>
                {approvedVersion && (
                  <td className="px-3 py-2 text-slate-500 align-top break-words max-w-xs">
                    {formatSnapshotValue(key, before[key], sportMap, regionMap, t, lang)}
                  </td>
                )}
                <td className="px-3 py-2 text-slate-900 align-top break-words max-w-xs">
                  {formatSnapshotValue(key, after[key], sportMap, regionMap, t, lang)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function DecisionHistory({ items, lang }: { items: ModerationHistoryItemResponse[]; lang: Language }) {
  const { t } = useTranslation();
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
        <History className="h-4 w-4 text-slate-400" />
        {t('moderation.historyTitle')}
      </h4>
      <div className="space-y-2">
        {items.map((h) => (
          <div key={h.submissionId} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                {h.submittedByName || `#${h.submittedById}`} · {formatDateTime(h.submittedAt, lang)}
              </span>
              {h.decision && (
                <Badge variant={statusBadgeVariant(h.decision)}>
                  {t(`moderation.decisions.${h.decision}`) !== `moderation.decisions.${h.decision}`
                    ? t(`moderation.decisions.${h.decision}`)
                    : h.decision}
                </Badge>
              )}
            </div>
            {h.moderatorName && (
              <p className="text-slate-500">
                {h.moderatorName}
                {h.decidedAt ? ` · ${formatDateTime(h.decidedAt, lang)}` : ''}
              </p>
            )}
            {h.reason && <p className="text-rose-700">{h.reason}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

function EventModerationTab({
  items,
  lang,
  sportMap,
  regionMap,
}: {
  items: ModerationQueueItemResponse[];
  lang: Language;
  sportMap: Map<number, string>;
  regionMap: Map<number, string>;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(items[0]?.eventId ?? null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const effectiveId = selectedId && items.some((i) => i.eventId === selectedId) ? selectedId : (items[0]?.eventId ?? null);

  const { data: review, isLoading } = useQuery<ModerationReviewResponse>({
    queryKey: ['moderation', 'event', effectiveId],
    queryFn: () => api.get<ModerationReviewResponse>(`/api/v1/moderation/events/${effectiveId}`),
    enabled: effectiveId !== null,
  });

  const { data: history = [] } = useQuery<ModerationHistoryItemResponse[]>({
    queryKey: ['moderation', 'event', effectiveId, 'history'],
    queryFn: () => api.get<ModerationHistoryItemResponse[]>(`/api/v1/moderation/events/${effectiveId}/history`),
    enabled: effectiveId !== null,
  });

  const finishEventDecision = (decidedId: number, toastText: string) => {
    toast.success(toastText);
    queryClient.setQueryData<PageResponse<ModerationQueueItemResponse>>(
      ['moderation', 'events', 'queue'],
      (old) =>
        old
          ? {
              ...old,
              content: old.content.filter((i) => i.eventId !== decidedId),
              totalElements: Math.max(0, old.totalElements - 1),
            }
          : old,
    );
    queryClient.removeQueries({ queryKey: ['moderation', 'event', decidedId] });
    setSelectedId(null);
    void queryClient.invalidateQueries({ queryKey: ['moderation', 'events', 'queue'] });
    void queryClient.invalidateQueries({ queryKey: ['moderation', 'badge'] });
  };

  const approve = useMutation({
    mutationFn: () => {
      if (effectiveId === null) throw new Error('No event');
      return api.post(`/api/v1/moderation/events/${effectiveId}/approve`).then(() => effectiveId);
    },
    onSuccess: (decidedId) => finishEventDecision(decidedId, t('moderation.approvedToast')),
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const reject = useMutation({
    mutationFn: () => {
      if (effectiveId === null) throw new Error('No event');
      return api
        .post(`/api/v1/moderation/events/${effectiveId}/reject`, { reason: rejectReason.trim() })
        .then(() => effectiveId);
    },
    onSuccess: (decidedId) => {
      setRejectOpen(false);
      setRejectReason('');
      finishEventDecision(decidedId, t('moderation.rejectedToast'));
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-slate-500">{t('moderation.queueEmpty')}</CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-2.5">
        {items.map((item) => (
          <button
            key={item.submissionId}
            type="button"
            onClick={() => setSelectedId(item.eventId)}
            className={cn(
              'w-full rounded-xl border p-4 text-left transition-colors cursor-pointer',
              effectiveId === item.eventId
                ? 'border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-600/15'
                : 'border-slate-200 bg-white hover:border-slate-300',
            )}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <Badge variant={item.revision ? 'amber' : 'sky'}>
                {item.revision ? t('moderation.updateBadge') : t('moderation.newBadge')}
              </Badge>
              <span className="text-[11px] text-slate-400">#{item.eventId}</span>
            </div>
            <p className="font-semibold text-sm text-slate-900 line-clamp-2">{item.title}</p>
            <p className="mt-1 text-xs text-slate-500">{item.providerName}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{formatDateTime(item.submittedAt, lang)}</p>
          </button>
        ))}
      </div>

      <div className="lg:col-span-8">
        {isLoading || !review ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>
                  #{review.eventId} · {review.submittedBy}
                </CardTitle>
                <p className="text-xs text-slate-500 mt-1">{formatDateTime(review.submittedAt, lang)}</p>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => approve.mutate()} loading={approve.isPending}>
                  <CheckCircle2 className="h-4 w-4" />
                  {t('moderation.approve')}
                </Button>
                <Button variant="destructiveOutline" onClick={() => setRejectOpen(true)}>
                  <XCircle className="h-4 w-4" />
                  {t('moderation.reject')}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {review.checks.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-slate-900">{t('moderation.checksTitle')}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {review.checks.map((c) => (
                      <div
                        key={c.code}
                        className={cn(
                          'flex items-start gap-2 rounded-xl border p-2.5 text-xs',
                          c.passed
                            ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900'
                            : 'border-rose-200 bg-rose-50 text-rose-900',
                        )}
                      >
                        {c.passed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                        )}
                        <span>{c.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-sm font-bold text-slate-900">{t('moderation.diffTitle')}</h4>
                <SnapshotDiffTable
                  approvedVersion={review.approvedVersion}
                  submittedVersion={review.submittedVersion}
                  changedFields={review.changedFields}
                  sportMap={sportMap}
                  regionMap={regionMap}
                  lang={lang}
                />
              </div>

              {review.media.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-slate-900">{t('moderation.mediaTitle')}</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {review.media.map((m) => (
                      <a
                        key={m.id}
                        href={m.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl border border-slate-200 p-2.5 hover:border-emerald-400 transition-colors space-y-1.5"
                      >
                        {m.type === 'IMAGE' ? (
                          <img src={m.url} alt="" className="h-24 w-full rounded-lg object-cover" />
                        ) : m.type === 'VIDEO_LINK' ? (
                          <div className="flex h-24 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                            <Video className="h-6 w-6" />
                          </div>
                        ) : (
                          <div className="flex h-24 items-center justify-center rounded-lg bg-slate-50 text-emerald-600">
                            <FileText className="h-6 w-6" />
                          </div>
                        )}
                        <p className="text-xs font-medium text-slate-700 truncate">{m.fileName || m.url}</p>
                        {m.change && m.change !== 'UNCHANGED' && (
                          <Badge variant={m.change === 'ADDED' ? 'emerald' : 'rose'}>{m.change}</Badge>
                        )}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <DecisionHistory items={history} lang={lang} />
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogTitle>{t('moderation.rejectDialogTitle')}</DialogTitle>
          <DialogDescription>{t('moderation.rejectReasonLabel')}</DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reject.mutate();
            }}
            className="mt-4 space-y-4"
          >
            <Textarea
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={t('moderation.rejectReasonPlaceholder')}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejectOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" variant="destructive" loading={reject.isPending} disabled={!rejectReason.trim()}>
                {t('moderation.reject')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProviderModerationTab({
  items,
  lang,
  sportMap,
  regionMap,
}: {
  items: ProviderModerationQueueItemResponse[];
  lang: Language;
  sportMap: Map<number, string>;
  regionMap: Map<number, string>;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(items[0]?.providerId ?? null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const effectiveId =
    selectedId && items.some((i) => i.providerId === selectedId) ? selectedId : (items[0]?.providerId ?? null);

  const { data: review, isLoading } = useQuery<ProviderModerationReviewResponse>({
    queryKey: ['moderation', 'provider', effectiveId],
    queryFn: () => api.get<ProviderModerationReviewResponse>(`/api/v1/moderation/providers/${effectiveId}`),
    enabled: effectiveId !== null,
  });

  const { data: history = [] } = useQuery<ModerationHistoryItemResponse[]>({
    queryKey: ['moderation', 'provider', effectiveId, 'history'],
    queryFn: () => api.get<ModerationHistoryItemResponse[]>(`/api/v1/moderation/providers/${effectiveId}/history`),
    enabled: effectiveId !== null,
  });

  const finishProviderDecision = (decidedId: number, toastText: string) => {
    toast.success(toastText);
    queryClient.setQueryData<PageResponse<ProviderModerationQueueItemResponse>>(
      ['moderation', 'providers', 'queue'],
      (old) =>
        old
          ? {
              ...old,
              content: old.content.filter((i) => i.providerId !== decidedId),
              totalElements: Math.max(0, old.totalElements - 1),
            }
          : old,
    );
    queryClient.removeQueries({ queryKey: ['moderation', 'provider', decidedId] });
    setSelectedId(null);
    void queryClient.invalidateQueries({ queryKey: ['moderation', 'providers', 'queue'] });
    void queryClient.invalidateQueries({ queryKey: ['moderation', 'badge'] });
  };

  const approve = useMutation({
    mutationFn: () => {
      if (effectiveId === null) throw new Error('No provider');
      return api.post(`/api/v1/moderation/providers/${effectiveId}/approve`).then(() => effectiveId);
    },
    onSuccess: (decidedId) => finishProviderDecision(decidedId, t('moderation.approvedToast')),
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const reject = useMutation({
    mutationFn: () => {
      if (effectiveId === null) throw new Error('No provider');
      return api
        .post(`/api/v1/moderation/providers/${effectiveId}/reject`, { reason: rejectReason.trim() })
        .then(() => effectiveId);
    },
    onSuccess: (decidedId) => {
      setRejectOpen(false);
      setRejectReason('');
      finishProviderDecision(decidedId, t('moderation.rejectedToast'));
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-slate-500">{t('moderation.queueEmpty')}</CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-2.5">
        {items.map((item) => (
          <button
            key={item.submissionId}
            type="button"
            onClick={() => setSelectedId(item.providerId)}
            className={cn(
              'w-full rounded-xl border p-4 text-left transition-colors cursor-pointer',
              effectiveId === item.providerId
                ? 'border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-600/15'
                : 'border-slate-200 bg-white hover:border-slate-300',
            )}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <Badge variant={item.revision ? 'amber' : 'sky'}>{t(`objectTypes.${item.type}`)}</Badge>
              <span className="text-[11px] text-slate-400">#{item.providerId}</span>
            </div>
            <p className="font-semibold text-sm text-slate-900">{item.name}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{formatDateTime(item.submittedAt, lang)}</p>
          </button>
        ))}
      </div>

      <div className="lg:col-span-8">
        {isLoading || !review ? (
          <Skeleton className="h-80 w-full" />
        ) : (
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>
                  #{review.providerId} · {review.submittedBy}
                </CardTitle>
                <p className="text-xs text-slate-500 mt-1">{formatDateTime(review.submittedAt, lang)}</p>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => approve.mutate()} loading={approve.isPending}>
                  <CheckCircle2 className="h-4 w-4" />
                  {t('moderation.approve')}
                </Button>
                <Button variant="destructiveOutline" onClick={() => setRejectOpen(true)}>
                  <XCircle className="h-4 w-4" />
                  {t('moderation.reject')}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <SnapshotDiffTable
                approvedVersion={review.approvedVersion}
                submittedVersion={review.submittedVersion}
                changedFields={review.changedFields}
                sportMap={sportMap}
                regionMap={regionMap}
                lang={lang}
              />
              <DecisionHistory items={history} lang={lang} />
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogTitle>{t('moderation.rejectDialogTitle')}</DialogTitle>
          <DialogDescription>{t('moderation.rejectReasonLabel')}</DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reject.mutate();
            }}
            className="mt-4 space-y-4"
          >
            <Textarea
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={t('moderation.rejectReasonPlaceholder')}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejectOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" variant="destructive" loading={reject.isPending} disabled={!rejectReason.trim()}>
                {t('moderation.reject')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReviewModerationTab({ items, lang }: { items: ReviewResponse[]; lang: Language }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [reason, setReason] = useState('');

  const approve = useMutation({
    mutationFn: (id: number) => api.post(`/api/v1/moderation/reviews/${id}/approve`),
    onSuccess: () => {
      toast.success(t('moderation.approvedToast'));
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'reviews', 'queue'] });
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'badge'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const reject = useMutation({
    mutationFn: ({ id, text }: { id: number; text: string }) =>
      api.post(`/api/v1/moderation/reviews/${id}/reject`, { reason: text }),
    onSuccess: () => {
      setRejectId(null);
      setReason('');
      toast.success(t('moderation.rejectedToast'));
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'reviews', 'queue'] });
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'badge'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-slate-500">{t('moderation.queueEmpty')}</CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((rev) => (
        <Card key={rev.id}>
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-sm text-slate-900">{rev.author}</span>
                <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs font-bold">
                  <Star className="h-3.5 w-3.5 fill-amber-400" /> {rev.rating}/5
                </span>
                <Link to={`/events/${rev.eventId}`} className="text-xs text-emerald-700 hover:underline">
                  {rev.eventTitle}
                </Link>
              </div>
              <p className="text-sm text-slate-700 whitespace-pre-line">{rev.body}</p>
              <p className="text-xs text-slate-400">{formatDateTime(rev.createdAt, lang)}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button size="sm" onClick={() => approve.mutate(rev.id)} loading={approve.isPending}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t('moderation.approve')}
              </Button>
              <Button
                variant="destructiveOutline"
                size="sm"
                onClick={() => {
                  setReason('');
                  setRejectId(rev.id);
                }}
              >
                <XCircle className="h-3.5 w-3.5" />
                {t('moderation.reject')}
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      <Dialog open={rejectId !== null} onOpenChange={(open) => !open && setRejectId(null)}>
        <DialogContent>
          <DialogTitle>{t('moderation.rejectDialogTitle')}</DialogTitle>
          <DialogDescription>{t('moderation.rejectReasonLabel')}</DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (rejectId !== null && reason.trim()) {
                reject.mutate({ id: rejectId, text: reason.trim() });
              }
            }}
            className="mt-4 space-y-4"
          >
            <Textarea
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('moderation.rejectReasonPlaceholder')}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejectId(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" variant="destructive" loading={reject.isPending} disabled={!reason.trim()}>
                {t('moderation.reject')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
