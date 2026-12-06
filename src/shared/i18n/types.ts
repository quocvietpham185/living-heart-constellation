import type { ArtworkTheme, EasterEggTriggerKind } from '../../content/types';
import type { SeasonalThemeId, VisualStyleId } from '../theme/themeResolver';

export type LocaleCode = 'en' | 'vi';

export interface I18nDictionary {
  common: {
    light: string;
    dark: string;
    close: string;
    cancel: string;
    save: string;
    reset: string;
    open: string;
    locked: string;
    on: string;
    off: string;
    previous: string;
    next: string;
    copied: string;
    copy: string;
    download: string;
    daysTogether: (days: number) => string;
  };
  entry: {
    passcodePlaceholder: string;
    passcodeError: string;
    tapToBegin: string;
    openStudioLink: string;
    openLabLink: string;
    sharedGiftBadge: string;
  };
  nav: {
    home: string;
    timeline: string;
    letters: string;
    gallery: string;
    studio: string;
    themes: Record<SeasonalThemeId, string>;
    styles: Record<VisualStyleId, string>;
    styleTooltip: string;
    portals3d: {
      timeline: string;
      letters: string;
      gallery: string;
    };
  };
  banner: {
    eggProgressTooltip: string;
    muteLabel: string;
    unmuteLabel: string;
    switchToLight: string;
    switchToDark: string;
    createYours: string;
    draftActive: string;
    sharedGiftActive: string;
    resetToDefault: string;
  };
  home: {
    hints: Record<SeasonalThemeId, string>;
    openNextEnvelope: (opened: number, total: number) => string;
    poweredByPrefix: string;
    poweredByLink: string;
  };
  music: {
    defaultTitle: string;
    duckingActive: string;
    audioReactiveHint: string;
    duckingBadge: string;
    reactiveBadge: string;
    collapseLabel: string;
    prevTrack: string;
    nextTrack: string;
    playLabel: string;
    pauseLabel: string;
    volumeLabel: string;
    ambientPrefix: string;
  };
  voice: {
    defaultLabel: string;
    duckingOn: string;
    duckingReady: string;
    duckingDemo: string;
    playLabel: string;
    pauseLabel: string;
  };
  timeline: {
    chapterBadge: (current: number, total: number) => string;
    sweepHorizontal: string;
    sweepVertical: string;
    autoplayActive: string;
    autoplayIdle: string;
    christmasTag: string;
    voiceLabel: string;
    prevChapter: string;
    nextChapter: string;
    effects: Record<ArtworkTheme, string>;
  };
  letters: {
    eyebrow: string;
    heading: string;
    subtitle: string;
    openEnvelopeBtn: string;
    keywordPlaceholder: string;
    unlockBtn: string;
    keywordError: string;
    voiceLabel: string;
    invalidDateMsg: string;
    unsupportedConditionMsg: string;
  };
  gallery: {
    eyebrow: string;
    heading: string;
    filterAll: (count: number) => string;
    filterTree: (count: number) => string;
    secretsHeading: (found: number, total: number) => string;
    secretsSavedHint: string;
    lockedSecretTitle: string;
    eggHints: Record<EasterEggTriggerKind, string>;
    perfHeading: string;
    perfMeasuring: string;
    bloomOn: string;
    bloomOff: string;
    modeNowLight: string;
    modeNowDark: string;
    toggleChristmas: (isChristmas: boolean) => string;
    openStudioBtn: string;
    labLink: string;
  };
  lightbox: {
    christmasBadge: string;
    voiceLabel: string;
    prevMemory: string;
    nextMemory: string;
    closeLabel: string;
  };
  tetModal: {
    badge: (opened: number, total: number) => string;
    luckyLabel: string;
    prevEnvelope: string;
    nextEnvelope: string;
    closeLabel: string;
  };
  toast: {
    unlockedLabel: (found: number, total: number) => string;
  };
  studio: {
    eyebrow: string;
    heading: string;
    subtitle: string;
    previewGiftBtn: string;
    resetDraftBtn: string;
    loadViPresetBtn: string;
    loadEnPresetBtn: string;
    tabs: {
      profile: string;
      themes: string;
      memories: string;
      letters: string;
      share: string;
    };
    profileFields: {
      title: string;
      nickname: string;
      startDate: string;
      defaultLang: string;
      greeting: string;
      subtext: string;
      whisper: string;
      passcode: string;
      passcodeHashBtn: string;
      passcodeHint: string;
      showPoweredBy: string;
      defaultTheme: string;
      defaultStyle: string;
    };
    themesFields: {
      selectTheme: string;
      themeName: string;
      tagline: string;
      coreColor: string;
      shellColor: string;
      accentColor: string;
      whispersLabel: string;
      coupletLeft: string;
      coupletRight: string;
      envelopeBanner: string;
    };
    memoriesFields: {
      addMemory: string;
      uploadPhoto: string;
      uploadHint: string;
      title: string;
      date: string;
      location: string;
      caption: string;
      story: string;
      artworkTheme: string;
      hangOnTree: string;
      voiceTranscript: string;
      deleteMemory: string;
    };
    lettersFields: {
      addLetter: string;
      title: string;
      dateLabel: string;
      unlockKind: string;
      unlockValue: string;
      unlockHint: string;
      bodyLabel: string;
      signature: string;
      tetSectionTitle: string;
      wishText: string;
      voucherText: string;
    };
    shareFields: {
      linkHeading: string;
      linkDesc: string;
      localMediaWarning: string;
      generateLinkBtn: string;
      copyLinkBtn: string;
      openLinkBtn: string;
      qrHeading: string;
      downloadQrBtn: string;
      zipHeading: string;
      zipDesc: string;
      downloadZipBtn: string;
      downloadJsonBtn: string;
    };
  };
}
