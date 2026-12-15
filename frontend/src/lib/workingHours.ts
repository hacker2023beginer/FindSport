export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface ScheduleRow {
  days: DayIndex[];
  from: string;
  to: string;
}

export type WorkingHoursMode = 'schedule' | 'by_appointment' | 'daily_24_7' | 'custom';

export interface WorkingHoursValue {
  mode: WorkingHoursMode;
  rows: ScheduleRow[];
  customRu: string;
  customEn: string;
}

export const DAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;
export const DAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const DEFAULT_SCHEDULE_ROW: ScheduleRow = {
  days: [0, 1, 2, 3, 4],
  from: '09:00',
  to: '21:00',
};

export const TIME_OPTIONS: string[] = (() => {
  const out: string[] = [];
  for (let h = 6; h <= 23; h++) {
    const hh = String(h).padStart(2, '0');
    out.push(`${hh}:00`, `${hh}:30`);
  }
  out.push('24:00');
  return out;
})();

function formatDayGroup(days: DayIndex[], names: readonly string[], dailyWord: string): string {
  const unique = Array.from(new Set(days)).sort((a, b) => a - b);
  if (unique.length === 0) return '';
  if (unique.length === 7) return dailyWord;

  const segments: string[] = [];
  let start = unique[0];
  let end = unique[0];

  for (let i = 1; i < unique.length; i++) {
    if (unique[i] === end + 1) {
      end = unique[i];
    } else {
      segments.push(start === end ? names[start] : `${names[start]}–${names[end]}`);
      start = unique[i];
      end = unique[i];
    }
  }
  segments.push(start === end ? names[start] : `${names[start]}–${names[end]}`);
  return segments.join(', ');
}

/**
 * Generates deterministic RU and EN working-hours strings from structured schedule controls.
 * Avoids asking users to type manual English translations for standard schedules.
 */
export function formatWorkingHours(val: WorkingHoursValue): { ru: string; en: string } {
  if (val.mode === 'by_appointment') {
    return { ru: 'По предварительной записи', en: 'By appointment' };
  }
  if (val.mode === 'daily_24_7') {
    return { ru: 'Круглосуточно, ежедневно', en: '24/7, daily' };
  }
  if (val.mode === 'custom') {
    return { ru: val.customRu.trim(), en: val.customEn.trim() };
  }

  const validRows = val.rows.filter((r) => r.days.length > 0 && r.from && r.to);
  if (validRows.length === 0) {
    return { ru: '', en: '' };
  }

  const ruParts = validRows.map((r) => `${formatDayGroup(r.days, DAYS_RU, 'Ежедневно')} ${r.from}–${r.to}`);
  const enParts = validRows.map((r) => `${formatDayGroup(r.days, DAYS_EN, 'Daily')} ${r.from}–${r.to}`);

  return {
    ru: ruParts.join(', '),
    en: enParts.join(', '),
  };
}

const DAY_LOOKUP_RU = new Map<string, DayIndex>(
  DAYS_RU.map((name, idx) => [name.toLowerCase(), idx as DayIndex]),
);

function parseDaySegmentRu(raw: string): DayIndex[] | null {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'ежедневно') {
    return [0, 1, 2, 3, 4, 5, 6];
  }
  const parts = cleaned.split(/\s*,\s*/);
  const days = new Set<DayIndex>();
  for (const part of parts) {
    const rangeMatch = part.match(/^([а-яё]+)\s*[–—-]\s*([а-яё]+)$/i);
    if (rangeMatch) {
      const start = DAY_LOOKUP_RU.get(rangeMatch[1]);
      const end = DAY_LOOKUP_RU.get(rangeMatch[2]);
      if (start === undefined || end === undefined || start > end) return null;
      for (let d = start; d <= end; d++) days.add(d as DayIndex);
    } else {
      const single = DAY_LOOKUP_RU.get(part);
      if (single === undefined) return null;
      days.add(single);
    }
  }
  return days.size > 0 ? Array.from(days).sort((a, b) => a - b) : null;
}

/**
 * Parses an existing working-hours string back into the structured editor model when editing,
 * falling back cleanly to custom mode for legacy free-text entries.
 */
export function parseWorkingHours(ru: string, en = ''): WorkingHoursValue {
  const trimmed = ru.trim();
  if (!trimmed) {
    return {
      mode: 'schedule',
      rows: [{ ...DEFAULT_SCHEDULE_ROW }],
      customRu: '',
      customEn: '',
    };
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'по предварительной записи' || lower === 'по записи') {
    return { mode: 'by_appointment', rows: [{ ...DEFAULT_SCHEDULE_ROW }], customRu: '', customEn: '' };
  }
  if (lower.startsWith('круглосуточно')) {
    return { mode: 'daily_24_7', rows: [{ ...DEFAULT_SCHEDULE_ROW }], customRu: '', customEn: '' };
  }

  // Split blocks that end with HH:MM-HH:MM separated by commas/semicolons
  const rowMatches: ScheduleRow[] = [];
  const blockPattern = /([^,;]+?(?:\s*,\s*[а-яё]+)*)\s+(\d{2}:\d{2})\s*[–—-]\s*(\d{2}:\d{2})/gi;
  let match: RegExpExecArray | null;
  let consumed = '';

  while ((match = blockPattern.exec(trimmed)) !== null) {
    const days = parseDaySegmentRu(match[1]);
    if (!days) {
      rowMatches.length = 0;
      break;
    }
    rowMatches.push({ days, from: match[2], to: match[3] });
    consumed += match[0];
  }

  const normalizedOriginal = trimmed.replace(/[,\s;]+/g, '');
  const normalizedConsumed = consumed.replace(/[,\s;]+/g, '');
  if (rowMatches.length > 0 && normalizedOriginal.length === normalizedConsumed.length) {
    return {
      mode: 'schedule',
      rows: rowMatches.slice(0, 3),
      customRu: '',
      customEn: '',
    };
  }

  return {
    mode: 'custom',
    rows: [{ ...DEFAULT_SCHEDULE_ROW }],
    customRu: trimmed,
    customEn: en.trim(),
  };
}
