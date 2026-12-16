import type { CatalogObjectType, EventType } from '@/types/api';

export interface CatalogFilters {
  q: string;
  types: CatalogObjectType[];
  regionId: string;
  city: string;
  sportIds: number[];
  format: EventType | '';
  age: string;
  priceMin: string;
  priceMax: string;
  dateFrom: string;
  dateTo: string;
  hasFreeSeats: boolean;
  sort: 'NEWEST' | 'DATE' | 'PRICE';
  page: number;
  providerId: string;
}

export const EMPTY_FILTERS: CatalogFilters = {
  q: '',
  types: [],
  regionId: '',
  city: '',
  sportIds: [],
  format: '',
  age: '',
  priceMin: '',
  priceMax: '',
  dateFrom: '',
  dateTo: '',
  hasFreeSeats: false,
  sort: 'NEWEST',
  page: 0,
  providerId: '',
};

const VALID_TYPES: ReadonlySet<string> = new Set(['EVENT', 'ORGANIZATION', 'TRAINER']);
const VALID_FORMATS: ReadonlySet<string> = new Set([
  'COMPETITION',
  'TRAINING',
  'MASTER_CLASS',
  'RACE',
  'TOURNAMENT',
  'CAMP',
  'OTHER',
]);
const VALID_SORTS: ReadonlySet<string> = new Set(['NEWEST', 'DATE', 'PRICE']);

/** Minimum price <= 0 carries no filtering meaning and clears cleanly instead of forming "0–∞ BYN". */
export function normalizePriceMin(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return '';
  return String(n);
}

/** Allows explicit "0" as "Free events only", while discarding negative or invalid inputs. */
export function normalizePriceMax(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return '';
  return String(n);
}

export function normalizeAge(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const n = Number(trimmed);
  if (!Number.isInteger(n) || n <= 0 || n > 120) return '';
  return String(n);
}

export function formatPriceFilterChip(
  priceMin: string,
  priceMax: string,
  lang: 'RU' | 'EN',
): string | null {
  const min = normalizePriceMin(priceMin);
  const max = normalizePriceMax(priceMax);
  if (!min && !max) return null;
  if (!min && max === '0') {
    return lang === 'EN' ? 'Free only' : 'Бесплатно';
  }
  if (min && !max) {
    return lang === 'EN' ? `from ${min} BYN` : `от ${min} BYN`;
  }
  if (!min && max) {
    return lang === 'EN' ? `up to ${max} BYN` : `до ${max} BYN`;
  }
  return `${min}–${max} BYN`;
}

export function parseCatalogParams(params: URLSearchParams): CatalogFilters {
  const types = params
    .getAll('type')
    .filter((t): t is CatalogObjectType => VALID_TYPES.has(t));
  const sportIds = Array.from(
    new Set(
      params
        .getAll('sportId')
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n > 0),
    ),
  );
  const rawFormat = params.get('format') || '';
  const rawSort = params.get('sort') || 'NEWEST';
  const rawPage = Number(params.get('page') || '0');

  return {
    q: params.get('q') || '',
    types,
    regionId: params.get('regionId') || '',
    city: params.get('city') || '',
    sportIds,
    format: VALID_FORMATS.has(rawFormat) ? (rawFormat as EventType) : '',
    age: normalizeAge(params.get('age') || ''),
    priceMin: normalizePriceMin(params.get('priceMin') || ''),
    priceMax: normalizePriceMax(params.get('priceMax') || ''),
    dateFrom: params.get('dateFrom') || '',
    dateTo: params.get('dateTo') || '',
    hasFreeSeats: params.get('hasFreeSeats') === 'true',
    sort: VALID_SORTS.has(rawSort) ? (rawSort as CatalogFilters['sort']) : 'NEWEST',
    page: Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 0,
    providerId: params.get('providerId') || '',
  };
}

export function buildCatalogQuery(filters: Partial<CatalogFilters>): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  filters.types?.forEach((t) => params.append('type', t));
  if (filters.regionId) params.set('regionId', filters.regionId);
  if (filters.city?.trim()) params.set('city', filters.city.trim());
  filters.sportIds?.forEach((id) => params.append('sportId', String(id)));
  if (filters.format) params.set('format', filters.format);
  const age = normalizeAge(filters.age || '');
  if (age) params.set('age', age);
  const priceMin = normalizePriceMin(filters.priceMin || '');
  const priceMax = normalizePriceMax(filters.priceMax || '');
  if (priceMin) params.set('priceMin', priceMin);
  if (priceMax) params.set('priceMax', priceMax);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo && (!filters.dateFrom || filters.dateTo >= filters.dateFrom)) {
    params.set('dateTo', filters.dateTo);
  }
  if (filters.hasFreeSeats) params.set('hasFreeSeats', 'true');
  if (filters.sort && filters.sort !== 'NEWEST') params.set('sort', filters.sort);
  if (filters.page && filters.page > 0) params.set('page', String(filters.page));
  if (filters.providerId) params.set('providerId', filters.providerId);
  return params;
}

export function buildCatalogUrl(filters: Partial<CatalogFilters>): string {
  const qs = buildCatalogQuery(filters).toString();
  return `/catalog${qs ? `?${qs}` : ''}`;
}
