import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { KeyRound, Lock, MailOpen, Sparkles, X } from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';
import { evaluateLetterUnlock } from '../content/contentLoader';
import type { LetterItem } from '../content/types';
import { VoiceNotePlayer } from '../components/VoiceNotePlayer';

export const LettersPage: React.FC = () => {
  const {
    content,
    colorMode,
    unlockedKeywords,
    unlockKeyword,
    foundEggIds,
    playSfx,
    setLetterModalOpen,
  } = useExperience();
  const { t } = useI18n();

  const isLight = colorMode === 'light';
  const [readingLetter, setReadingLetter] = useState<LetterItem | null>(null);
  const [keywordInputs, setKeywordInputs] = useState<Record<string, string>>({});
  const [keywordError, setKeywordError] = useState<Record<string, string | null>>({});
  const modalCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLetterModalOpen(readingLetter !== null);
    if (readingLetter && modalCardRef.current) {
      gsap.fromTo(
        modalCardRef.current,
        { opacity: 0, y: 26, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'power3.out' }
      );
    }
    return () => {
      setLetterModalOpen(false);
    };
  }, [readingLetter, setLetterModalOpen]);

  const handleOpenLetter = (letter: LetterItem) => {
    playSfx('envelope');
    setReadingLetter(letter);
  };

  const handleKeywordSubmit = async (letter: LetterItem, e: React.FormEvent) => {
    e.preventDefault();
    const raw = keywordInputs[letter.id] ?? '';
    const success = await unlockKeyword(raw);
    if (success) {
      setKeywordError((prev) => ({ ...prev, [letter.id]: null }));
      handleOpenLetter(letter);
    } else {
      setKeywordError((prev) => ({
        ...prev,
        [letter.id]: t.letters.keywordError,
      }));
    }
  };

  return (
    <main className="scroll-elegant fixed inset-0 z-20 overflow-y-auto px-4 pt-[124px] pb-[104px] sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-7 text-center">
          <p
            className={`text-xs font-semibold tracking-[0.2em] uppercase ${
              isLight ? 'text-rose-700' : 'text-amber-200/80'
            }`}
          >
            {t.letters.eyebrow}
          </p>
          <h1
            className={`font-serif-display mt-1 text-3xl font-semibold sm:text-4xl ${
              isLight ? 'text-rose-950' : 'text-rose-50'
            }`}
          >
            {t.letters.heading}
          </h1>
          <p
            className={`mx-auto mt-2 max-w-lg text-xs sm:text-sm ${
              isLight ? 'text-rose-900/75' : 'text-rose-100/70'
            }`}
          >
            {t.letters.subtitle}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {content.letters.map((letter) => {
            const status = evaluateLetterUnlock(letter, {
              unlockedKeywords,
              foundEasterEggCount: foundEggIds.size,
              messages: {
                invalidDate: t.letters.invalidDateMsg,
                unsupported: t.letters.unsupportedConditionMsg,
              },
            });

            return (
              <div
                key={letter.id}
                className={`flex flex-col justify-between rounded-3xl border p-5 backdrop-blur-xl transition-all ${
                  isLight
                    ? 'border-rose-200/90 bg-white/82 text-rose-950 shadow-md hover:border-rose-400'
                    : 'border-white/14 bg-[#120a21]/80 text-rose-50 hover:border-rose-200/35'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[11px] ${
                        isLight
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-white/12 bg-white/5 text-rose-200/80'
                      }`}
                    >
                      {letter.dateLabel}
                    </span>
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full shadow-lg"
                      style={{ backgroundColor: `${letter.sealColor}28`, color: letter.sealColor }}
                    >
                      {status.unlocked ? (
                        <MailOpen className="h-4 w-4" />
                      ) : (
                        <Lock className="h-4 w-4" />
                      )}
                    </span>
                  </div>

                  <h2 className="font-serif-display mt-3 text-2xl leading-snug font-semibold">
                    {letter.title}
                  </h2>
                  <p
                    className={`mt-1 text-xs ${isLight ? 'text-rose-800/75' : 'text-rose-100/70'}`}
                  >
                    {letter.subtitle}
                  </p>
                </div>

                <div className="mt-5">
                  {status.unlocked ? (
                    <button
                      type="button"
                      onClick={() => handleOpenLetter(letter)}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-rose-300/30 bg-gradient-to-r from-rose-500 to-pink-500 px-4 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-[1.01] active:scale-[0.99]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {t.letters.openEnvelopeBtn}
                    </button>
                  ) : letter.unlockCondition.kind === 'keyword' ? (
                    <form
                      onSubmit={(e) => void handleKeywordSubmit(letter, e)}
                      className="space-y-2"
                    >
                      <p
                        className={`text-[11px] leading-relaxed ${
                          isLight ? 'text-amber-800' : 'text-amber-200/85'
                        }`}
                      >
                        {status.reason}
                      </p>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <KeyRound
                            className={`pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 ${
                              isLight ? 'text-rose-500' : 'text-rose-200/50'
                            }`}
                          />
                          <input
                            type="text"
                            value={keywordInputs[letter.id] ?? ''}
                            onChange={(e) =>
                              setKeywordInputs((prev) => ({
                                ...prev,
                                [letter.id]: e.target.value,
                              }))
                            }
                            placeholder={t.letters.keywordPlaceholder}
                            className={`w-full rounded-xl border py-2 pr-3 pl-8 text-xs outline-none ${
                              isLight
                                ? 'border-rose-200 bg-rose-50/70 text-rose-950 placeholder-rose-400 focus:border-rose-400'
                                : 'border-white/15 bg-white/5 text-rose-50 placeholder-rose-200/40 focus:border-amber-300/60'
                            }`}
                          />
                        </div>
                        <button
                          type="submit"
                          className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                            isLight
                              ? 'border-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200'
                              : 'border-amber-300/40 bg-amber-400/20 text-amber-200 hover:bg-amber-400/30'
                          }`}
                        >
                          {t.letters.unlockBtn}
                        </button>
                      </div>
                      {keywordError[letter.id] && (
                        <p className="text-[11px] text-rose-500">{keywordError[letter.id]}</p>
                      )}
                    </form>
                  ) : (
                    <div
                      className={`rounded-2xl border px-3.5 py-2.5 text-[11px] leading-relaxed ${
                        isLight
                          ? 'border-rose-200 bg-rose-50/80 text-rose-800'
                          : 'border-white/10 bg-black/25 text-rose-200/75'
                      }`}
                    >
                      {status.reason}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {readingLetter && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={readingLetter.title}
          onClick={() => setReadingLetter(null)}
        >
          <div
            ref={modalCardRef}
            className={`relative max-h-[86dvh] w-full max-w-xl overflow-y-auto rounded-3xl border p-6 shadow-[0_24px_90px_rgba(0,0,0,0.65)] sm:p-8 ${
              isLight
                ? 'border-amber-200/70 bg-gradient-to-b from-[#fffbf5] to-[#f8efe3] text-[#322229]'
                : 'border-rose-200/20 bg-gradient-to-b from-[#1a1029] to-[#110a1d] text-rose-50'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setReadingLetter(null)}
              className={`absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full ${
                isLight
                  ? 'bg-black/10 text-[#322229] hover:bg-black/20'
                  : 'bg-white/10 text-rose-100 hover:bg-white/20'
              }`}
              aria-label={t.common.close}
            >
              <X className="h-4 w-4" />
            </button>

            <p
              className={`text-xs font-semibold tracking-[0.18em] uppercase ${
                isLight ? 'text-rose-600/80' : 'text-amber-300/85'
              }`}
            >
              {readingLetter.dateLabel}
            </p>
            <h2 className="font-serif-display mt-1 pr-8 text-2xl font-bold sm:text-3xl">
              {readingLetter.title}
            </h2>

            <div
              className={`mt-5 space-y-4 text-sm leading-7 sm:text-base ${
                isLight ? 'text-[#45313a]' : 'text-rose-100/90'
              }`}
            >
              {readingLetter.body.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="mt-6">
              <VoiceNotePlayer
                key={readingLetter.id}
                voiceNoteUrl={readingLetter.voiceNoteUrl}
                transcript={readingLetter.voiceTranscript ?? `“${readingLetter.subtitle}”`}
                label={t.letters.voiceLabel}
                tone={isLight ? 'parchment' : 'dark'}
              />
            </div>

            <p
              className={`font-serif-display mt-7 text-right text-xl italic ${
                isLight ? 'text-rose-800' : 'text-rose-300'
              }`}
            >
              — {readingLetter.signature}
            </p>
          </div>
        </div>
      )}
    </main>
  );
};

export default LettersPage;
