export interface SkillLevelPreset {
  key: string;
  ru: string;
  en: string;
}

export const SKILL_LEVEL_PRESETS: SkillLevelPreset[] = [
  { key: 'ANY', ru: 'Любой уровень', en: 'Any level' },
  { key: 'BEGINNER', ru: 'Начинающий', en: 'Beginner' },
  { key: 'INTERMEDIATE', ru: 'Средний', en: 'Intermediate' },
  { key: 'ADVANCED', ru: 'Продвинутый', en: 'Advanced' },
  { key: 'PRO', ru: 'Профессиональный', en: 'Professional' },
];

/**
 * Matches a Russian or English skill-level value against deterministic presets
 * so standard selections automatically supply both RU and EN values.
 */
export function resolveSkillPreset(ru: string): SkillLevelPreset | null {
  const norm = ru.trim().toLowerCase();
  if (!norm) return null;
  return SKILL_LEVEL_PRESETS.find((p) => p.ru.toLowerCase() === norm || p.en.toLowerCase() === norm) ?? null;
}

export function applySkillLevelChoice(value: string): { ru: string; en: string } {
  const trimmed = value.trim();
  if (!trimmed) return { ru: '', en: '' };
  const preset = SKILL_LEVEL_PRESETS.find((p) => p.ru === trimmed || p.key === trimmed || p.en === trimmed);
  if (preset) {
    return { ru: preset.ru, en: preset.en };
  }
  return { ru: trimmed, en: '' };
}
