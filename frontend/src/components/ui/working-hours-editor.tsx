import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, Plus, Trash2 } from 'lucide-react';
import type { Language } from '@/types/api';
import { cn } from '@/lib/utils';
import {
  DAYS_EN,
  DAYS_RU,
  DEFAULT_SCHEDULE_ROW,
  formatWorkingHours,
  parseWorkingHours,
  TIME_OPTIONS,
  type DayIndex,
  type WorkingHoursValue,
} from '@/lib/workingHours';
import { Combobox } from '@/components/ui/combobox';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

interface WorkingHoursEditorProps {
  ru: string;
  en: string;
  lang: Language;
  onChange: (next: { ru: string; en: string }) => void;
}

const TIME_COMBOBOX_OPTIONS = TIME_OPTIONS.map((tm) => ({ value: tm, label: tm }));

/**
 * Visual weekday + time-range picker that automatically formats deterministic RU and EN
 * working-hours strings so providers never have to translate schedules manually.
 */
export function WorkingHoursEditor({ ru, en, lang, onChange }: WorkingHoursEditorProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<WorkingHoursValue>(() => parseWorkingHours(ru, en));

  useEffect(() => {
    const formatted = formatWorkingHours(state);
    if (formatted.ru !== ru || (state.mode !== 'custom' && formatted.en !== en)) {
      setState(parseWorkingHours(ru, en));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ru, en]);

  const commit = (next: WorkingHoursValue) => {
    setState(next);
    onChange(formatWorkingHours(next));
  };

  const applyPreset = (preset: 'weekdays' | 'monSat' | 'daily' | '24_7' | 'appointment' | 'custom') => {
    if (preset === 'weekdays') {
      commit({ mode: 'schedule', rows: [{ days: [0, 1, 2, 3, 4], from: '09:00', to: '21:00' }], customRu: '', customEn: '' });
    } else if (preset === 'monSat') {
      commit({ mode: 'schedule', rows: [{ days: [0, 1, 2, 3, 4, 5], from: '09:00', to: '20:00' }], customRu: '', customEn: '' });
    } else if (preset === 'daily') {
      commit({ mode: 'schedule', rows: [{ days: [0, 1, 2, 3, 4, 5, 6], from: '08:00', to: '22:00' }], customRu: '', customEn: '' });
    } else if (preset === '24_7') {
      commit({ ...state, mode: 'daily_24_7' });
    } else if (preset === 'appointment') {
      commit({ ...state, mode: 'by_appointment' });
    } else {
      const currentFormatted = formatWorkingHours(state);
      commit({
        mode: 'custom',
        rows: state.rows.length ? state.rows : [{ ...DEFAULT_SCHEDULE_ROW }],
        customRu: state.customRu || currentFormatted.ru,
        customEn: state.customEn || currentFormatted.en,
      });
    }
  };

  const toggleDay = (rowIdx: number, day: DayIndex) => {
    const nextRows = state.rows.map((row, idx) => {
      if (idx !== rowIdx) return row;
      const exists = row.days.includes(day);
      const nextDays = exists ? row.days.filter((d) => d !== day) : [...row.days, day].sort((a, b) => a - b);
      return { ...row, days: nextDays };
    });
    commit({ ...state, mode: 'schedule', rows: nextRows });
  };

  const updateRowTime = (rowIdx: number, field: 'from' | 'to', value: string) => {
    const nextRows = state.rows.map((row, idx) => (idx === rowIdx ? { ...row, [field]: value } : row));
    commit({ ...state, mode: 'schedule', rows: nextRows });
  };

  const addInterval = () => {
    if (state.rows.length >= 3) return;
    const used = new Set(state.rows.flatMap((r) => r.days));
    const remaining = ([5, 6, 0, 1, 2, 3, 4] as DayIndex[]).filter((d) => !used.has(d));
    const defaultDays: DayIndex[] = remaining.length > 0 ? remaining.slice(0, 2).sort((a, b) => a - b) : [5, 6];
    commit({
      ...state,
      mode: 'schedule',
      rows: [...state.rows, { days: defaultDays, from: '10:00', to: '18:00' }],
    });
  };

  const removeRow = (rowIdx: number) => {
    if (state.rows.length <= 1) return;
    commit({ ...state, rows: state.rows.filter((_, idx) => idx !== rowIdx) });
  };

  const dayLabels = lang === 'EN' ? DAYS_EN : DAYS_RU;
  const preview = formatWorkingHours(state);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label required className="mb-0 flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-emerald-600" />
          {t('provider.workingHours')}
        </Label>
        {preview.ru && (
          <span className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700">
            {lang === 'EN' ? preview.en || preview.ru : preview.ru}
          </span>
        )}
      </div>

      {/* Quick presets */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => applyPreset('weekdays')}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-emerald-400 hover:text-emerald-800 cursor-pointer"
        >
          {t('workingHours.presetWeekdays')}
        </button>
        <button
          type="button"
          onClick={() => applyPreset('monSat')}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-emerald-400 hover:text-emerald-800 cursor-pointer"
        >
          {t('workingHours.presetMonSat')}
        </button>
        <button
          type="button"
          onClick={() => applyPreset('daily')}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-emerald-400 hover:text-emerald-800 cursor-pointer"
        >
          {t('workingHours.presetDaily')}
        </button>
        <button
          type="button"
          onClick={() => applyPreset('24_7')}
          className={cn(
            'rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer',
            state.mode === 'daily_24_7'
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400',
          )}
        >
          {t('workingHours.preset247')}
        </button>
        <button
          type="button"
          onClick={() => applyPreset('appointment')}
          className={cn(
            'rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer',
            state.mode === 'by_appointment'
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400',
          )}
        >
          {t('workingHours.presetAppointment')}
        </button>
        <button
          type="button"
          onClick={() => applyPreset('custom')}
          className={cn(
            'rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer',
            state.mode === 'custom'
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400',
          )}
        >
          {t('workingHours.presetCustom')}
        </button>
      </div>

      {state.mode === 'schedule' && (
        <div className="space-y-2.5">
          {state.rows.map((row, rowIdx) => (
            <div
              key={rowIdx}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3"
            >
              <div className="flex flex-wrap gap-1">
                {dayLabels.map((label, dayNum) => {
                  const day = dayNum as DayIndex;
                  const active = row.days.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(rowIdx, day)}
                      aria-pressed={active}
                      className={cn(
                        'h-8 min-w-[2.15rem] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer',
                        active
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="w-24">
                  <Combobox
                    value={row.from}
                    onChange={(v) => updateRowTime(rowIdx, 'from', v)}
                    options={TIME_COMBOBOX_OPTIONS}
                    searchable={false}
                    ariaLabel={t('workingHours.from')}
                  />
                </div>
                <span className="text-slate-400 text-xs">—</span>
                <div className="w-24">
                  <Combobox
                    value={row.to}
                    onChange={(v) => updateRowTime(rowIdx, 'to', v)}
                    options={TIME_COMBOBOX_OPTIONS}
                    searchable={false}
                    ariaLabel={t('workingHours.to')}
                  />
                </div>
                {state.rows.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeRow(rowIdx)}
                    aria-label={t('common.delete')}
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                )}
              </div>
            </div>
          ))}

          {state.rows.length < 3 && (
            <Button type="button" variant="outline" size="sm" onClick={addInterval}>
              <Plus className="h-3.5 w-3.5" />
              {t('workingHours.addInterval')}
            </Button>
          )}
        </div>
      )}

      {state.mode === 'custom' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-3">
          <div>
            <Label required className="text-xs">
              {t('provider.workingHours')}
            </Label>
            <Input
              required
              value={state.customRu}
              onChange={(e) => commit({ ...state, customRu: e.target.value })}
              placeholder={t('workingHours.customPlaceholderRu')}
            />
          </div>
          <div>
            <Label className="text-xs">
              {t('provider.workingHours')} (EN, {t('common.optional')})
            </Label>
            <Input
              value={state.customEn}
              onChange={(e) => commit({ ...state, customEn: e.target.value })}
              placeholder="Mon–Fri by season schedule"
            />
          </div>
        </div>
      )}

      {/* Hidden input keeps native HTML form validation consistent when no schedule is selected */}
      <input
        tabIndex={-1}
        aria-hidden="true"
        required
        value={preview.ru}
        onChange={() => {}}
        className="sr-only"
      />
    </div>
  );
}
