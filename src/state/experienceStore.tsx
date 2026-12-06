import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  cloneContentBundle,
  computeSha256Token,
  finalizeContentBundle,
  loadDefaultContentBundle,
  matchSecretCandidate,
  normalizeSecretToken,
  type LoadedContentBundle,
} from '../content/contentLoader';
import { decodeGiftFromHash } from '../content/shareCodec';
import type {
  EasterEggItem,
  MemoryItem,
  TetEnvelopeItem,
  ThemeVisualConfig,
} from '../content/types';
import {
  ALL_THEME_IDS,
  resolveActiveTheme,
  resolveActiveVisualStyle,
  type SeasonalThemeId,
  type VisualStyleId,
} from '../shared/theme/themeResolver';
import {
  SoundEngine,
  type AudioEnergySnapshot,
  type AudioPlayerState,
  type SfxKind,
} from '../shared/audio/soundEngine';
import { useI18n } from '../shared/i18n/I18nContext';
import type { LocaleCode } from '../shared/i18n/types';
import type { SceneEngine, SceneTelemetry } from '../engine/SceneEngine';

export type ColorMode = 'dark' | 'light';
export type ContentSourceKind = 'default' | 'studio-draft' | 'shared-url' | 'runtime-json';

const STORAGE_EGGS_KEY = 'lhc_found_easter_eggs_v1';
const STORAGE_KEYWORDS_KEY = 'lhc_unlocked_keywords_v1';
const STORAGE_COLOR_MODE_KEY = 'lhc_color_mode_v1';
const STORAGE_VISUAL_STYLE_KEY = 'lhc_visual_style_v2';
const STORAGE_TET_ENVELOPES_KEY = 'lhc_opened_tet_envelopes_v1';
const STORAGE_STUDIO_DRAFT_KEY = 'lhc_studio_draft_v1';

function readStoredSet(key: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

function writeStoredSet(key: string, values: ReadonlySet<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(values)));
  } catch {
    // Ignore storage quota errors in private modes
  }
}

function readStoredColorMode(): ColorMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const raw = window.localStorage.getItem(STORAGE_COLOR_MODE_KEY);
    return raw === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function readStoredVisualStyle(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(STORAGE_VISUAL_STYLE_KEY);
  } catch {
    return null;
  }
}

function readStoredStudioDraft(): LoadedContentBundle | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_STUDIO_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LoadedContentBundle;
    if (!parsed?.config?.profile || !parsed?.config?.themes) return null;
    return finalizeContentBundle(parsed);
  } catch {
    return null;
  }
}

interface ExperienceContextValue {
  content: LoadedContentBundle;
  contentSource: ContentSourceKind;
  updateStudioContent: (next: LoadedContentBundle, persistDraft?: boolean) => void;
  resetToDefaultContent: (presetLocale?: LocaleCode) => void;
  entered: boolean;
  enterExperience: () => void;
  verifyEntryPasscode: (candidate: string) => Promise<boolean>;
  colorMode: ColorMode;
  setColorMode: (mode: ColorMode) => void;
  toggleColorMode: () => void;
  activeTheme: SeasonalThemeId;
  themeSource: 'override' | 'auto-date' | 'default';
  activeThemeVisual: ThemeVisualConfig;
  setActiveTheme: (theme: SeasonalThemeId) => void;
  visualStyle: VisualStyleId;
  setVisualStyle: (style: VisualStyleId) => void;
  audioState: AudioPlayerState;
  soundMuted: boolean;
  toggleSoundMute: () => void;
  toggleMusicPlayPause: () => void;
  nextMusicTrack: (step?: number) => void;
  setMusicVolume: (vol: number) => void;
  toggleAmbientSound: () => void;
  setVoiceDucking: (ducked: boolean) => void;
  playDemoVoiceCadence: (onEnd: () => void) => () => void;
  sampleAudioEnergy: () => AudioEnergySnapshot;
  playSfx: (kind: SfxKind) => void;
  foundEggIds: ReadonlySet<string>;
  discoverEasterEgg: (eggId: string) => void;
  activeEggToast: EasterEggItem | null;
  dismissEggToast: () => void;
  unlockedKeywords: ReadonlySet<string>;
  unlockKeyword: (rawKeyword: string) => Promise<boolean>;
  selectedMemory: MemoryItem | null;
  openMemoryById: (memoryId: string, fromChristmasTree?: boolean) => void;
  closeMemory: () => void;
  selectedTetEnvelope: TetEnvelopeItem | null;
  openedTetEnvelopeIds: ReadonlySet<string>;
  openTetEnvelopeById: (envelopeId: string) => void;
  closeTetEnvelope: () => void;
  letterModalOpen: boolean;
  setLetterModalOpen: (open: boolean) => void;
  setTelemetry: (t: SceneTelemetry) => void;
  registerEngine: (engine: SceneEngine | null) => void;
  toggleBloom: () => void;
  showDevLab: boolean;
}

const ExperienceContext = createContext<ExperienceContextValue | null>(null);
const TelemetryContext = createContext<SceneTelemetry | null>(null);

export const ExperienceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { locale, t } = useI18n();
  const soundRef = useRef<SoundEngine | null>(null);
  const engineRef = useRef<SceneEngine | null>(null);

  const initialBootstrap = useMemo(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    const shared = decodeGiftFromHash(hash);
    if (shared) {
      return {
        bundle: shared.bundle,
        source: 'shared-url' as ContentSourceKind,
        forcedColorMode: shared.colorMode,
        forcedTheme: shared.defaultTheme,
        forcedStyle: shared.defaultStyle,
      };
    }

    const draft = readStoredStudioDraft();
    if (draft) {
      return {
        bundle: draft,
        source: 'studio-draft' as ContentSourceKind,
        forcedColorMode: null as ColorMode | null,
        forcedTheme: draft.config.profile.defaultTheme ?? ('auto' as const),
        forcedStyle: draft.config.profile.defaultStyle,
      };
    }

    return {
      bundle: loadDefaultContentBundle(locale),
      source: 'default' as ContentSourceKind,
      forcedColorMode: null as ColorMode | null,
      forcedTheme: 'auto' as const,
      forcedStyle: undefined as VisualStyleId | undefined,
    };
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [content, setContent] = useState<LoadedContentBundle>(initialBootstrap.bundle);
  const [contentSource, setContentSource] = useState<ContentSourceKind>(initialBootstrap.source);

  const syncAudioConfig = useCallback((bundle: LoadedContentBundle) => {
    const { themes } = bundle.config;
    const playlists: Partial<Record<SeasonalThemeId, LoadedContentBundle['config']['themes']['default']['playlist']>> = {};
    const ambientKinds: Partial<Record<SeasonalThemeId, LoadedContentBundle['config']['themes']['default']['ambientKind']>> = {};
    for (const tid of ALL_THEME_IDS) {
      const cfg = themes[tid];
      if (cfg) {
        playlists[tid] = cfg.playlist;
        ambientKinds[tid] = cfg.ambientKind;
      }
    }
    soundRef.current?.configureThemeAudio(playlists, ambientKinds);
  }, []);

  if (!soundRef.current) {
    soundRef.current = new SoundEngine();
    syncAudioConfig(initialBootstrap.bundle);
  }

  const initialResolution = useMemo(() => {
    const params =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
    const queryTheme = params.get('theme') ?? params.get('mode');
    return resolveActiveTheme({
      queryParam: queryTheme,
      defaultTheme: initialBootstrap.forcedTheme,
      timeZone: initialBootstrap.bundle.config.profile.timeZone,
      schedule: initialBootstrap.bundle.config.profile.schedule,
    });
  }, [initialBootstrap]);

  const [entered, setEntered] = useState(false);
  const [colorMode, setColorModeState] = useState<ColorMode>(
    () => initialBootstrap.forcedColorMode ?? readStoredColorMode()
  );
  const [activeTheme, setActiveThemeState] = useState<SeasonalThemeId>(
    initialResolution.theme
  );
  const initialStyleBase = useMemo(() => {
    const params =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
    return resolveActiveVisualStyle({
      queryParam: params.get('style'),
      storedStyle: initialBootstrap.forcedStyle ? null : readStoredVisualStyle(),
      defaultStyle: initialBootstrap.forcedStyle ?? initialBootstrap.bundle.config.profile.defaultStyle,
    });
  }, [initialBootstrap]);

  const manualStyleRef = useRef<VisualStyleId | null>(null);
  const [visualStyle, setVisualStyleState] = useState<VisualStyleId>(() =>
    initialResolution.theme === 'tet' && initialStyleBase === 'particles'
      ? 'sculpture'
      : initialStyleBase
  );
  const [themeSource, setThemeSource] = useState<'override' | 'auto-date' | 'default'>(
    initialResolution.source
  );
  const [audioState, setAudioState] = useState<AudioPlayerState>(() =>
    soundRef.current!.getState()
  );
  const [foundEggIds, setFoundEggIds] = useState<Set<string>>(() =>
    readStoredSet(STORAGE_EGGS_KEY)
  );
  const [unlockedKeywords, setUnlockedKeywords] = useState<Set<string>>(() =>
    readStoredSet(STORAGE_KEYWORDS_KEY)
  );
  const [activeEggToast, setActiveEggToast] = useState<EasterEggItem | null>(null);
  const [selectedMemory, setSelectedMemory] = useState<MemoryItem | null>(null);
  const [selectedTetEnvelope, setSelectedTetEnvelope] = useState<TetEnvelopeItem | null>(null);
  const [openedTetEnvelopeIds, setOpenedTetEnvelopeIds] = useState<Set<string>>(() =>
    readStoredSet(STORAGE_TET_ENVELOPES_KEY)
  );
  const [letterModalOpen, setLetterModalOpen] = useState(false);
  const [telemetry, setTelemetry] = useState<SceneTelemetry | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showDevLab = useMemo(() => {
    if (content.config.profile.showLabLinks) return true;
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('dev') === '1';
  }, [content.config.profile.showLabLinks]);

  // Optional zero-rebuild runtime override: if user dropped `public/content/bundle.json`, hydrate it
  useEffect(() => {
    if (contentSource !== 'default') return;
    const base = import.meta.env.BASE_URL || '/';
    const url = `${base.endsWith('/') ? base : `${base}/`}content/bundle.json`;
    let cancelled = false;

    fetch(url, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LoadedContentBundle | null) => {
        if (cancelled || !data?.config?.profile || !data?.config?.themes) return;
        const next = finalizeContentBundle(data);
        setContent(next);
        setContentSource('runtime-json');
        syncAudioConfig(next);
      })
      .catch(() => {
        // Optional file absent — normal default behavior
      });

    return () => {
      cancelled = true;
    };
  }, [contentSource, syncAudioConfig]);

  // If viewing built-in default demo content, smoothly swap sample copy when user toggles EN/VI
  useEffect(() => {
    if (contentSource !== 'default') return;
    const localized = loadDefaultContentBundle(locale);
    setContent(localized);
    syncAudioConfig(localized);
  }, [locale, contentSource, syncAudioConfig]);

  // Sync page <title> & 3D portal capsule labels whenever language or coupleTitle changes
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `${content.config.profile.coupleTitle} — Living Heart Constellation`;
    }
    engineRef.current?.setPortalLabels(t.nav.portals3d);
  }, [content.config.profile.coupleTitle, t.nav.portals3d]);

  // Sync updated themes/memories/tết envelopes into running SceneEngine when content changes
  useEffect(() => {
    engineRef.current?.syncContentConfig({
      themes: content.config.themes,
      christmasMemories: content.christmasMemories,
      tetEnvelopes: content.tetEnvelopes,
      openedTetEnvelopeIds,
      tetTextConfig: {
        coupletLeft: content.config.profile.tetCoupletLeft,
        coupletRight: content.config.profile.tetCoupletRight,
        envelopeBanner: content.config.profile.tetEnvelopeBanner,
      },
    });
  }, [content, openedTetEnvelopeIds]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = colorMode;
      document.documentElement.dataset.visualStyle = visualStyle;
    }
    try {
      window.localStorage.setItem(STORAGE_COLOR_MODE_KEY, colorMode);
      if (manualStyleRef.current) {
        window.localStorage.setItem(STORAGE_VISUAL_STYLE_KEY, manualStyleRef.current);
      }
    } catch {
      // Ignore storage errors
    }
  }, [colorMode, visualStyle]);

  useEffect(() => {
    const sound = soundRef.current;
    if (!sound) return;
    const unsubscribe = sound.subscribe((next) => setAudioState(next));
    return () => {
      unsubscribe();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      sound.dispose();
    };
  }, []);

  const updateStudioContent = useCallback(
    (next: LoadedContentBundle, persistDraft = true) => {
      const clean = finalizeContentBundle(cloneContentBundle(next));
      setContent(clean);
      setContentSource('studio-draft');
      syncAudioConfig(clean);
      if (persistDraft && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_STUDIO_DRAFT_KEY, JSON.stringify(clean));
        } catch {
          // Handle large local images gracefully if storage quota is tight
        }
      }
    },
    [syncAudioConfig]
  );

  const resetToDefaultContent = useCallback(
    (presetLocale?: LocaleCode) => {
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem(STORAGE_STUDIO_DRAFT_KEY);
          window.localStorage.removeItem(STORAGE_VISUAL_STYLE_KEY);
          if (window.location.hash.startsWith('#gift=')) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        } catch {
          // Ignore storage error
        }
      }
      manualStyleRef.current = null;
      const next = loadDefaultContentBundle(presetLocale ?? locale);
      setContent(next);
      setContentSource('default');
      syncAudioConfig(next);
      setVisualStyleState(activeTheme === 'tet' ? 'sculpture' : 'particles');
    },
    [activeTheme, locale, syncAudioConfig]
  );

  const registerEngine = useCallback(
    (engine: SceneEngine | null) => {
      engineRef.current = engine;
      if (engine) {
        engine.setPortalLabels(t.nav.portals3d);
      }
    },
    [t.nav.portals3d]
  );

  const verifyEntryPasscode = useCallback(
    async (candidate: string): Promise<boolean> => {
      const expected = content.config.profile.passcode;
      if (expected === null || expected.trim() === '') return true;
      const digest = await computeSha256Token(candidate);
      return matchSecretCandidate(expected, candidate, digest);
    },
    [content.config.profile.passcode]
  );

  const setColorMode = useCallback((mode: ColorMode) => {
    setColorModeState(mode);
    soundRef.current?.playSfx('chime');
  }, []);

  const toggleColorMode = useCallback(() => {
    setColorModeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
    soundRef.current?.playSfx('chime');
  }, []);

  const playSfx = useCallback((kind: SfxKind) => {
    soundRef.current?.playSfx(kind);
  }, []);

  const enterExperience = useCallback(() => {
    setEntered(true);
    soundRef.current?.unlock(activeTheme);
    soundRef.current?.playSfx('unlock');
    engineRef.current?.triggerCelebrationBurst();
  }, [activeTheme]);

  const setActiveTheme = useCallback(
    (nextTheme: SeasonalThemeId) => {
      setActiveThemeState(nextTheme);
      setThemeSource('override');
      if (manualStyleRef.current === null) {
        setVisualStyleState(
          nextTheme === 'tet' && initialStyleBase === 'particles' ? 'sculpture' : initialStyleBase
        );
      }
      soundRef.current?.switchTheme(nextTheme);
      soundRef.current?.playSfx('sparkle');
    },
    [initialStyleBase]
  );

  const setVisualStyle = useCallback((nextStyle: VisualStyleId) => {
    manualStyleRef.current = nextStyle;
    setVisualStyleState(nextStyle);
    soundRef.current?.playSfx('chime');
  }, []);

  const toggleSoundMute = useCallback(() => {
    const sound = soundRef.current;
    if (!sound) return;
    if (!sound.isUnlocked()) {
      sound.unlock(activeTheme);
      return;
    }
    sound.toggleMute();
  }, [activeTheme]);

  const toggleMusicPlayPause = useCallback(() => {
    soundRef.current?.togglePlayPause();
  }, []);

  const nextMusicTrack = useCallback((step = 1) => {
    soundRef.current?.nextTrack(step);
  }, []);

  const setMusicVolume = useCallback((vol: number) => {
    soundRef.current?.setVolume(vol);
  }, []);

  const toggleAmbientSound = useCallback(() => {
    soundRef.current?.toggleAmbient();
  }, []);

  const setVoiceDucking = useCallback((ducked: boolean) => {
    soundRef.current?.setVoiceDucking(ducked);
  }, []);

  const playDemoVoiceCadence = useCallback((onEnd: () => void) => {
    if (!soundRef.current) {
      onEnd();
      return () => undefined;
    }
    return soundRef.current.playDemoVoiceCadence(onEnd);
  }, []);

  const sampleAudioEnergy = useCallback((): AudioEnergySnapshot => {
    return soundRef.current?.sampleAudioEnergy() ?? { bass: 0, mid: 0, overall: 0 };
  }, []);

  const dismissEggToast = useCallback(() => {
    setActiveEggToast(null);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  const discoverEasterEgg = useCallback(
    (eggId: string) => {
      const egg = content.easterEggs.find((item) => item.id === eggId);
      if (!egg) return;

      setFoundEggIds((prev) => {
        if (prev.has(eggId)) return prev;
        const next = new Set(prev);
        next.add(eggId);
        writeStoredSet(STORAGE_EGGS_KEY, next);
        return next;
      });

      engineRef.current?.markEasterEggFound(eggId);
      soundRef.current?.playSfx('unlock');
      setActiveEggToast(egg);

      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setActiveEggToast(null);
      }, 6500);
    },
    [content.easterEggs]
  );

  const unlockKeyword = useCallback(
    async (rawKeyword: string): Promise<boolean> => {
      const normalized = normalizeSecretToken(rawKeyword);
      if (!normalized) return false;
      const digest = await computeSha256Token(rawKeyword);

      const matched = content.letters.some(
        (letter) =>
          letter.unlockCondition.kind === 'keyword' &&
          matchSecretCandidate(letter.unlockCondition.keyword, rawKeyword, digest)
      );

      if (!matched) return false;

      setUnlockedKeywords((prev) => {
        const next = new Set(prev);
        next.add(normalized);
        if (digest) next.add(digest.toLowerCase());
        writeStoredSet(STORAGE_KEYWORDS_KEY, next);
        return next;
      });
      discoverEasterEgg('egg-secret-letter');
      return true;
    },
    [content.letters, discoverEasterEgg]
  );

  const openMemoryById = useCallback(
    (memoryId: string, fromChristmasTree = false) => {
      const found = content.memories.find((m) => m.id === memoryId) ?? null;
      setSelectedMemory(found);
      if (found) {
        soundRef.current?.playSfx('chime');
        if (fromChristmasTree) {
          discoverEasterEgg('egg-christmas-polaroid');
        }
      }
    },
    [content.memories, discoverEasterEgg]
  );

  const closeMemory = useCallback(() => {
    setSelectedMemory(null);
  }, []);

  const openTetEnvelopeById = useCallback(
    (envelopeId: string) => {
      const found = content.tetEnvelopes.find((item) => item.id === envelopeId) ?? null;
      setSelectedTetEnvelope(found);
      if (found) {
        soundRef.current?.playSfx('envelope');
        setOpenedTetEnvelopeIds((prev) => {
          if (prev.has(envelopeId)) return prev;
          const next = new Set(prev);
          next.add(envelopeId);
          writeStoredSet(STORAGE_TET_ENVELOPES_KEY, next);
          return next;
        });
        engineRef.current?.markTetEnvelopeOpened(envelopeId);
        discoverEasterEgg('egg-tet-lixi');
      }
    },
    [content.tetEnvelopes, discoverEasterEgg]
  );

  const closeTetEnvelope = useCallback(() => {
    setSelectedTetEnvelope(null);
  }, []);

  const toggleBloom = useCallback(() => {
    engineRef.current?.toggleBloom();
  }, []);

  const activeThemeVisual = content.config.themes[activeTheme];

  const value = useMemo<ExperienceContextValue>(
    () => ({
      content,
      contentSource,
      updateStudioContent,
      resetToDefaultContent,
      entered,
      enterExperience,
      verifyEntryPasscode,
      colorMode,
      setColorMode,
      toggleColorMode,
      activeTheme,
      themeSource,
      activeThemeVisual,
      setActiveTheme,
      visualStyle,
      setVisualStyle,
      audioState,
      soundMuted: audioState.muted,
      toggleSoundMute,
      toggleMusicPlayPause,
      nextMusicTrack,
      setMusicVolume,
      toggleAmbientSound,
      setVoiceDucking,
      playDemoVoiceCadence,
      sampleAudioEnergy,
      playSfx,
      foundEggIds,
      discoverEasterEgg,
      activeEggToast,
      dismissEggToast,
      unlockedKeywords,
      unlockKeyword,
      selectedMemory,
      openMemoryById,
      closeMemory,
      selectedTetEnvelope,
      openedTetEnvelopeIds,
      openTetEnvelopeById,
      closeTetEnvelope,
      letterModalOpen,
      setLetterModalOpen,
      setTelemetry,
      registerEngine,
      toggleBloom,
      showDevLab,
    }),
    [
      content,
      contentSource,
      updateStudioContent,
      resetToDefaultContent,
      entered,
      enterExperience,
      verifyEntryPasscode,
      colorMode,
      setColorMode,
      toggleColorMode,
      activeTheme,
      themeSource,
      activeThemeVisual,
      setActiveTheme,
      visualStyle,
      setVisualStyle,
      audioState,
      toggleSoundMute,
      toggleMusicPlayPause,
      nextMusicTrack,
      setMusicVolume,
      toggleAmbientSound,
      setVoiceDucking,
      playDemoVoiceCadence,
      sampleAudioEnergy,
      playSfx,
      foundEggIds,
      discoverEasterEgg,
      activeEggToast,
      dismissEggToast,
      unlockedKeywords,
      unlockKeyword,
      selectedMemory,
      openMemoryById,
      closeMemory,
      selectedTetEnvelope,
      openedTetEnvelopeIds,
      openTetEnvelopeById,
      closeTetEnvelope,
      letterModalOpen,
      registerEngine,
      toggleBloom,
      showDevLab,
    ]
  );

  return (
    <ExperienceContext.Provider value={value}>
      <TelemetryContext.Provider value={telemetry}>{children}</TelemetryContext.Provider>
    </ExperienceContext.Provider>
  );
};

export function useExperience(): ExperienceContextValue {
  const ctx = useContext(ExperienceContext);
  if (!ctx) {
    throw new Error('useExperience must be used inside ExperienceProvider');
  }
  return ctx;
}

export function useSceneTelemetry(): SceneTelemetry | null {
  return useContext(TelemetryContext);
}
