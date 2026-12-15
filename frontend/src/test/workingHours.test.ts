import { describe, expect, it } from 'vitest';
import { formatWorkingHours, parseWorkingHours } from '@/lib/workingHours';

describe('workingHours', () => {
  it('formats standard weekday and weekend schedules into RU and EN automatically', () => {
    const out = formatWorkingHours({
      mode: 'schedule',
      rows: [
        { days: [0, 1, 2, 3, 4], from: '09:00', to: '21:00' },
        { days: [5, 6], from: '10:00', to: '18:00' },
      ],
      customRu: '',
      customEn: '',
    });

    expect(out.ru).toBe('Пн–Пт 09:00–21:00, Сб–Вс 10:00–18:00');
    expect(out.en).toBe('Mon–Fri 09:00–21:00, Sat–Sun 10:00–18:00');

    const parsed = parseWorkingHours(out.ru);
    expect(parsed.mode).toBe('schedule');
    expect(parsed.rows).toEqual([
      { days: [0, 1, 2, 3, 4], from: '09:00', to: '21:00' },
      { days: [5, 6], from: '10:00', to: '18:00' },
    ]);
  });

  it('handles daily, by_appointment, 24/7, and custom fallback modes cleanly', () => {
    expect(formatWorkingHours({ mode: 'by_appointment', rows: [], customRu: '', customEn: '' })).toEqual({
      ru: 'По предварительной записи',
      en: 'By appointment',
    });
    expect(parseWorkingHours('По предварительной записи').mode).toBe('by_appointment');

    expect(formatWorkingHours({ mode: 'daily_24_7', rows: [], customRu: '', customEn: '' })).toEqual({
      ru: 'Круглосуточно, ежедневно',
      en: '24/7, daily',
    });
    expect(parseWorkingHours('Круглосуточно, ежедневно').mode).toBe('daily_24_7');

    const daily = formatWorkingHours({
      mode: 'schedule',
      rows: [{ days: [0, 1, 2, 3, 4, 5, 6], from: '08:00', to: '22:00' }],
      customRu: '',
      customEn: '',
    });
    expect(daily).toEqual({ ru: 'Ежедневно 08:00–22:00', en: 'Daily 08:00–22:00' });
    expect(parseWorkingHours(daily.ru).rows[0].days).toEqual([0, 1, 2, 3, 4, 5, 6]);

    const legacy = parseWorkingHours('По нечетным дням по согласованию', 'Odd days on request');
    expect(legacy.mode).toBe('custom');
    expect(legacy.customRu).toBe('По нечетным дням по согласованию');
    expect(legacy.customEn).toBe('Odd days on request');
  });
});
