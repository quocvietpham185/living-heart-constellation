import rawThemes from './themes.json';
import rawMemories from './memories.json';
import rawLetters from './letters.json';
import rawEasterEggs from './easterEggs.json';
import rawTetWishes from './tetWishes.json';
import { VI_DEMO_PRESET } from './presets/viPreset';
import { ALL_THEME_IDS } from '../shared/theme/themeResolver';
import type { LocaleCode } from '../shared/i18n/types';
import type {
  EasterEggItem,
  LetterItem,
  MemoryItem,
  TetEnvelopeItem,
  ThemesConfigFile,
} from './types';

export interface LoadedContentBundle {
  config: ThemesConfigFile;
  memories: MemoryItem[];
  christmasMemories: MemoryItem[];
  tetEnvelopes: TetEnvelopeItem[];
  letters: LetterItem[];
  easterEggs: EasterEggItem[];
}

export interface ContentValidationReport {
  valid: boolean;
  warnings: string[];
  errors: string[];
}

export type LetterUnlockStatus =
  | { unlocked: true; reason: null }
  | { unlocked: false; reason: string };

export function normalizeSecretToken(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '');
}

/**
 * Computes a `sha256:<hex>` digest for spoiler-free passcode/keyword locks in public GitHub repos.
 */
export async function computeSha256Token(rawInput: string): Promise<string> {
  const normalized = normalizeSecretToken(rawInput);
  if (!normalized || typeof crypto === 'undefined' || !crypto.subtle) {
    return normalized;
  }
  const encoded = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `sha256:${hex}`;
}

export function isSha256Token(value: string | null | undefined): boolean {
  return typeof value === 'string' && /^sha256:[0-9a-f]{64}$/i.test(value.trim());
}

/**
 * Matches a user-entered secret against an expected token that may be either plaintext
 * or a `sha256:<hex>` digest.
 */
export function matchSecretCandidate(
  expectedRaw: string | null | undefined,
  candidatePlain: string,
  candidateSha256?: string | null
): boolean {
  if (!expectedRaw) return false;
  const trimmed = expectedRaw.trim();
  if (isSha256Token(trimmed)) {
    return (
      typeof candidateSha256 === 'string' &&
      candidateSha256.toLowerCase() === trimmed.toLowerCase()
    );
  }
  const normalizedExpected = normalizeSecretToken(trimmed);
  const normalizedActual = normalizeSecretToken(candidatePlain);
  return normalizedExpected.length > 0 && normalizedExpected === normalizedActual;
}

/**
 * Evaluates whether a Love Letter / Time-Capsule is currently unlocked.
 * Supports plaintext OR `sha256:<hex>` keywords stored in `unlockedKeywords`.
 */
export function evaluateLetterUnlock(
  letter: LetterItem,
  context: {
    now?: Date;
    unlockedKeywords: ReadonlySet<string>;
    foundEasterEggCount: number;
    messages?: {
      invalidDate?: string;
      unsupported?: string;
    };
  }
): LetterUnlockStatus {
  const cond = letter.unlockCondition;

  if (cond.kind === 'open') {
    return { unlocked: true, reason: null };
  }

  if (cond.kind === 'date') {
    const now = context.now ?? new Date();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cond.unlockDate.trim());
    if (!match) {
      return {
        unlocked: false,
        reason: context.messages?.invalidDate ?? 'Invalid unlock date format.',
      };
    }
    const unlockUtc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    const nowUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    if (nowUtc >= unlockUtc) {
      return { unlocked: true, reason: null };
    }
    return { unlocked: false, reason: cond.hint };
  }

  if (cond.kind === 'keyword') {
    const expectedTrimmed = cond.keyword.trim();
    if (isSha256Token(expectedTrimmed)) {
      if (context.unlockedKeywords.has(expectedTrimmed.toLowerCase())) {
        return { unlocked: true, reason: null };
      }
      return { unlocked: false, reason: cond.hint };
    }
    const expected = normalizeSecretToken(expectedTrimmed);
    if (expected.length > 0 && context.unlockedKeywords.has(expected)) {
      return { unlocked: true, reason: null };
    }
    return { unlocked: false, reason: cond.hint };
  }

  if (cond.kind === 'easterEggs') {
    if (context.foundEasterEggCount >= cond.requiredCount) {
      return { unlocked: true, reason: null };
    }
    return {
      unlocked: false,
      reason: `${cond.hint} (${context.foundEasterEggCount}/${cond.requiredCount})`,
    };
  }

  return {
    unlocked: false,
    reason: context.messages?.unsupported ?? 'Unsupported unlock condition.',
  };
}

export function cloneContentBundle(bundle: LoadedContentBundle): LoadedContentBundle {
  return structuredClone(bundle);
}

export function finalizeContentBundle(bundle: LoadedContentBundle): LoadedContentBundle {
  const memories = bundle.memories.filter((item) => typeof item.id === 'string' && item.id.length > 0);
  const letters = bundle.letters.filter((item) => typeof item.id === 'string' && item.id.length > 0);
  const easterEggs = bundle.easterEggs.filter(
    (item) => typeof item.id === 'string' && item.id.length > 0
  );
  const tetEnvelopes = bundle.tetEnvelopes.filter(
    (item) => typeof item.id === 'string' && item.id.length > 0
  );

  // Backfill newly added theme presets and defaultStyle cleanly when loading legacy drafts/URLs
  const fallbackConfig = structuredClone(rawThemes) as unknown as ThemesConfigFile;
  const config: ThemesConfigFile = {
    profile: {
      ...fallbackConfig.profile,
      ...bundle.config.profile,
      defaultStyle: bundle.config.profile.defaultStyle ?? 'particles',
    },
    themes: {
      ...fallbackConfig.themes,
      ...bundle.config.themes,
    },
  };
  for (const tid of ALL_THEME_IDS) {
    if (!config.themes[tid]) {
      config.themes[tid] = fallbackConfig.themes[tid];
    }
  }

  return {
    config,
    memories,
    christmasMemories: memories.filter((m) => m.hangOnChristmasTree),
    tetEnvelopes,
    letters,
    easterEggs,
  };
}

export function loadDefaultContentBundle(locale: LocaleCode = 'en'): LoadedContentBundle {
  if (locale === 'vi') {
    return finalizeContentBundle(cloneContentBundle(VI_DEMO_PRESET));
  }

  const config = structuredClone(rawThemes) as unknown as ThemesConfigFile;
  const memories = structuredClone(rawMemories) as unknown as MemoryItem[];
  const letters = structuredClone(rawLetters) as unknown as LetterItem[];
  const easterEggs = structuredClone(rawEasterEggs) as unknown as EasterEggItem[];
  const tetEnvelopes = structuredClone(rawTetWishes) as unknown as TetEnvelopeItem[];

  return finalizeContentBundle({
    config,
    memories,
    christmasMemories: [],
    tetEnvelopes,
    letters,
    easterEggs,
  });
}

export function loadContentBundle(locale: LocaleCode = 'en'): LoadedContentBundle {
  return loadDefaultContentBundle(locale);
}

/**
 * Validates custom JSON/Studio bundles before export or preview so beginners catch typos early.
 */
export function validateContentBundle(bundle: LoadedContentBundle): ContentValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!bundle.config?.profile?.coupleTitle?.trim()) {
    errors.push('profile.coupleTitle must not be empty.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(bundle.config?.profile?.anniversaryStartDate ?? '')) {
    warnings.push('profile.anniversaryStartDate should use YYYY-MM-DD format.');
  }

  const requiredThemes = ['default', 'christmas', 'tet', 'birthday', 'anniversary'] as const;
  for (const tid of requiredThemes) {
    if (!bundle.config?.themes?.[tid]) {
      errors.push(`Missing theme configuration for "${tid}".`);
    }
  }

  if (bundle.memories.length === 0) {
    warnings.push('memories list is empty — Timeline and Gallery will have no chapters.');
  }

  const memIds = new Set<string>();
  for (const mem of bundle.memories) {
    if (memIds.has(mem.id)) {
      errors.push(`Duplicate memory id "${mem.id}".`);
    }
    memIds.add(mem.id);
  }

  if (bundle.christmasMemories.length === 0 && bundle.memories.length > 0) {
    warnings.push('No memory has hangOnChristmasTree=true — Christmas tree will have 0 Polaroids.');
  }

  for (const letter of bundle.letters) {
    if (
      letter.unlockCondition.kind === 'date' &&
      !/^\d{4}-\d{2}-\d{2}$/.test(letter.unlockCondition.unlockDate)
    ) {
      errors.push(`Letter "${letter.id}" has invalid unlockDate (expected YYYY-MM-DD).`);
    }
  }

  return {
    valid: errors.length === 0,
    warnings,
    errors,
  };
}
