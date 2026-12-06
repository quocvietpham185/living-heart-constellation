import React from 'react';
import { useLocation } from 'wouter';
import { Disc3, Feather, Flower, Flower2, Gift, Sparkles, Trees } from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';
import { FloatingWhispers } from '../components/FloatingWhispers';

export const HomePage: React.FC = () => {
  const {
    content,
    entered,
    colorMode,
    activeTheme,
    activeThemeVisual,
    openedTetEnvelopeIds,
    openTetEnvelopeById,
  } = useExperience();
  const { t } = useI18n();
  const [, setLocation] = useLocation();

  if (!entered) return null;
  const isLight = colorMode === 'light';
  const hintText = t.home.hints[activeTheme];

  const openNextUnopenedEnvelope = () => {
    const next =
      content.tetEnvelopes.find((e) => !openedTetEnvelopeIds.has(e.id)) ??
      content.tetEnvelopes[0];
    if (next) openTetEnvelopeById(next.id);
  };

  return (
    <>
      <FloatingWhispers />
      <main className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-end gap-2 px-4 pb-[144px] sm:pb-[102px]">
        {activeTheme === 'tet' && (
          <button
            type="button"
            onClick={openNextUnopenedEnvelope}
            className="pointer-events-auto inline-flex cursor-pointer items-center gap-2 rounded-full border border-amber-300/75 bg-gradient-to-r from-[#b91c1c] to-[#dc2626] px-4 py-2 text-xs font-semibold text-amber-100 shadow-[0_10px_28px_rgba(153,27,27,0.45)] transition-transform hover:scale-105 active:scale-95"
          >
            <Gift className="h-4 w-4 text-amber-300" />
            <span>{t.home.openNextEnvelope(openedTetEnvelopeIds.size, content.tetEnvelopes.length)}</span>
          </button>
        )}

        <div
          className={`max-w-lg rounded-2xl border px-4 py-2.5 text-center backdrop-blur-md transition-colors ${
            isLight
              ? 'border-rose-200/90 bg-white/78 text-rose-950 shadow-md'
              : 'border-white/10 bg-[#090514]/55 text-rose-50'
          }`}
        >
          <p className="font-serif-display text-base font-medium sm:text-lg">
            {activeThemeVisual.tagline}
          </p>
          <p
            className={`mt-1 flex items-center justify-center gap-1.5 text-[11px] ${
              isLight ? 'text-rose-800/75' : 'text-rose-200/70'
            }`}
          >
            {activeTheme === 'tet' ? (
              <Flower2 className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            ) : activeTheme === 'christmas' ? (
              <Trees className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            ) : activeTheme === 'rose' ? (
              <Flower className="h-3.5 w-3.5 shrink-0 text-rose-500" />
            ) : activeTheme === 'sakura' ? (
              <Feather className="h-3.5 w-3.5 shrink-0 text-pink-400" />
            ) : activeTheme === 'musicbox' ? (
              <Disc3 className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            )}
            <span>{hintText}</span>
          </p>
        </div>

        {/* Ethical, toggleable recipient-to-creator attribution loop */}
        {content.config.profile.showPoweredBy && content.config.profile.showStudioLink && (
          <button
            type="button"
            onClick={() => setLocation('/studio')}
            className={`pointer-events-auto cursor-pointer rounded-full px-2.5 py-0.5 text-[10px] transition-opacity hover:opacity-100 ${
              isLight
                ? 'text-rose-900/55 hover:text-rose-900'
                : 'text-rose-200/45 hover:text-rose-100'
            }`}
          >
            {t.home.poweredByPrefix}{' '}
            <span className="underline underline-offset-2">{t.home.poweredByLink}</span>
          </button>
        )}
      </main>
    </>
  );
};
