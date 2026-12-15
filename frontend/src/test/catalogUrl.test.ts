import { describe, expect, it } from 'vitest';
import {
  buildCatalogQuery,
  buildCatalogUrl,
  EMPTY_FILTERS,
  formatPriceFilterChip,
  normalizeAge,
  normalizePriceMax,
  normalizePriceMin,
  parseCatalogParams,
} from '@/lib/catalogUrl';

describe('catalogUrl', () => {
  it('parses defaults cleanly from empty params', () => {
    expect(parseCatalogParams(new URLSearchParams())).toEqual(EMPTY_FILTERS);
  });

  it('round-trips multi-sport, types, region, price, date, and pagination parameters', () => {
    const original = {
      ...EMPTY_FILTERS,
      q: 'полумарафон',
      types: ['EVENT' as const],
      regionId: '1',
      city: 'Минск',
      sportIds: [2, 5],
      format: 'RACE' as const,
      age: '25',
      priceMin: '10',
      priceMax: '80',
      dateFrom: '2026-06-01',
      dateTo: '2026-06-30',
      hasFreeSeats: true,
      sort: 'PRICE' as const,
      page: 2,
    };

    const params = buildCatalogQuery(original);
    expect(params.getAll('sportId')).toEqual(['2', '5']);
    expect(params.get('hasFreeSeats')).toBe('true');
    expect(parseCatalogParams(params)).toEqual(original);
  });

  it('ignores invalid types, formats, negative pages, and duplicate sports', () => {
    const parsed = parseCatalogParams(
      new URLSearchParams('type=HACK&type=TRAINER&format=BOGUS&sportId=3&sportId=3&sportId=-1&page=-5'),
    );
    expect(parsed.types).toEqual(['TRAINER']);
    expect(parsed.format).toBe('');
    expect(parsed.sportIds).toEqual([3]);
    expect(parsed.page).toBe(0);
  });

  it('normalizes zero or negative minimum price and age so 0–infinity filter chips never appear', () => {
    expect(normalizePriceMin('0')).toBe('');
    expect(normalizePriceMin('-10')).toBe('');
    expect(normalizePriceMin('25')).toBe('25');

    expect(normalizePriceMax('-1')).toBe('');
    expect(normalizePriceMax('0')).toBe('0');

    expect(normalizeAge('0')).toBe('');
    expect(normalizeAge('-5')).toBe('');
    expect(normalizeAge('125')).toBe('');
    expect(normalizeAge('18')).toBe('18');

    expect(formatPriceFilterChip('0', '', 'RU')).toBeNull();
    expect(formatPriceFilterChip('', '0', 'RU')).toBe('Бесплатно');
    expect(formatPriceFilterChip('', '0', 'EN')).toBe('Free only');
    expect(formatPriceFilterChip('20', '', 'RU')).toBe('от 20 BYN');
    expect(formatPriceFilterChip('', '50', 'EN')).toBe('up to 50 BYN');
    expect(formatPriceFilterChip('10', '50', 'RU')).toBe('10–50 BYN');
  });

  it('drops dateTo if it is earlier than dateFrom', () => {
    const qs = buildCatalogQuery({ dateFrom: '2026-06-15', dateTo: '2026-06-10' });
    expect(qs.get('dateFrom')).toBe('2026-06-15');
    expect(qs.get('dateTo')).toBeNull();
  });

  it('builds clean catalog URLs omitting default values', () => {
    expect(buildCatalogUrl({})).toBe('/catalog');
    const url = buildCatalogUrl({ q: 'бег', sportIds: [1, 3], sort: 'DATE' });
    expect(url).toContain('/catalog?');
    expect(url).toContain('sportId=1');
    expect(url).toContain('sportId=3');
    expect(url).toContain('sort=DATE');
    expect(url).not.toContain('regionId=');
  });
});
