import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useExperience } from '../state/experienceStore';

/**
 * Cinema-style Floating Whispers (Mục 2):
 * Softly fades poetic subtitle lines over the 3D scene when entering or switching seasonal moods,
 * dissolving away cleanly without heavy boxed chrome.
 */
export const FloatingWhispers: React.FC = () => {
  const { content, entered, colorMode, activeTheme, activeThemeVisual } = useExperience();
  const isLight = colorMode === 'light';
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const [whisperIndex, setWhisperIndex] = useState(0);
  const [showEntryLine, setShowEntryLine] = useState(true);

  const lines = activeThemeVisual.whispers.length > 0
    ? activeThemeVisual.whispers
    : [activeThemeVisual.tagline];

  useEffect(() => {
    setWhisperIndex(0);
  }, [activeTheme]);

  useEffect(() => {
    if (!entered) return;
    if (showEntryLine) {
      const t = window.setTimeout(() => setShowEntryLine(false), 6200);
      return () => window.clearTimeout(t);
    }
    const interval = window.setInterval(() => {
      setWhisperIndex((prev) => (prev + 1) % lines.length);
    }, 8500);
    return () => window.clearInterval(interval);
  }, [entered, showEntryLine, lines.length]);

  const activeText = showEntryLine
    ? content.config.profile.entryWhisper
    : lines[whisperIndex % lines.length];

  useEffect(() => {
    if (!entered || !textRef.current) return;
    const el = textRef.current;
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0, y: 10, letterSpacing: '0.06em' },
      { opacity: 0.94, y: 0, letterSpacing: '0.01em', duration: 1.15, ease: 'power2.out' }
    );
  }, [entered, activeText]);

  if (!entered || !activeText) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[116px] z-20 flex justify-center px-6 sm:top-[122px]"
    >
      <p
        ref={textRef}
        className={`font-serif-display max-w-xl text-center text-base italic sm:text-xl ${
          isLight
            ? 'text-rose-950 drop-shadow-[0_2px_12px_rgba(255,255,255,0.95)]'
            : 'text-rose-50/92 drop-shadow-[0_2px_16px_rgba(0,0,0,0.9)]'
        }`}
      >
        {activeText}
      </p>
    </div>
  );
};
