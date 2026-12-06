import React, { useState } from 'react';
import {
  ChevronDown,
  Disc3,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  Wind,
} from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';

export const MiniMusicPlayer: React.FC = () => {
  const {
    entered,
    colorMode,
    audioState,
    activeThemeVisual,
    toggleMusicPlayPause,
    nextMusicTrack,
    setMusicVolume,
    toggleAmbientSound,
  } = useExperience();
  const { t } = useI18n();

  const [expanded, setExpanded] = useState(false);

  if (!entered) return null;

  const isLight = colorMode === 'light';
  const trackTitle = audioState.currentTrack?.title ?? t.music.defaultTitle;
  const trackArtist = audioState.currentTrack?.artist ?? activeThemeVisual.name;
  const isActivelyPlaying = audioState.playing && !audioState.muted;

  return (
    <aside
      aria-label={t.music.defaultTitle}
      className="fixed bottom-[78px] left-3 z-30 xl:bottom-5 xl:left-5"
    >
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className={`group flex cursor-pointer items-center gap-2.5 rounded-full border py-2 pr-3.5 pl-2.5 text-left backdrop-blur-xl transition-all ${
            isLight
              ? 'border-rose-200/90 bg-white/85 text-rose-950 shadow-md hover:border-rose-400'
              : 'border-white/15 bg-[#0b0718]/78 text-rose-50 shadow-[0_10px_32px_rgba(0,0,0,0.45)] hover:border-rose-300/40'
          }`}
        >
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full ${
              isLight ? 'bg-rose-100 text-rose-600' : 'bg-white/10 text-rose-200'
            } ${isActivelyPlaying ? 'animate-spin' : ''}`}
            style={{ animationDuration: '7s' }}
          >
            <Disc3 className="h-4 w-4" />
          </span>
          <div className="max-w-[140px] leading-tight sm:max-w-[170px]">
            <p className="truncate text-xs font-medium">{trackTitle}</p>
            <p
              className={`truncate text-[10px] ${
                isLight ? 'text-rose-700/75' : 'text-rose-200/65'
              }`}
            >
              {audioState.ducked ? t.music.duckingActive : t.music.audioReactiveHint}
            </p>
          </div>
          <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
            {[0.45, 0.9, 0.65].map((h, i) => (
              <span
                key={i}
                className={`w-[2.5px] rounded-full transition-all ${
                  isLight ? 'bg-rose-500' : 'bg-rose-300'
                } ${isActivelyPlaying ? 'animate-eq-bar' : 'opacity-35'}`}
                style={{
                  height: isActivelyPlaying ? `${Math.round(h * 100)}%` : '30%',
                  animationDelay: `${i * 0.16}s`,
                }}
              />
            ))}
          </span>
        </button>
      ) : (
        <div
          className={`w-[276px] rounded-3xl border p-3.5 backdrop-blur-xl ${
            isLight
              ? 'border-rose-200 bg-white/92 text-rose-950 shadow-xl'
              : 'border-white/15 bg-[#0d081c]/90 text-rose-50 shadow-[0_16px_50px_rgba(0,0,0,0.6)]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p
                className={`text-[10px] font-semibold tracking-[0.16em] uppercase ${
                  isLight ? 'text-rose-600' : 'text-rose-300/80'
                }`}
              >
                {audioState.ducked ? t.music.duckingBadge : t.music.reactiveBadge}
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold">{trackTitle}</p>
              <p
                className={`truncate text-[11px] ${
                  isLight ? 'text-rose-700/70' : 'text-rose-200/65'
                }`}
              >
                {trackArtist}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full ${
                isLight
                  ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                  : 'bg-white/8 text-rose-200 hover:bg-white/15'
              }`}
              aria-label={t.music.collapseLabel}
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => nextMusicTrack(-1)}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border ${
                  isLight
                    ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                    : 'border-white/12 bg-white/6 text-rose-100 hover:bg-white/14'
                }`}
                aria-label={t.music.prevTrack}
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleMusicPlayPause}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white shadow-md"
                style={{
                  background: `linear-gradient(135deg, ${activeThemeVisual.colors.core}, ${activeThemeVisual.colors.shell})`,
                }}
                aria-label={isActivelyPlaying ? t.music.pauseLabel : t.music.playLabel}
              >
                {isActivelyPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 translate-x-[1px]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => nextMusicTrack(1)}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border ${
                  isLight
                    ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                    : 'border-white/12 bg-white/6 text-rose-100 hover:bg-white/14'
                }`}
                aria-label={t.music.nextTrack}
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-1 items-center gap-1.5 pl-1">
              <Volume2
                className={`h-3.5 w-3.5 shrink-0 ${isLight ? 'text-rose-600' : 'text-rose-200/70'}`}
              />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audioState.volume}
                onChange={(e) => setMusicVolume(Number(e.target.value))}
                aria-label={t.music.volumeLabel}
                className="h-1.5 w-full cursor-pointer accent-rose-500"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={toggleAmbientSound}
            className={`mt-3 flex w-full cursor-pointer items-center justify-between rounded-2xl border px-3 py-2 text-xs font-medium transition-colors ${
              audioState.ambientEnabled
                ? isLight
                  ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                  : 'border-emerald-400/40 bg-emerald-500/18 text-emerald-100'
                : isLight
                  ? 'border-rose-200 bg-rose-50/70 text-rose-900 hover:bg-rose-100/80'
                  : 'border-white/10 bg-white/5 text-rose-100/75 hover:bg-white/10'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Wind className="h-3.5 w-3.5" />
              <span>
                {t.music.ambientPrefix}: {activeThemeVisual.ambientLabel}
              </span>
            </span>
            <span className="text-[10px] uppercase">
              {audioState.ambientEnabled ? t.common.on : t.common.off}
            </span>
          </button>
        </div>
      )}
    </aside>
  );
};
