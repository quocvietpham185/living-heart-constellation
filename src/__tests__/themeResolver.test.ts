import { describe, expect, it } from 'vitest';
import {
  calculateDaysTogether,
  DEFAULT_THEME_SCHEDULE,
  isDateInWindow,
  parseThemeOverride,
  parseVisualStyle,
  resolveActiveTheme,
  resolveActiveVisualStyle,
} from '../shared/theme/themeResolver';

describe('Seasonal Theme Resolver', () => {
  it('auto-detects Christmas, Birthday, Anniversary, and Default by date', () => {
    const xmas = resolveActiveTheme({
      now: new Date('2026-12-24T12:00:00Z'),
      schedule: DEFAULT_THEME_SCHEDULE,
    });
    expect(xmas).toEqual({ theme: 'christmas', source: 'auto-date' });

    const tet = resolveActiveTheme({
      now: new Date('2026-01-29T12:00:00Z'),
      schedule: DEFAULT_THEME_SCHEDULE,
    });
    expect(tet).toEqual({ theme: 'tet', source: 'auto-date' });

    const bday = resolveActiveTheme({
      now: new Date('2026-08-18T12:00:00Z'),
      schedule: DEFAULT_THEME_SCHEDULE,
    });
    expect(bday).toEqual({ theme: 'birthday', source: 'auto-date' });

    const anni = resolveActiveTheme({
      now: new Date('2026-02-14T12:00:00Z'),
      schedule: DEFAULT_THEME_SCHEDULE,
    });
    expect(anni).toEqual({ theme: 'anniversary', source: 'auto-date' });

    const normal = resolveActiveTheme({
      now: new Date('2026-05-10T12:00:00Z'),
      schedule: DEFAULT_THEME_SCHEDULE,
    });
    expect(normal).toEqual({ theme: 'default', source: 'default' });
  });

  it('honors valid query overrides and ignores garbage query strings', () => {
    expect(parseThemeOverride('xmas')).toBe('christmas');
    expect(parseThemeOverride('NOEL')).toBe('christmas');
    expect(parseThemeOverride('xuan')).toBe('tet');
    expect(parseThemeOverride('lunar')).toBe('tet');
    expect(parseThemeOverride('unknown-value')).toBeNull();

    const forced = resolveActiveTheme({
      now: new Date('2026-05-10T12:00:00Z'),
      queryParam: 'christmas',
    });
    expect(forced).toEqual({ theme: 'christmas', source: 'override' });

    const fallback = resolveActiveTheme({
      now: new Date('2026-12-24T12:00:00Z'),
      queryParam: 'invalid-theme',
    });
    expect(fallback).toEqual({ theme: 'christmas', source: 'auto-date' });
  });

  it('handles date windows crossing New Year boundary', () => {
    const newYearWindow = { startMonth: 12, startDay: 28, endMonth: 1, endDay: 3 };
    expect(isDateInWindow(12, 31, newYearWindow)).toBe(true);
    expect(isDateInWindow(1, 2, newYearWindow)).toBe(true);
    expect(isDateInWindow(1, 10, newYearWindow)).toBe(false);
  });

  it('calculates non-negative days together accurately', () => {
    expect(calculateDaysTogether('2024-02-14', new Date('2024-02-24T08:00:00Z'))).toBe(10);
    expect(calculateDaysTogether('2030-01-01', new Date('2026-12-04T08:00:00Z'))).toBe(0);
    expect(calculateDaysTogether('bad-date', new Date('2026-12-04T08:00:00Z'))).toBe(0);
  });

  it('resolves newly added 3D templates and visual style presets cleanly', () => {
    expect(parseThemeOverride('rose')).toBe('rose');
    expect(parseThemeOverride('valentine')).toBe('rose');
    expect(parseThemeOverride('sakura')).toBe('sakura');
    expect(parseThemeOverride('crane')).toBe('sakura');
    expect(parseThemeOverride('carousel')).toBe('musicbox');

    expect(parseVisualStyle('origami')).toBe('origami');
    expect(parseVisualStyle('glass')).toBe('crystal');
    expect(parseVisualStyle('neon')).toBe('particles');
    expect(parseVisualStyle('cyber')).toBe('hologram');
    expect(parseVisualStyle('ceramic')).toBe('sculpture');
    expect(parseVisualStyle('bogus')).toBeNull();

    expect(
      resolveActiveVisualStyle({
        queryParam: 'origami',
        storedStyle: 'particles',
        defaultStyle: 'sculpture',
      })
    ).toBe('origami');
    expect(resolveActiveVisualStyle({})).toBe('particles');
  });
});
