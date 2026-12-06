import React from 'react';
import { useLocation } from 'wouter';
import {
  Box,
  Cake,
  Disc3,
  Feather,
  Flower,
  Flower2,
  Gem,
  Globe,
  Heart,
  Infinity as InfinityIcon,
  Layers,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Trees,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';
import {
  calculateDaysTogether,
  type SeasonalThemeId,
  type VisualStyleId,
} from '../shared/theme/themeResolver';

const THEME_BUTTONS: Array<{
  id: SeasonalThemeId;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'default', Icon: Heart },
  { id: 'christmas', Icon: Trees },
  { id: 'tet', Icon: Flower2 },
  { id: 'birthday', Icon: Cake },
  { id: 'anniversary', Icon: InfinityIcon },
  { id: 'rose', Icon: Flower },
  { id: 'sakura', Icon: Feather },
  { id: 'musicbox', Icon: Disc3 },
];

const STYLE_BUTTONS: Array<{
  id: VisualStyleId;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'particles', Icon: Sparkles },
  { id: 'hologram', Icon: Zap },
  { id: 'sculpture', Icon: Box },
  { id: 'crystal', Icon: Gem },
  { id: 'origami', Icon: Layers },
];

export const SeasonalBanner: React.FC = () => {
  const {
    content,
    contentSource,
    resetToDefaultContent,
    entered,
    colorMode,
    toggleColorMode,
    activeTheme,
    activeThemeVisual,
    setActiveTheme,
    visualStyle,
    setVisualStyle,
    soundMuted,
    toggleSoundMute,
    foundEggIds,
  } = useExperience();
  const { locale, toggleLocale, t } = useI18n();
  const [location, setLocation] = useLocation();

  if (!entered) return null;

  const isLight = colorMode === 'light';
  const daysTogether = calculateDaysTogether(content.config.profile.anniversaryStartDate);
  const totalEggs = content.easterEggs.length;
  const isOnStudio = location.startsWith('/studio');

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-2 px-3 pt-[max(12px,env(safe-area-inset-top))] sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2">
        {/* Left title & day counter */}
        <div
          className={`pointer-events-auto flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 backdrop-blur-xl transition-colors ${
            isLight
              ? 'border-rose-200/90 bg-white/80 text-rose-950 shadow-sm'
              : 'border-white/12 bg-[#0a0616]/65 text-rose-50'
          }`}
        >
          <span
            className="h-2.5 w-2.5 rounded-full shadow-[0_0_12px_currentColor]"
            style={{
              backgroundColor: activeThemeVisual.colors.uiAccent,
              color: activeThemeVisual.colors.uiAccent,
            }}
          />
          <div className="leading-tight">
            <p className="font-serif-display text-sm font-semibold sm:text-base">
              {content.config.profile.coupleTitle}
            </p>
            <p
              className={`text-[10px] tracking-wide ${
                isLight ? 'text-rose-700/80' : 'text-rose-200/65'
              }`}
            >
              {t.common.daysTogether(daysTogether)} · {activeThemeVisual.name}
            </p>
          </div>
        </div>

        {/* Right utility pills: EN/VI + Light/Dark + Studio + Eggs + Mute */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {contentSource !== 'default' && (
            <button
              type="button"
              onClick={() => resetToDefaultContent()}
              className={`hidden h-9 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium backdrop-blur-xl sm:flex ${
                isLight
                  ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
                  : 'border-sky-300/30 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
              }`}
              title={
                contentSource === 'shared-url'
                  ? t.banner.sharedGiftActive
                  : t.banner.draftActive
              }
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t.banner.resetToDefault}</span>
            </button>
          )}

          {content.config.profile.showStudioLink && !isOnStudio && (
            <button
              type="button"
              onClick={() => setLocation('/studio')}
              className={`hidden h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold backdrop-blur-xl sm:flex ${
                isLight
                  ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                  : 'border-rose-300/30 bg-rose-500/18 text-rose-100 hover:bg-rose-500/30'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>{t.banner.createYours}</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleLocale}
            className={`flex h-9 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs font-semibold backdrop-blur-xl transition-all ${
              isLight
                ? 'border-rose-200 bg-white/85 text-rose-900 shadow-sm hover:bg-rose-50'
                : 'border-white/15 bg-[#0a0616]/65 text-rose-100 hover:bg-white/15'
            }`}
            aria-label="Switch language"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{locale.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={toggleColorMode}
            className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold backdrop-blur-xl transition-all sm:px-3 ${
              isLight
                ? 'border-amber-300 bg-amber-50/90 text-amber-800 shadow-sm hover:bg-amber-100'
                : 'border-white/15 bg-[#0a0616]/65 text-rose-100 hover:bg-white/15'
            }`}
            aria-label={isLight ? t.banner.switchToDark : t.banner.switchToLight}
            title={isLight ? t.banner.switchToDark : t.banner.switchToLight}
          >
            {isLight ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline">{t.common.light}</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-amber-200" />
                <span className="hidden sm:inline">{t.common.dark}</span>
              </>
            )}
          </button>

          <div
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium backdrop-blur-xl ${
              isLight
                ? 'border-amber-300/70 bg-white/80 text-amber-700 shadow-sm'
                : 'border-amber-300/25 bg-[#0a0616]/65 text-amber-200'
            }`}
            title={t.banner.eggProgressTooltip}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>
              {foundEggIds.size}/{totalEggs}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleSoundMute}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-colors ${
              isLight
                ? 'border-rose-200 bg-white/80 text-rose-900 shadow-sm hover:bg-rose-50'
                : 'border-white/15 bg-[#0a0616]/65 text-rose-100 hover:bg-white/15'
            }`}
            aria-label={soundMuted ? t.banner.unmuteLabel : t.banner.muteLabel}
            title={soundMuted ? t.banner.unmuteLabel : t.banner.muteLabel}
          >
            {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Quick Seasonal Model & Visual Style Switchers */}
      {!isOnStudio && (
        <div className="mx-auto flex max-w-full flex-col items-center gap-1.5">
          <div
            className={`pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border p-1 backdrop-blur-xl ${
              isLight
                ? 'border-rose-200/90 bg-white/80 shadow-sm'
                : 'border-white/12 bg-[#0a0616]/60'
            }`}
          >
            {THEME_BUTTONS.map(({ id, Icon }) => {
              const active = activeTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTheme(id)}
                  className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all sm:px-3 ${
                    active
                      ? isLight
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'bg-white/18 text-white shadow-[0_0_16px_rgba(255,255,255,0.18)]'
                      : isLight
                        ? 'text-rose-900/70 hover:bg-rose-100/70 hover:text-rose-950'
                        : 'text-rose-100/65 hover:bg-white/8 hover:text-rose-50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.nav.themes[id]}</span>
                </button>
              );
            })}
          </div>

          <div
            className={`pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border px-1.5 py-0.5 backdrop-blur-xl ${
              isLight
                ? 'border-amber-200/90 bg-white/75 shadow-sm'
                : 'border-white/10 bg-[#0a0616]/50'
            }`}
            title={t.nav.styleTooltip}
          >
            {STYLE_BUTTONS.map(({ id, Icon }) => {
              const active = visualStyle === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVisualStyle(id)}
                  className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                    active
                      ? isLight
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'bg-amber-400/22 text-amber-100 ring-1 ring-amber-300/40'
                      : isLight
                        ? 'text-rose-900/65 hover:bg-amber-50 hover:text-rose-950'
                        : 'text-rose-100/55 hover:bg-white/8 hover:text-rose-100'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{t.nav.styles[id]}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
};
