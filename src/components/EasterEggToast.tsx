import React from 'react';
import { Sparkles, X } from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';

export const EasterEggToast: React.FC = () => {
  const { activeEggToast, dismissEggToast, foundEggIds, content, colorMode } = useExperience();
  const { t } = useI18n();

  if (!activeEggToast) return null;
  const isLight = colorMode === 'light';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-[106px] right-4 left-4 z-40 mx-auto max-w-md rounded-2xl border p-4 backdrop-blur-xl sm:right-6 sm:left-auto ${
        isLight
          ? 'border-amber-300 bg-white/94 text-rose-950 shadow-xl'
          : 'border-amber-300/35 bg-[#170c26]/92 text-rose-50 shadow-[0_14px_45px_rgba(251,191,36,0.22)]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-amber-500">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <p
              className={`text-[10px] font-semibold tracking-[0.16em] uppercase ${
                isLight ? 'text-amber-700' : 'text-amber-300'
              }`}
            >
              {t.toast.unlockedLabel(foundEggIds.size, content.easterEggs.length)}
            </p>
            <h3 className="font-serif-display text-lg font-semibold">
              {activeEggToast.title}
            </h3>
            <p className={`mt-0.5 text-xs ${isLight ? 'text-rose-900/80' : 'text-rose-100/80'}`}>
              {activeEggToast.message}
            </p>
            <p
              className={`mt-2 rounded-xl px-3 py-2 text-xs italic ${
                isLight ? 'bg-amber-50 text-amber-900' : 'bg-white/5 text-amber-100/90'
              }`}
            >
              {activeEggToast.bonusQuote}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissEggToast}
          className={`cursor-pointer rounded-full p-1 ${
            isLight
              ? 'text-rose-700/70 hover:bg-rose-100'
              : 'text-rose-200/60 hover:bg-white/10 hover:text-white'
          }`}
          aria-label={t.common.close}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
