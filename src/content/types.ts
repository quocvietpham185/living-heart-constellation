import type {
  SeasonalThemeId,
  SeasonalThemeSchedule,
  VisualStyleId,
} from '../shared/theme/themeResolver';
import type { LocaleCode } from '../shared/i18n/types';

export type ArtworkTheme =
  | 'starlight'
  | 'sunset'
  | 'winter'
  | 'lantern'
  | 'cafe'
  | 'beach'
  | 'rain'
  | 'fireworks'
  | 'cinema'
  | 'blossom';

export type AmbientSoundKind =
  | 'heartbeat'
  | 'winterWind'
  | 'springBreeze'
  | 'rain'
  | 'celebration';

export interface MusicTrackItem {
  id: string;
  title: string;
  artist: string;
  /** Path under /media/audio/..., or null to use rich procedural Web Audio synth */
  url: string | null;
}

export interface TetEnvelopeItem {
  id: string;
  calligraphy: string;
  title: string;
  wish: string;
  voucher: string;
  luckyNumber: string;
}

export interface MemoryItem {
  id: string;
  title: string;
  date: string;
  location: string;
  caption: string;
  story: string;
  /** Real image/GIF/WebP path under media/photos/..., external URL, or null for Canvas artwork */
  imageUrl: string | null;
  /** Lightweight thumbnail (<= 512px WebP) for 3D Christmas Polaroid frames */
  thumbnailUrl: string | null;
  /** Optional looping MP4/WebM clip (acts like crisp HD GIF on mobile) */
  videoUrl: string | null;
  /** Optional short voice memo attached to this memory (triggers Auto-Ducking) */
  voiceNoteUrl: string | null;
  /** Spoken subtitle / transcript displayed alongside the voice note */
  voiceTranscript: string | null;
  hangOnChristmasTree: boolean;
  artworkTheme: ArtworkTheme;
}

export type LetterUnlockCondition =
  | { kind: 'open' }
  | { kind: 'date'; unlockDate: string; hint: string }
  | { kind: 'keyword'; keyword: string; hint: string }
  | { kind: 'easterEggs'; requiredCount: number; hint: string };

export interface LetterItem {
  id: string;
  title: string;
  subtitle: string;
  dateLabel: string;
  sealColor: string;
  body: string[];
  signature: string;
  voiceNoteUrl: string | null;
  voiceTranscript?: string | null;
  unlockCondition: LetterUnlockCondition;
}

export type AppPageId = 'home' | 'timeline' | 'letters' | 'gallery' | 'studio';

export type EasterEggTriggerKind =
  | 'hotspot3d'
  | 'tapHeart5x'
  | 'longPress'
  | 'polaroidTree'
  | 'tetEnvelope'
  | 'secretKeyword';

export interface EasterEggItem {
  id: string;
  title: string;
  page: AppPageId;
  theme: SeasonalThemeId | 'any';
  triggerKind: EasterEggTriggerKind;
  message: string;
  bonusQuote: string;
  anchorPosition: [number, number, number] | null;
}

export interface ThemeVisualConfig {
  id: SeasonalThemeId;
  name: string;
  shortLabel: string;
  badge: string;
  tagline: string;
  whispers: string[];
  ambientKind: AmbientSoundKind;
  ambientLabel: string;
  playlist: MusicTrackItem[];
  colors: {
    core: string;
    shell: string;
    accent: string;
    bgTop: string;
    bgBottom: string;
    uiAccent: string;
  };
  heartbeatStrength: number;
  /** Legacy fallback if playlist is empty */
  audioTrackUrl: string | null;
}

export interface SiteProfileConfig {
  coupleTitle: string;
  partnerNickname: string;
  anniversaryStartDate: string;
  /** IANA timezone or 'auto' to resolve browser timezone */
  timeZone: string;
  defaultLanguage: LocaleCode;
  defaultTheme: SeasonalThemeId | 'auto';
  defaultStyle?: VisualStyleId;
  entryGreeting: string;
  entrySubtext: string;
  entryWhisper: string;
  /** Plaintext or "sha256:<hex>" digest; null disables passcode lock */
  passcode: string | null;
  passcodeHint: string | null;
  showPoweredBy: boolean;
  showStudioLink: boolean;
  showLabLinks: boolean;
  tetCoupletLeft: string[];
  tetCoupletRight: string[];
  tetEnvelopeBanner: string;
  schedule: SeasonalThemeSchedule;
}

export interface ThemesConfigFile {
  profile: SiteProfileConfig;
  themes: Record<SeasonalThemeId, ThemeVisualConfig>;
}
