import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pause,
  Play,
  Sparkles,
  Trees,
} from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';
import { getChapterMotionSpec } from '../shared/timeline/choreography';
import { AnimatedMemoryFrame } from '../components/AnimatedMemoryFrame';
import { VoiceNotePlayer } from '../components/VoiceNotePlayer';

const SLIDESHOW_DURATION_MS = 5500;

export const TimelinePage: React.FC = () => {
  const { content, colorMode, selectedMemory, openMemoryById, playSfx } = useExperience();
  const { t } = useI18n();
  const memories = content.memories;
  const isLight = colorMode === 'light';

  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [autoProgress, setAutoProgress] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const textBlockRef = useRef<HTMLDivElement | null>(null);
  const photoBlockRef = useRef<HTMLDivElement | null>(null);
  const footerBlockRef = useRef<HTMLDivElement | null>(null);
  const wheelLockRef = useRef(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const safeIndex = memories.length > 0 ? activeIndex % memories.length : 0;
  const memory = memories[safeIndex];

  const motionSpec = useMemo(
    () =>
      getChapterMotionSpec(
        safeIndex,
        memory?.artworkTheme ?? 'starlight',
        t.timeline.effects
      ),
    [safeIndex, memory?.artworkTheme, t.timeline.effects]
  );

  const motionSpecRef = useRef(motionSpec);
  motionSpecRef.current = motionSpec;

  const goToChapter = useCallback(
    (nextIndex: number) => {
      if (memories.length === 0) return;
      const wrapped = ((nextIndex % memories.length) + memories.length) % memories.length;
      if (wrapped === safeIndex) return;
      playSfx('chime');
      setAutoProgress(0);
      setActiveIndex(wrapped);
    },
    [safeIndex, memories.length, playSfx]
  );

  useEffect(() => {
    const textEl = textBlockRef.current;
    const photoEl = photoBlockRef.current;
    const footerEl = footerBlockRef.current;
    if (!textEl || !photoEl || !footerEl) return;

    const spec = motionSpecRef.current;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline();

      tl.fromTo(
        textEl,
        { opacity: 0, x: spec.textOffset.x, y: spec.textOffset.y },
        {
          opacity: 1,
          x: 0,
          y: 0,
          duration: 0.56,
          ease: 'power3.out',
          clearProps: 'transform',
        },
        0
      );

      tl.fromTo(
        photoEl,
        {
          opacity: 0,
          x: spec.photoOffset.x,
          y: spec.photoOffset.y,
          scale: 0.9,
          rotate: spec.photoOffset.x >= 0 ? 3 : -3,
        },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          rotate: 0,
          duration: 0.7,
          ease: 'back.out(1.2)',
          clearProps: 'transform',
        },
        spec.photoDelaySeconds
      );

      tl.fromTo(
        footerEl,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.42, ease: 'power2.out', clearProps: 'transform' },
        spec.photoDelaySeconds + 0.3
      );
    }, stageRef);

    return () => {
      ctx.revert();
    };
  }, [safeIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedMemory !== null) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        setAutoPlay(false);
        setAutoProgress(0);
        goToChapter(safeIndex + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        setAutoPlay(false);
        setAutoProgress(0);
        goToChapter(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [safeIndex, goToChapter, selectedMemory]);

  useEffect(() => {
    if (!autoPlay || selectedMemory !== null || memories.length <= 1) {
      if (!autoPlay) setAutoProgress(0);
      return;
    }

    let rafId = 0;
    let startTime = performance.now();

    const step = (now: number) => {
      if (document.hidden) {
        startTime = now - (autoProgress / 100) * SLIDESHOW_DURATION_MS;
        rafId = window.requestAnimationFrame(step);
        return;
      }

      const elapsed = now - startTime;
      const pct = Math.min(100, (elapsed / SLIDESHOW_DURATION_MS) * 100);
      setAutoProgress(pct);

      if (elapsed >= SLIDESHOW_DURATION_MS) {
        playSfx('chime');
        setAutoProgress(0);
        setActiveIndex((prev) => (prev + 1) % memories.length);
        return;
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, safeIndex, selectedMemory, memories.length, playSfx]);

  if (!memory) return null;

  const handleWheel = (e: React.WheelEvent) => {
    const now = performance.now();
    if (now - wheelLockRef.current < 620) return;
    if (Math.abs(e.deltaY) < 28 && Math.abs(e.deltaX) < 28) return;

    wheelLockRef.current = now;
    setAutoPlay(false);
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    goToChapter(delta > 0 ? safeIndex + 1 : safeIndex - 1);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStartRef.current;
    const touch = e.changedTouches[0];
    swipeStartRef.current = null;
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 52) return;

    setAutoPlay(false);
    if (Math.abs(dx) >= Math.abs(dy)) {
      goToChapter(dx < 0 ? safeIndex + 1 : safeIndex - 1);
    } else {
      goToChapter(dy < 0 ? safeIndex + 1 : safeIndex - 1);
    }
  };

  const directionBadge =
    motionSpec.textDirection === 'from-left' || motionSpec.textDirection === 'from-right'
      ? t.timeline.sweepHorizontal
      : t.timeline.sweepVertical;

  return (
    <main
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="scroll-elegant fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto px-4 pt-[118px] pb-[96px] sm:px-8"
    >
      <div ref={stageRef} className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold tracking-[0.16em] uppercase ${
                isLight
                  ? 'border-rose-300 bg-rose-100/90 text-rose-700'
                  : 'border-rose-300/30 bg-rose-500/15 text-rose-200'
              }`}
            >
              {t.timeline.chapterBadge(safeIndex + 1, memories.length)}
            </span>
            <span
              className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] sm:inline-flex ${
                isLight
                  ? 'border-rose-200 bg-white/75 text-rose-700'
                  : 'border-white/12 bg-white/5 text-rose-200/75'
              }`}
            >
              <Sparkles className="h-3 w-3 text-amber-500" />
              {directionBadge}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setAutoPlay((prev) => {
                const next = !prev;
                if (next) playSfx('sparkle');
                return next;
              });
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
              autoPlay
                ? isLight
                  ? 'border-rose-400 bg-rose-600 text-white shadow-md'
                  : 'border-amber-300/60 bg-amber-400/25 text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.28)]'
                : isLight
                  ? 'border-rose-200 bg-white/85 text-rose-800 hover:bg-rose-50'
                  : 'border-white/15 bg-white/10 text-rose-100 hover:bg-white/18'
            }`}
          >
            {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{autoPlay ? t.timeline.autoplayActive : t.timeline.autoplayIdle}</span>
          </button>
        </div>

        <div
          className={`mb-4 h-1 w-full overflow-hidden rounded-full transition-opacity duration-300 ${
            autoPlay ? 'opacity-100' : 'opacity-0'
          } ${isLight ? 'bg-rose-200/80' : 'bg-white/12'}`}
          aria-hidden={!autoPlay}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-400 to-amber-300 transition-[width] duration-75"
            style={{ width: `${autoProgress}%` }}
          />
        </div>

        <div className="grid items-center gap-6 lg:grid-cols-12 lg:gap-8">
          <div
            ref={textBlockRef}
            className={`rounded-3xl border p-5 backdrop-blur-xl sm:p-7 lg:col-span-6 ${
              isLight
                ? 'border-rose-200/80 bg-white/82 text-slate-800 shadow-[0_18px_50px_rgba(190,24,93,0.12)]'
                : 'border-white/12 bg-[#110a20]/76 text-rose-50 shadow-[0_18px_50px_rgba(0,0,0,0.45)]'
            }`}
          >
            <div
              className={`flex flex-wrap items-center gap-2.5 text-xs ${
                isLight ? 'text-rose-700/85' : 'text-rose-200/75'
              }`}
            >
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-rose-500" />
                {memory.date}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-rose-500" />
                {memory.location}
              </span>
              {memory.hangOnChristmasTree && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    isLight
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-emerald-500/18 text-emerald-200'
                  }`}
                >
                  <Trees className="h-3 w-3" />
                  {t.timeline.christmasTag}
                </span>
              )}
            </div>

            <h1
              className={`font-serif-display mt-3 text-3xl leading-tight font-semibold sm:text-4xl ${
                isLight ? 'text-rose-950' : 'text-rose-50'
              }`}
            >
              {memory.title}
            </h1>

            <p
              className={`mt-3 text-sm leading-relaxed font-medium italic sm:text-base ${
                isLight ? 'text-rose-700' : 'text-amber-100/92'
              }`}
            >
              “{memory.caption}”
            </p>

            <p
              className={`mt-3 text-xs leading-relaxed sm:text-sm ${
                isLight ? 'text-slate-700' : 'text-rose-100/85'
              }`}
            >
              {memory.story}
            </p>

            <div ref={footerBlockRef} className="mt-5">
              <VoiceNotePlayer
                key={memory.id}
                voiceNoteUrl={memory.voiceNoteUrl}
                transcript={memory.voiceTranscript}
                label={t.timeline.voiceLabel}
                tone={isLight ? 'parchment' : 'dark'}
                compact
              />
            </div>
          </div>

          <div ref={photoBlockRef} className="lg:col-span-6">
            <AnimatedMemoryFrame
              memory={memory}
              effectLabel={motionSpec.gifEffectLabel}
              onExpand={() => openMemoryById(memory.id, false)}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setAutoPlay(false);
              goToChapter(safeIndex - 1);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium backdrop-blur-md transition-colors ${
              isLight
                ? 'border-rose-200 bg-white/85 text-rose-900 hover:bg-rose-50'
                : 'border-white/15 bg-[#0e081c]/75 text-rose-100 hover:bg-white/14'
            }`}
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{t.timeline.prevChapter}</span>
          </button>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Chapter rail">
            {memories.map((item, idx) => {
              const isCurrent = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`${item.title}`}
                  onClick={() => {
                    setAutoPlay(false);
                    goToChapter(idx);
                  }}
                  className={`h-2 cursor-pointer rounded-full transition-all ${
                    isCurrent
                      ? 'w-7 bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.7)]'
                      : isLight
                        ? 'w-2 bg-rose-300/70 hover:bg-rose-400'
                        : 'w-2 bg-white/25 hover:bg-white/50'
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setAutoPlay(false);
              goToChapter(safeIndex + 1);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium backdrop-blur-md transition-colors ${
              isLight
                ? 'border-rose-400 bg-rose-600 text-white hover:bg-rose-700'
                : 'border-rose-300/35 bg-rose-500/20 text-rose-50 hover:bg-rose-500/35'
            }`}
          >
            <span>{t.timeline.nextChapter}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </main>
  );
};

export default TimelinePage;
