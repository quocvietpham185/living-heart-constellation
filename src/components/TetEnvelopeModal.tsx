import React, { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ChevronLeft, ChevronRight, Gift, Sparkles, X } from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';

export const TetEnvelopeModal: React.FC = () => {
  const {
    content,
    selectedTetEnvelope,
    openedTetEnvelopeIds,
    openTetEnvelopeById,
    closeTetEnvelope,
  } = useExperience();
  const { t } = useI18n();

  const cardRef = useRef<HTMLDivElement | null>(null);

  const currentIndex = useMemo(() => {
    if (!selectedTetEnvelope) return -1;
    return content.tetEnvelopes.findIndex((e) => e.id === selectedTetEnvelope.id);
  }, [content.tetEnvelopes, selectedTetEnvelope]);

  useEffect(() => {
    if (!selectedTetEnvelope) return;
    if (cardRef.current) {
      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 28, scale: 0.92, rotate: -1.5 },
        { opacity: 1, y: 0, scale: 1, rotate: 0, duration: 0.48, ease: 'back.out(1.4)' }
      );
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTetEnvelope();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedTetEnvelope, closeTetEnvelope]);

  if (!selectedTetEnvelope) return null;

  const total = content.tetEnvelopes.length;
  const goPrev = () => {
    if (currentIndex < 0) return;
    const prev = content.tetEnvelopes[(currentIndex - 1 + total) % total];
    if (prev) openTetEnvelopeById(prev.id);
  };
  const goNext = () => {
    if (currentIndex < 0) return;
    const next = content.tetEnvelopes[(currentIndex + 1) % total];
    if (next) openTetEnvelopeById(next.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={selectedTetEnvelope.title}
      onClick={closeTetEnvelope}
    >
      <div
        ref={cardRef}
        className="relative w-full max-w-md overflow-hidden rounded-[28px] border-2 border-amber-300/75 bg-gradient-to-b from-[#b91c1c] via-[#991b1b] to-[#6b1116] p-6 text-amber-50 shadow-[0_28px_90px_rgba(127,29,29,0.7)] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-amber-300/45"
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={closeTetEnvelope}
          className="absolute top-4 right-4 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/25 text-amber-100 hover:bg-black/45"
          aria-label={t.tetModal.closeLabel}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative z-10 flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/45 bg-amber-400/15 px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-amber-200 uppercase">
            <Sparkles className="h-3 w-3" />
            {t.tetModal.badge(openedTetEnvelopeIds.size, total)}
          </span>

          <div className="mt-4 flex h-24 w-24 items-center justify-center rounded-full border-4 border-amber-300 bg-gradient-to-b from-[#fef08a] to-[#eab308] p-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
            <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-amber-200 bg-[#8f181c]">
              <span className="font-serif-display text-3xl font-bold text-amber-200">
                {selectedTetEnvelope.calligraphy}
              </span>
            </div>
          </div>

          <h2 className="font-serif-display mt-3 text-2xl font-bold text-amber-100 sm:text-3xl">
            {selectedTetEnvelope.title}
          </h2>
          <p className="mt-0.5 text-xs font-medium tracking-wider text-amber-300/85">
            {t.tetModal.luckyLabel}: {selectedTetEnvelope.luckyNumber}
          </p>

          <div className="mt-4 w-full rounded-2xl border border-amber-200/70 bg-[#fff9eb] p-4 text-left text-[#3f1d18] shadow-inner">
            <p className="text-sm leading-relaxed font-medium">{selectedTetEnvelope.wish}</p>

            <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/50 bg-amber-100/70 px-3 py-2.5 text-xs font-semibold text-[#7f1d1d]">
              <Gift className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{selectedTetEnvelope.voucher}</span>
            </div>
          </div>

          <div className="mt-5 flex w-full items-center justify-between gap-2">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300/45 bg-black/20 px-3.5 py-2 text-xs font-medium text-amber-100 hover:bg-black/35"
            >
              <ChevronLeft className="h-4 w-4" />
              {t.tetModal.prevEnvelope}
            </button>
            <span className="text-xs text-amber-200/75">
              {currentIndex + 1} / {total}
            </span>
            <button
              type="button"
              onClick={goNext}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300/60 bg-amber-400/25 px-3.5 py-2 text-xs font-semibold text-amber-50 hover:bg-amber-400/35"
            >
              {t.tetModal.nextEnvelope}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
