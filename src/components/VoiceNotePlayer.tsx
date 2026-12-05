import React, { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Volume1 } from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';

interface VoiceNotePlayerProps {
  voiceNoteUrl: string | null;
  transcript: string | null;
  label?: string;
  compact?: boolean;
  tone?: 'dark' | 'parchment';
}

const WAVE_BARS = [0.35, 0.72, 0.55, 0.95, 0.6, 0.85, 0.42, 0.9, 0.65, 0.78, 0.48, 0.82];

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  voiceNoteUrl,
  transcript,
  label,
  compact = false,
  tone = 'dark',
}) => {
  const { setVoiceDucking, playDemoVoiceCadence } = useExperience();
  const { t } = useI18n();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stopDemoRef = useRef<(() => void) | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (stopDemoRef.current) {
        stopDemoRef.current();
        stopDemoRef.current = null;
      }
      setVoiceDucking(false);
    };
  }, [setVoiceDucking, voiceNoteUrl]);

  useEffect(() => {
    if (!isPlaying || voiceNoteUrl) return;
    const start = performance.now();
    const id = window.setInterval(() => {
      const pct = Math.min(100, ((performance.now() - start) / 3600) * 100);
      setProgress(pct);
    }, 60);
    return () => window.clearInterval(id);
  }, [isPlaying, voiceNoteUrl]);

  const handleToggle = () => {
    if (voiceNoteUrl) {
      const audio = audioRef.current;
      if (!audio) return;
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
        setVoiceDucking(false);
      } else {
        setVoiceDucking(true);
        void audio.play().then(
          () => setIsPlaying(true),
          () => {
            setIsPlaying(false);
            setVoiceDucking(false);
          }
        );
      }
      return;
    }

    if (isPlaying) {
      stopDemoRef.current?.();
      stopDemoRef.current = null;
      setIsPlaying(false);
      setProgress(0);
    } else {
      setIsPlaying(true);
      setProgress(0);
      stopDemoRef.current = playDemoVoiceCadence(() => {
        stopDemoRef.current = null;
        setIsPlaying(false);
        setProgress(0);
      });
    }
  };

  const isParchment = tone === 'parchment';
  const resolvedLabel = label ?? t.voice.defaultLabel;

  return (
    <div
      className={`rounded-2xl border transition-colors ${
        isParchment
          ? 'border-rose-900/15 bg-rose-950/6 text-[#35202a]'
          : 'border-rose-200/18 bg-white/6 text-rose-50'
      } ${compact ? 'p-3' : 'p-3.5'}`}
    >
      {voiceNoteUrl && (
        <audio
          ref={audioRef}
          src={voiceNoteUrl}
          preload="none"
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            if (el.duration > 0) {
              setProgress((el.currentTime / el.duration) * 100);
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            setProgress(0);
            setVoiceDucking(false);
          }}
        />
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleToggle}
          className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-md transition-transform hover:scale-105 active:scale-95 ${
            isParchment
              ? 'bg-rose-600 text-white'
              : 'bg-gradient-to-br from-rose-500 to-pink-500 text-white'
          }`}
          aria-label={isPlaying ? t.voice.pauseLabel : t.voice.playLabel}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4 translate-x-[1px]" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold">
              <Mic className="h-3.5 w-3.5 text-rose-400" />
              <span>{resolvedLabel}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[10px] ${
                isParchment ? 'text-rose-800/70' : 'text-amber-200/80'
              }`}
            >
              <Volume1 className="h-3 w-3" />
              {isPlaying
                ? t.voice.duckingOn
                : voiceNoteUrl
                  ? t.voice.duckingReady
                  : t.voice.duckingDemo}
            </span>
          </div>

          <div className="mt-2 flex h-5 items-center gap-1" aria-hidden="true">
            {WAVE_BARS.map((heightRatio, idx) => {
              const barPct = (idx / WAVE_BARS.length) * 100;
              const filled = barPct <= progress;
              return (
                <span
                  key={idx}
                  className={`flex-1 rounded-full transition-all duration-150 ${
                    isPlaying ? 'animate-eq-bar' : ''
                  } ${
                    filled
                      ? 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.65)]'
                      : isParchment
                        ? 'bg-rose-900/20'
                        : 'bg-white/20'
                  }`}
                  style={{
                    height: `${Math.round(heightRatio * 100)}%`,
                    animationDelay: `${idx * 0.08}s`,
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {transcript && (
        <p
          className={`mt-2.5 border-t pt-2 text-xs leading-relaxed italic ${
            isParchment
              ? 'border-rose-900/10 text-[#5a3b47]'
              : 'border-white/10 text-rose-100/85'
          } ${isPlaying ? 'opacity-100' : 'opacity-80'}`}
        >
          {transcript}
        </p>
      )}
    </div>
  );
};
