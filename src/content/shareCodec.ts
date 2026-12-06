import LZString from 'lz-string';
import type { LocaleCode } from '../shared/i18n/types';
import {
  ALL_THEME_IDS,
  parseVisualStyle,
  type SeasonalThemeId,
  type VisualStyleId,
} from '../shared/theme/themeResolver';
import type { ColorMode } from '../state/experienceStore';
import {
  cloneContentBundle,
  finalizeContentBundle,
  loadDefaultContentBundle,
  type LoadedContentBundle,
} from './contentLoader';
import type { ArtworkTheme, LetterItem, MemoryItem, TetEnvelopeItem } from './types';

export const GIFT_HASH_PREFIX = '#gift=';
export const MAX_SAFE_URL_LENGTH = 16_000;

export interface CompactMemoryShare {
  i: string;
  t: string;
  d: string;
  l: string;
  c: string;
  s: string;
  a: ArtworkTheme;
  x: boolean;
  u?: string | null;
  vt?: string | null;
}

export interface ShareableGiftPayload {
  v: 1;
  lang: LocaleCode;
  cm: ColorMode;
  th: SeasonalThemeId | 'auto';
  vs?: VisualStyleId;
  p: {
    ct: string;
    nn: string;
    sd: string;
    eg: string;
    es: string;
    ew: string;
    pc?: string | null;
    ph?: string | null;
    pb?: boolean;
    cl?: string[];
    cr?: string[];
    eb?: string;
  };
  tc?: Partial<
    Record<
      SeasonalThemeId,
      {
        core: string;
        shell: string;
        accent: string;
        tagline: string;
        whispers: string[];
      }
    >
  >;
  m?: CompactMemoryShare[];
  lt?: Array<{
    i: string;
    t: string;
    sub: string;
    dl: string;
    sc: string;
    b: string[];
    sig: string;
    uc: LetterItem['unlockCondition'];
  }>;
  tw?: Array<{
    i: string;
    c: string;
    t: string;
    w: string;
    vo: string;
    ln: string;
  }>;
}

export interface ShareEncodeResult {
  hash: string;
  fullUrl: string;
  urlLength: number;
  skippedEmbeddedMediaCount: number;
  exceedsRecommendedLength: boolean;
}

function isEmbeddablePublicImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  // Data URLs (base64 camera photos) cannot fit into a shareable URL; external https URLs can.
  return !url.startsWith('data:');
}

export function bundleToSharePayload(
  bundle: LoadedContentBundle,
  options: { lang: LocaleCode; colorMode: ColorMode }
): { payload: ShareableGiftPayload; skippedEmbeddedMediaCount: number } {
  let skippedEmbeddedMediaCount = 0;

  const memories: CompactMemoryShare[] = bundle.memories.map((m) => {
    const keepUrl = isEmbeddablePublicImageUrl(m.imageUrl);
    if (m.imageUrl && !keepUrl) {
      skippedEmbeddedMediaCount += 1;
    }
    return {
      i: m.id,
      t: m.title,
      d: m.date,
      l: m.location,
      c: m.caption,
      s: m.story,
      a: m.artworkTheme,
      x: m.hangOnChristmasTree,
      ...(keepUrl && m.imageUrl ? { u: m.imageUrl } : {}),
      ...(m.voiceTranscript ? { vt: m.voiceTranscript } : {}),
    };
  });

  const tc: ShareableGiftPayload['tc'] = {};
  for (const tid of ALL_THEME_IDS) {
    const tv = bundle.config.themes[tid];
    if (tv) {
      tc[tid] = {
        core: tv.colors.core,
        shell: tv.colors.shell,
        accent: tv.colors.accent,
        tagline: tv.tagline,
        whispers: tv.whispers,
      };
    }
  }

  const p = bundle.config.profile;

  const payload: ShareableGiftPayload = {
    v: 1,
    lang: options.lang,
    cm: options.colorMode,
    th: p.defaultTheme ?? 'auto',
    vs: p.defaultStyle ?? 'particles',
    p: {
      ct: p.coupleTitle,
      nn: p.partnerNickname,
      sd: p.anniversaryStartDate,
      eg: p.entryGreeting,
      es: p.entrySubtext,
      ew: p.entryWhisper,
      pc: p.passcode,
      ph: p.passcodeHint,
      pb: p.showPoweredBy,
      cl: p.tetCoupletLeft,
      cr: p.tetCoupletRight,
      eb: p.tetEnvelopeBanner,
    },
    tc,
    m: memories,
    lt: bundle.letters.map((l) => ({
      i: l.id,
      t: l.title,
      sub: l.subtitle,
      dl: l.dateLabel,
      sc: l.sealColor,
      b: l.body,
      sig: l.signature,
      uc: l.unlockCondition,
    })),
    tw: bundle.tetEnvelopes.map((w) => ({
      i: w.id,
      c: w.calligraphy,
      t: w.title,
      w: w.wish,
      vo: w.voucher,
      ln: w.luckyNumber,
    })),
  };

  return { payload, skippedEmbeddedMediaCount };
}

export function encodeBundleToShareUrl(
  bundle: LoadedContentBundle,
  options: { lang: LocaleCode; colorMode: ColorMode; baseOriginUrl?: string }
): ShareEncodeResult {
  const { payload, skippedEmbeddedMediaCount } = bundleToSharePayload(bundle, options);
  const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(payload));
  const hash = `${GIFT_HASH_PREFIX}${compressed}`;
  const origin =
    options.baseOriginUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL ?? '/'}`
      : 'https://example.com/');
  const normalizedBase = origin.endsWith('/') ? origin : `${origin}/`;
  const fullUrl = `${normalizedBase}${hash}`;

  return {
    hash,
    fullUrl,
    urlLength: fullUrl.length,
    skippedEmbeddedMediaCount,
    exceedsRecommendedLength: fullUrl.length > MAX_SAFE_URL_LENGTH,
  };
}

export function decodeGiftFromHash(hashString: string): {
  bundle: LoadedContentBundle;
  lang: LocaleCode;
  colorMode: ColorMode;
  defaultTheme: SeasonalThemeId | 'auto';
  defaultStyle: VisualStyleId;
} | null {
  if (!hashString || !hashString.startsWith(GIFT_HASH_PREFIX)) {
    return null;
  }

  try {
    const encoded = hashString.slice(GIFT_HASH_PREFIX.length);
    if (!encoded) return null;
    const jsonStr = LZString.decompressFromEncodedURIComponent(encoded);
    if (!jsonStr) return null;

    const raw = JSON.parse(jsonStr) as ShareableGiftPayload;
    if (!raw || raw.v !== 1 || !raw.p) return null;

    const lang: LocaleCode = raw.lang === 'vi' ? 'vi' : 'en';
    const colorMode: ColorMode = raw.cm === 'light' ? 'light' : 'dark';
    const baseBundle = cloneContentBundle(loadDefaultContentBundle(lang));

    baseBundle.config.profile.coupleTitle = raw.p.ct || baseBundle.config.profile.coupleTitle;
    baseBundle.config.profile.partnerNickname =
      raw.p.nn || baseBundle.config.profile.partnerNickname;
    baseBundle.config.profile.anniversaryStartDate =
      raw.p.sd || baseBundle.config.profile.anniversaryStartDate;
    baseBundle.config.profile.entryGreeting = raw.p.eg || baseBundle.config.profile.entryGreeting;
    baseBundle.config.profile.entrySubtext = raw.p.es || baseBundle.config.profile.entrySubtext;
    baseBundle.config.profile.entryWhisper = raw.p.ew || baseBundle.config.profile.entryWhisper;
    baseBundle.config.profile.passcode = raw.p.pc ?? null;
    baseBundle.config.profile.passcodeHint = raw.p.ph ?? null;
    baseBundle.config.profile.showPoweredBy = raw.p.pb ?? true;
    baseBundle.config.profile.defaultLanguage = lang;
    baseBundle.config.profile.defaultTheme = raw.th ?? 'auto';
    const resolvedStyle = parseVisualStyle(raw.vs) ?? 'particles';
    baseBundle.config.profile.defaultStyle = resolvedStyle;
    if (Array.isArray(raw.p.cl) && raw.p.cl.length > 0) {
      baseBundle.config.profile.tetCoupletLeft = raw.p.cl;
    }
    if (Array.isArray(raw.p.cr) && raw.p.cr.length > 0) {
      baseBundle.config.profile.tetCoupletRight = raw.p.cr;
    }
    if (raw.p.eb) {
      baseBundle.config.profile.tetEnvelopeBanner = raw.p.eb;
    }

    if (raw.tc) {
      for (const [tid, patch] of Object.entries(raw.tc) as Array<
        [SeasonalThemeId, NonNullable<ShareableGiftPayload['tc']>[SeasonalThemeId]]
      >) {
        if (baseBundle.config.themes[tid] && patch) {
          baseBundle.config.themes[tid].colors.core = patch.core;
          baseBundle.config.themes[tid].colors.shell = patch.shell;
          baseBundle.config.themes[tid].colors.accent = patch.accent;
          baseBundle.config.themes[tid].tagline = patch.tagline;
          baseBundle.config.themes[tid].whispers = patch.whispers;
        }
      }
    }

    if (Array.isArray(raw.m) && raw.m.length > 0) {
      const rebuiltMemories: MemoryItem[] = raw.m.map((cm) => ({
        id: cm.i,
        title: cm.t,
        date: cm.d,
        location: cm.l,
        caption: cm.c,
        story: cm.s,
        imageUrl: cm.u ?? null,
        thumbnailUrl: cm.u ?? null,
        videoUrl: null,
        voiceNoteUrl: null,
        voiceTranscript: cm.vt ?? null,
        hangOnChristmasTree: Boolean(cm.x),
        artworkTheme: cm.a ?? 'starlight',
      }));
      baseBundle.memories = rebuiltMemories;
    }

    if (Array.isArray(raw.lt) && raw.lt.length > 0) {
      baseBundle.letters = raw.lt.map((l) => ({
        id: l.i,
        title: l.t,
        subtitle: l.sub,
        dateLabel: l.dl,
        sealColor: l.sc,
        body: l.b,
        signature: l.sig,
        voiceNoteUrl: null,
        unlockCondition: l.uc,
      }));
    }

    if (Array.isArray(raw.tw) && raw.tw.length > 0) {
      const rebuiltTet: TetEnvelopeItem[] = raw.tw.map((w) => ({
        id: w.i,
        calligraphy: w.c,
        title: w.t,
        wish: w.w,
        voucher: w.vo,
        luckyNumber: w.ln,
      }));
      baseBundle.tetEnvelopes = rebuiltTet;
    }

    return {
      bundle: finalizeContentBundle(baseBundle),
      lang,
      colorMode,
      defaultTheme: raw.th ?? 'auto',
      defaultStyle: resolvedStyle,
    };
  } catch {
    return null;
  }
}
