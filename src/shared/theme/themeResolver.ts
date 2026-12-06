export type SeasonalThemeId =
  | 'default'
  | 'christmas'
  | 'tet'
  | 'birthday'
  | 'anniversary'
  | 'rose'
  | 'sakura'
  | 'musicbox';

export type VisualStyleId = 'particles' | 'hologram' | 'sculpture' | 'crystal' | 'origami';

export const ALL_THEME_IDS: readonly SeasonalThemeId[] = [
  'default',
  'christmas',
  'tet',
  'birthday',
  'anniversary',
  'rose',
  'sakura',
  'musicbox',
] as const;

export const ALL_VISUAL_STYLES: readonly VisualStyleId[] = [
  'particles',
  'hologram',
  'sculpture',
  'crystal',
  'origami',
] as const;

export interface DateWindowRule {
  /** 1-12 */
  startMonth: number;
  /** 1-31 */
  startDay: number;
  /** 1-12 */
  endMonth: number;
  /** 1-31 */
  endDay: number;
}

export interface SeasonalThemeSchedule {
  christmas: DateWindowRule;
  tet: DateWindowRule;
  birthday: DateWindowRule;
  anniversary: DateWindowRule;
}

export const DEFAULT_THEME_SCHEDULE: SeasonalThemeSchedule = {
  christmas: { startMonth: 12, startDay: 15, endMonth: 12, endDay: 27 },
  tet: { startMonth: 1, startDay: 20, endMonth: 2, endDay: 8 },
  birthday: { startMonth: 8, startDay: 15, endMonth: 8, endDay: 21 },
  anniversary: { startMonth: 2, startDay: 12, endMonth: 2, endDay: 16 },
};

const VALID_THEME_IDS: ReadonlySet<string> = new Set(ALL_THEME_IDS);
const VALID_VISUAL_STYLES: ReadonlySet<string> = new Set(ALL_VISUAL_STYLES);

export function parseVisualStyle(raw: string | null | undefined): VisualStyleId | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'neon' || normalized === 'dots' || normalized === 'stardust') return 'particles';
  if (normalized === 'cyber' || normalized === 'wireframe' || normalized === 'holo' || normalized === 'neon3d') {
    return 'hologram';
  }
  if (normalized === 'ceramic' || normalized === 'craft' || normalized === '3d') return 'sculpture';
  if (normalized === 'paper' || normalized === 'lowpoly' || normalized === 'low-poly') return 'origami';
  if (normalized === 'glass' || normalized === 'gem' || normalized === 'prism') return 'crystal';
  return VALID_VISUAL_STYLES.has(normalized) ? (normalized as VisualStyleId) : null;
}

export function resolveActiveVisualStyle(options: {
  queryParam?: string | null;
  storedStyle?: string | null;
  defaultStyle?: VisualStyleId;
}): VisualStyleId {
  return (
    parseVisualStyle(options.queryParam) ??
    parseVisualStyle(options.storedStyle) ??
    parseVisualStyle(options.defaultStyle) ??
    'particles'
  );
}

export function parseThemeOverride(raw: string | null | undefined): SeasonalThemeId | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'xmas' || normalized === 'noel') return 'christmas';
  if (normalized === 'lunar' || normalized === 'xuan' || normalized === 'newyear') return 'tet';
  if (normalized === 'bday') return 'birthday';
  if (normalized === 'anni') return 'anniversary';
  if (normalized === 'heart') return 'default';
  if (normalized === 'flower' || normalized === 'valentine') return 'rose';
  if (normalized === 'cherry' || normalized === 'crane' || normalized === 'bridge') return 'sakura';
  if (normalized === 'carousel' || normalized === 'box') return 'musicbox';
  return VALID_THEME_IDS.has(normalized) ? (normalized as SeasonalThemeId) : null;
}

function toMonthDayKey(month: number, day: number): number {
  return month * 100 + day;
}

export function isDateInWindow(month: number, day: number, rule: DateWindowRule): boolean {
  const current = toMonthDayKey(month, day);
  const start = toMonthDayKey(rule.startMonth, rule.startDay);
  const end = toMonthDayKey(rule.endMonth, rule.endDay);

  if (start <= end) {
    return current >= start && current <= end;
  }
  return current >= start || current <= end;
}

export function resolveTimeZone(configured?: string): string {
  if (!configured || configured.trim().toLowerCase() === 'auto') {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }
  return configured;
}

export function getCalendarPartsInTimeZone(
  date: Date,
  timeZone = 'auto'
): { year: number; month: number; day: number } {
  const tz = resolveTimeZone(timeZone);
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(date);
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? date.getFullYear());
    const month = Number(parts.find((p) => p.type === 'month')?.value ?? date.getMonth() + 1);
    const day = Number(parts.find((p) => p.type === 'day')?.value ?? date.getDate());
    return { year, month, day };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
    };
  }
}

export function resolveActiveTheme(options: {
  now?: Date;
  timeZone?: string;
  defaultTheme?: SeasonalThemeId | 'auto';
  queryParam?: string | null;
  schedule?: SeasonalThemeSchedule;
}): { theme: SeasonalThemeId; source: 'override' | 'auto-date' | 'default' } {
  const override = parseThemeOverride(options.queryParam);
  if (override !== null) {
    return { theme: override, source: 'override' };
  }

  if (options.defaultTheme && options.defaultTheme !== 'auto') {
    return { theme: options.defaultTheme, source: 'default' };
  }

  const now = options.now ?? new Date();
  const { month, day } = getCalendarPartsInTimeZone(now, options.timeZone ?? 'auto');
  const schedule = options.schedule ?? DEFAULT_THEME_SCHEDULE;

  if (isDateInWindow(month, day, schedule.birthday)) {
    return { theme: 'birthday', source: 'auto-date' };
  }
  if (isDateInWindow(month, day, schedule.anniversary)) {
    return { theme: 'anniversary', source: 'auto-date' };
  }
  if (isDateInWindow(month, day, schedule.tet)) {
    return { theme: 'tet', source: 'auto-date' };
  }
  if (isDateInWindow(month, day, schedule.christmas)) {
    return { theme: 'christmas', source: 'auto-date' };
  }
  return { theme: 'default', source: 'default' };
}

export function calculateDaysTogether(startIsoDate: string, now = new Date()): number {
  const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startIsoDate.trim());
  if (!parsed) return 0;
  const startUtc = Date.UTC(Number(parsed[1]), Number(parsed[2]) - 1, Number(parsed[3]));
  const nowUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.floor((nowUtc - startUtc) / 86_400_000);
  return Math.max(0, diffDays);
}
