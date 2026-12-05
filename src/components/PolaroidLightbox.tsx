import React, { useEffect, useMemo } from 'react';
import { Calendar, ChevronLeft, ChevronRight, MapPin, Trees, X } from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';
import { getMemoryPreviewSrc } from '../content/placeholderArtwork';
import { VoiceNotePlayer } from './VoiceNotePlayer';

export const PolaroidLightbox: React.FC = () => {
  const { content, colorMode, selectedMemory, openMemoryById, closeMemory } = useExperience();
  const { t } = useI18n();
  const isLight = colorMode === 'light';

  const currentIndex = useMemo(() => {
    if (!selectedMemory) return -1;
    return content.memories.findIndex((m) => m.id === selectedMemory.id);
  }, [content.memories, selectedMemory]);

  useEffect(() => {
    if (!selectedMemory) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMemory();
      if (e.key === 'ArrowRight' && currentIndex >= 0) {
        const next = content.memories[(currentIndex + 1) % content.memories.length];
        if (next) openMemoryById(next.id, false);
      }
      if (e.key === 'ArrowLeft' && currentIndex >= 0) {
        const prev =
          content.memories[
            (currentIndex - 1 + content.memories.length) % content.memories.length
          ];
        if (prev) openMemoryById(prev.id, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedMemory, currentIndex, content.memories, openMemoryById, closeMemory]);

  if (!selectedMemory) return null;

  const previewSrc = getMemoryPreviewSrc(selectedMemory);
  const goPrev = () => {
    if (currentIndex < 0) return;
    const prev =
      content.memories[(currentIndex - 1 + content.memories.length) % content.memories.length];
    if (prev) openMemoryById(prev.id, false);
  };
  const goNext = () => {
    if (currentIndex < 0) return;
    const next = content.memories[(currentIndex + 1) % content.memories.length];
    if (next) openMemoryById(next.id, false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={selectedMemory.title}
      onClick={closeMemory}
    >
      <div
        className={`relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-4 shadow-2xl sm:p-6 ${
          isLight
            ? 'border-rose-200 bg-[#fff9fb]/96 text-rose-950'
            : 'border-rose-200/20 bg-[#120b1f]/95 text-rose-50'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeMemory}
          className="absolute top-4 right-4 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/50 text-rose-100 transition-colors hover:bg-white/20"
          aria-label={t.lightbox.closeLabel}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="overflow-hidden rounded-2xl bg-[#faf6f0] p-2.5 pb-4 text-[#2d242c] shadow-lg sm:p-3.5 sm:pb-5">
          {selectedMemory.videoUrl ? (
            <video
              src={selectedMemory.videoUrl}
              poster={previewSrc}
              controls
              playsInline
              className="aspect-[4/3] w-full rounded-xl bg-black object-cover"
            />
          ) : (
            <img
              src={previewSrc}
              alt={selectedMemory.title}
              className="aspect-[4/3] w-full rounded-xl object-cover"
            />
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <h2 className="font-serif-display text-xl font-bold text-[#2b1f2a] sm:text-2xl">
              {selectedMemory.title}
            </h2>
            <span className="text-xs font-semibold tracking-wide text-[#7d5e6c]">
              {selectedMemory.date}
            </span>
          </div>
          <p className="mt-1 px-1 text-xs italic text-[#634c57] sm:text-sm">
            “{selectedMemory.caption}”
          </p>
        </div>

        <div className="mt-4 space-y-3 px-1">
          <div
            className={`flex flex-wrap items-center gap-3 text-xs ${
              isLight ? 'text-rose-700' : 'text-rose-200/75'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-rose-500" />
              {selectedMemory.date}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-rose-500" />
              {selectedMemory.location}
            </span>
            {selectedMemory.hangOnChristmasTree && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 ${
                  isLight ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-500/15 text-emerald-300'
                }`}
              >
                <Trees className="h-3 w-3" />
                {t.lightbox.christmasBadge}
              </span>
            )}
          </div>

          <p className={`text-sm leading-relaxed ${isLight ? 'text-slate-700' : 'text-rose-50/90'}`}>
            {selectedMemory.story}
          </p>

          <VoiceNotePlayer
            key={selectedMemory.id}
            voiceNoteUrl={selectedMemory.voiceNoteUrl}
            transcript={selectedMemory.voiceTranscript}
            label={t.lightbox.voiceLabel}
            tone={isLight ? 'parchment' : 'dark'}
            compact
          />

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={goPrev}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3.5 py-2 text-xs font-medium ${
                isLight
                  ? 'border-rose-200 bg-white text-rose-900 hover:bg-rose-50'
                  : 'border-white/15 bg-white/5 text-rose-100 hover:bg-white/12'
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
              {t.lightbox.prevMemory}
            </button>
            <span className={`text-xs ${isLight ? 'text-rose-700/70' : 'text-rose-200/55'}`}>
              {currentIndex + 1} / {content.memories.length}
            </span>
            <button
              type="button"
              onClick={goNext}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3.5 py-2 text-xs font-medium ${
                isLight
                  ? 'border-rose-200 bg-white text-rose-900 hover:bg-rose-50'
                  : 'border-white/15 bg-white/5 text-rose-100 hover:bg-white/12'
              }`}
            >
              {t.lightbox.nextMemory}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
