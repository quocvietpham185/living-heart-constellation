import React, { useState } from 'react';
import { useLocation } from 'wouter';
import {
  CheckCircle2,
  Circle,
  Cpu,
  ExternalLink,
  Moon,
  Sparkles,
  Sun,
  Trees,
  Wand2,
} from 'lucide-react';
import { useExperience, useSceneTelemetry } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';
import { getMemoryPreviewSrc } from '../content/placeholderArtwork';

export const GalleryPage: React.FC = () => {
  const {
    content,
    colorMode,
    toggleColorMode,
    openMemoryById,
    foundEggIds,
    toggleBloom,
    setActiveTheme,
    activeTheme,
    showDevLab,
  } = useExperience();
  const { t } = useI18n();
  const [, setLocation] = useLocation();
  const telemetry = useSceneTelemetry();

  const isLight = colorMode === 'light';
  const [filterMode, setFilterMode] = useState<'all' | 'tree'>('all');

  const visibleMemories =
    filterMode === 'tree' ? content.christmasMemories : content.memories;

  const baseUrl = import.meta.env.BASE_URL || '/';
  const labHref = `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}prototype-a.html`;

  return (
    <main className="scroll-elegant fixed inset-0 z-20 overflow-y-auto px-4 pt-[124px] pb-[104px] sm:px-6">
      <div className="mx-auto max-w-5xl space-y-8">
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p
                className={`text-xs font-semibold tracking-[0.2em] uppercase ${
                  isLight ? 'text-rose-700' : 'text-sky-300/80'
                }`}
              >
                {t.gallery.eyebrow}
              </p>
              <h1
                className={`font-serif-display mt-1 text-3xl font-semibold sm:text-4xl ${
                  isLight ? 'text-rose-950' : 'text-rose-50'
                }`}
              >
                {t.gallery.heading}
              </h1>
            </div>

            <div
              className={`flex items-center gap-1.5 rounded-full border p-1 ${
                isLight
                  ? 'border-rose-200 bg-white/80'
                  : 'border-white/12 bg-[#110a20]/75'
              }`}
            >
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterMode === 'all'
                    ? isLight
                      ? 'bg-rose-600 text-white'
                      : 'bg-white/18 text-white'
                    : isLight
                      ? 'text-rose-900/70 hover:text-rose-950'
                      : 'text-rose-200/70 hover:text-white'
                }`}
              >
                {t.gallery.filterAll(content.memories.length)}
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('tree')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterMode === 'tree'
                    ? isLight
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-500/30 text-emerald-100'
                    : isLight
                      ? 'text-rose-900/70 hover:text-rose-950'
                      : 'text-rose-200/70 hover:text-white'
                }`}
              >
                <Trees className="h-3.5 w-3.5" />
                {t.gallery.filterTree(content.christmasMemories.length)}
              </button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {visibleMemories.map((memory, idx) => {
              const previewSrc = getMemoryPreviewSrc(memory);
              const tiltClass =
                idx % 4 === 0
                  ? '-rotate-1'
                  : idx % 4 === 1
                    ? 'rotate-1'
                    : idx % 4 === 2
                      ? '-rotate-[0.6deg]'
                      : 'rotate-[0.8deg]';
              const tapeColor =
                idx % 3 === 0
                  ? 'bg-rose-300/75'
                  : idx % 3 === 1
                    ? 'bg-amber-200/80'
                    : 'bg-sky-200/75';
              return (
                <button
                  key={memory.id}
                  type="button"
                  onClick={() => openMemoryById(memory.id, false)}
                  className={`group relative cursor-pointer overflow-visible rounded-2xl border border-rose-200/50 bg-[#faf6f0] p-2.5 pb-3.5 text-left text-[#2d242c] shadow-[0_14px_34px_rgba(0,0,0,0.22)] transition-all duration-300 hover:z-10 hover:rotate-0 hover:-translate-y-1.5 hover:shadow-2xl ${tiltClass}`}
                >
                  <span
                    className={`pointer-events-none absolute -top-2.5 left-1/2 h-4 w-12 -translate-x-1/2 -rotate-2 rounded-sm shadow-xs ${tapeColor}`}
                    aria-hidden="true"
                  />
                  <div className="overflow-hidden rounded-xl">
                    <img
                      src={previewSrc}
                      alt={memory.title}
                      loading="lazy"
                      className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <p className="font-serif-display mt-2.5 truncate text-base font-bold text-[#2b1f2a]">
                    {memory.title}
                  </p>
                  <p className="text-[10px] font-medium text-[#7d5e6c]">{memory.date}</p>
                </button>
              );
            })}
          </div>
        </section>

        <section
          className={`rounded-3xl border p-5 backdrop-blur-xl sm:p-6 ${
            isLight
              ? 'border-amber-300/60 bg-white/82 text-rose-950 shadow-md'
              : 'border-amber-300/20 bg-[#120a21]/80 text-rose-50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <h2 className="font-serif-display text-2xl font-semibold">
                {t.gallery.secretsHeading(foundEggIds.size, content.easterEggs.length)}
              </h2>
            </div>
            <span className={`text-xs ${isLight ? 'text-amber-700' : 'text-amber-200/75'}`}>
              {t.gallery.secretsSavedHint}
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {content.easterEggs.map((egg) => {
              const found = foundEggIds.has(egg.id);
              return (
                <div
                  key={egg.id}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 ${
                    found
                      ? isLight
                        ? 'border-emerald-300 bg-emerald-50'
                        : 'border-emerald-400/30 bg-emerald-500/10'
                      : isLight
                        ? 'border-rose-200/70 bg-rose-50/60'
                        : 'border-white/10 bg-white/4'
                  }`}
                >
                  {found ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <Circle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isLight ? 'text-rose-400' : 'text-rose-200/40'
                      }`}
                    />
                  )}
                  <div>
                    <p className="text-sm font-semibold">
                      {found ? egg.title : t.gallery.lockedSecretTitle}
                    </p>
                    <p
                      className={`mt-0.5 text-xs ${
                        isLight ? 'text-rose-900/75' : 'text-rose-100/70'
                      }`}
                    >
                      {found ? egg.bonusQuote : t.gallery.eggHints[egg.triggerKind]}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section
          className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 backdrop-blur-xl ${
            isLight
              ? 'border-rose-200 bg-white/82 text-rose-950 shadow-md'
              : 'border-white/12 bg-[#0e081a]/75 text-rose-50'
          }`}
        >
          <div className="flex items-start gap-3">
            <Cpu className="mt-0.5 h-5 w-5 text-rose-500" />
            <div>
              <h3 className="text-sm font-semibold">{t.gallery.perfHeading}</h3>
              <p className={`mt-0.5 text-xs ${isLight ? 'text-rose-800/75' : 'text-rose-200/70'}`}>
                {telemetry
                  ? `FPS: ${telemetry.fps} · Particles: ${telemetry.particleCount.toLocaleString('en-US')} · DPR: ${telemetry.dpr.toFixed(2)}x · Tier: ${telemetry.tier.toUpperCase()}`
                  : t.gallery.perfMeasuring}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleColorMode}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium ${
                isLight
                  ? 'border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200'
                  : 'border-amber-300/35 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
              }`}
            >
              {isLight ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {isLight ? t.gallery.modeNowLight : t.gallery.modeNowDark}
            </button>
            <button
              type="button"
              onClick={toggleBloom}
              className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium ${
                isLight
                  ? 'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100'
                  : 'border-white/15 bg-white/8 text-rose-100 hover:bg-white/15'
              }`}
            >
              {telemetry?.bloomEnabled ? t.gallery.bloomOn : t.gallery.bloomOff}
            </button>
            <button
              type="button"
              onClick={() => setActiveTheme(activeTheme === 'christmas' ? 'default' : 'christmas')}
              className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium ${
                isLight
                  ? 'border-emerald-300 bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                  : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
              }`}
            >
              {t.gallery.toggleChristmas(activeTheme === 'christmas')}
            </button>
            {content.config.profile.showStudioLink && (
              <button
                type="button"
                onClick={() => setLocation('/studio')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
              >
                <Wand2 className="h-3.5 w-3.5" />
                {t.gallery.openStudioBtn}
              </button>
            )}
            {showDevLab && (
              <a
                href={labHref}
                className={`inline-flex items-center gap-1 rounded-full border px-3.5 py-2 text-xs font-medium ${
                  isLight
                    ? 'border-rose-300 bg-white text-rose-800 hover:bg-rose-50'
                    : 'border-amber-300/35 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
                }`}
              >
                {t.gallery.labLink}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};

export default GalleryPage;
