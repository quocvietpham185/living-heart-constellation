import { Howl, Howler } from 'howler';
import type { SeasonalThemeId } from '../theme/themeResolver';
import type { AmbientSoundKind, MusicTrackItem } from '../../content/types';
import { clamp } from '../geometry/mathUtils';

export type SfxKind = 'chime' | 'envelope' | 'heartbeat' | 'sparkle' | 'unlock';

export interface AudioEnergySnapshot {
  bass: number;
  mid: number;
  overall: number;
}

export interface AudioPlayerState {
  unlocked: boolean;
  muted: boolean;
  playing: boolean;
  volume: number;
  ambientEnabled: boolean;
  ducked: boolean;
  trackIndex: number;
  currentTrack: MusicTrackItem | null;
}

/**
 * Pure helper to extract normalized bass/mid/overall energy from FFT byte frequency bins.
 * Exported for deterministic unit testing.
 */
export function computeAudioEnergyBands(bins: Uint8Array): AudioEnergySnapshot {
  if (bins.length === 0) {
    return { bass: 0, mid: 0, overall: 0 };
  }
  const bassEnd = Math.max(1, Math.min(bins.length, Math.floor(bins.length * 0.14)));
  const midEnd = Math.max(bassEnd + 1, Math.min(bins.length, Math.floor(bins.length * 0.48)));

  let bassSum = 0;
  for (let i = 0; i < bassEnd; i++) bassSum += bins[i];
  let midSum = 0;
  for (let i = bassEnd; i < midEnd; i++) midSum += bins[i];
  let totalSum = bassSum + midSum;
  for (let i = midEnd; i < bins.length; i++) totalSum += bins[i];

  const bass = clamp(bassSum / (bassEnd * 255), 0, 1);
  const mid = clamp(midSum / (Math.max(1, midEnd - bassEnd) * 255), 0, 1);
  const overall = clamp(totalSum / (bins.length * 255), 0, 1);
  return { bass, mid, overall };
}

/**
 * Upgraded Audio Engine (Mục 1 + Mục 2):
 * - Playlist per seasonal theme (Howler.js MP3 crossfade + lush polyphonic Web Audio fallback).
 * - Real-time Web Audio AnalyserNode computing bass/mid energy for Audio-Reactive 3D particles.
 * - Optional Ambient Layer (winter wind, cozy rain, subtle heartbeat, festive shimmer).
 * - Automatic Music Ducking (smoothly lowers BGM to 20% while playing a Voice Note, restores after).
 */
export class SoundEngine {
  private unlocked = false;
  private muted = false;
  private playing = false;
  private volume = 0.65;
  private duckFactor = 1.0;
  private ambientEnabled = false;

  private currentTheme: SeasonalThemeId = 'default';
  private trackIndex = 0;
  private playlists: Partial<Record<SeasonalThemeId, MusicTrackItem[]>> = {};
  private ambientKinds: Partial<Record<SeasonalThemeId, AmbientSoundKind>> = {};

  private activeHowl: Howl | null = null;
  private audioCtx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  private synthTimer: number | null = null;
  private synthStep = 0;
  private ambientCleanup: (() => void) | null = null;
  private smoothedEnergy: AudioEnergySnapshot = { bass: 0, mid: 0, overall: 0 };
  private syntheticPulsePeak = 0;

  private listeners = new Set<(state: AudioPlayerState) => void>();

  public configureThemeAudio(
    playlists: Partial<Record<SeasonalThemeId, MusicTrackItem[]>>,
    ambientKinds: Partial<Record<SeasonalThemeId, AmbientSoundKind>>
  ): void {
    this.playlists = { ...playlists };
    this.ambientKinds = { ...ambientKinds };
    this.emitState();
  }

  public subscribe(listener: (state: AudioPlayerState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): AudioPlayerState {
    const list = this.playlists[this.currentTheme] ?? [];
    const safeIdx = list.length > 0 ? this.trackIndex % list.length : 0;
    return {
      unlocked: this.unlocked,
      muted: this.muted,
      playing: this.playing,
      volume: this.volume,
      ambientEnabled: this.ambientEnabled,
      ducked: this.duckFactor < 0.85,
      trackIndex: safeIdx,
      currentTrack: list[safeIdx] ?? null,
    };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  private ensureAudioGraph(): AudioContext | null {
    const AudioContextCtor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;

    if (!this.audioCtx) {
      const ctx = new AudioContextCtor();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;

      const musicBus = ctx.createGain();
      musicBus.gain.value = this.volume;

      const ambientBus = ctx.createGain();
      ambientBus.gain.value = this.ambientEnabled ? 0.28 : 0.0001;

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.9;

      musicBus.connect(analyser);
      analyser.connect(ctx.destination);
      ambientBus.connect(ctx.destination);
      sfxBus.connect(ctx.destination);

      this.audioCtx = ctx;
      this.analyser = analyser;
      this.musicBus = musicBus;
      this.ambientBus = ambientBus;
      this.sfxBus = sfxBus;
      this.freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    }

    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  public unlock(theme: SeasonalThemeId = this.currentTheme): void {
    this.unlocked = true;
    this.currentTheme = theme;
    this.trackIndex = 0;
    this.playing = true;
    this.ensureAudioGraph();
    Howler.mute(this.muted);
    this.startCurrentTrack();
    if (this.ambientEnabled) {
      this.startAmbientLayer();
    }
    this.emitState();
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    Howler.mute(mute);
    this.applyEffectiveMusicGain(0.18);
    if (mute) {
      this.stopSynthLoop();
      this.stopAmbientLayer();
    } else if (this.unlocked && this.playing) {
      this.startCurrentTrack();
      if (this.ambientEnabled) this.startAmbientLayer();
    }
    this.emitState();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public togglePlayPause(): void {
    if (!this.unlocked) {
      this.unlock(this.currentTheme);
      return;
    }
    this.playing = !this.playing;
    if (this.playing) {
      if (this.activeHowl) {
        this.activeHowl.play();
      } else {
        this.startCurrentTrack();
      }
      if (this.ambientEnabled) this.startAmbientLayer();
    } else {
      this.activeHowl?.pause();
      this.stopSynthLoop();
      this.stopAmbientLayer();
    }
    this.emitState();
  }

  public setVolume(nextVol: number): void {
    this.volume = clamp(nextVol, 0, 1);
    this.applyEffectiveMusicGain(0.15);
    this.emitState();
  }

  public nextTrack(step = 1): void {
    const list = this.playlists[this.currentTheme] ?? [];
    if (list.length <= 1) return;
    this.trackIndex = (this.trackIndex + step + list.length) % list.length;
    if (this.unlocked && this.playing && !this.muted) {
      this.startCurrentTrack();
    }
    this.emitState();
  }

  public switchTheme(theme: SeasonalThemeId): void {
    this.currentTheme = theme;
    this.trackIndex = 0;
    if (this.unlocked && this.playing && !this.muted) {
      this.startCurrentTrack();
      if (this.ambientEnabled) {
        this.startAmbientLayer();
      }
    }
    this.emitState();
  }

  public toggleAmbient(): boolean {
    this.ambientEnabled = !this.ambientEnabled;
    if (this.unlocked && this.playing && !this.muted) {
      if (this.ambientEnabled) {
        this.startAmbientLayer();
      } else {
        this.stopAmbientLayer();
      }
    }
    this.emitState();
    return this.ambientEnabled;
  }

  /**
   * Auto-Ducking for Voice Notes:
   * Smoothly lowers BGM volume to 20% while a voice note is playing, then swells back cleanly.
   */
  public setVoiceDucking(ducked: boolean): void {
    this.duckFactor = ducked ? 0.2 : 1.0;
    this.applyEffectiveMusicGain(0.4);
    this.emitState();
  }

  /**
   * Sampled every frame by SceneEngine to drive Audio-Reactive 3D particles.
   */
  public sampleAudioEnergy(): AudioEnergySnapshot {
    if (!this.unlocked || this.muted || !this.playing || document.hidden) {
      this.smoothedEnergy.bass *= 0.88;
      this.smoothedEnergy.mid *= 0.88;
      this.smoothedEnergy.overall *= 0.88;
      return this.smoothedEnergy;
    }

    let rawBass = 0;
    let rawMid = 0;
    let rawOverall = 0;

    if (this.analyser) {
      this.analyser.getByteFrequencyData(this.freqBins);
      const bands = computeAudioEnergyBands(this.freqBins);
      rawBass = bands.bass;
      rawMid = bands.mid;
      rawOverall = bands.overall;
    }

    // Blend subtle beat envelope when HTML5 Howl (which bypasses WebAudio bus) is active
    this.syntheticPulsePeak *= 0.92;
    const targetBass = clamp(Math.max(rawBass * 1.65, this.syntheticPulsePeak), 0, 1);
    const targetMid = clamp(Math.max(rawMid * 1.5, this.syntheticPulsePeak * 0.72), 0, 1);
    const targetOverall = clamp(Math.max(rawOverall * 1.5, this.syntheticPulsePeak * 0.8), 0, 1);

    this.smoothedEnergy.bass += (targetBass - this.smoothedEnergy.bass) * 0.22;
    this.smoothedEnergy.mid += (targetMid - this.smoothedEnergy.mid) * 0.22;
    this.smoothedEnergy.overall += (targetOverall - this.smoothedEnergy.overall) * 0.22;
    return this.smoothedEnergy;
  }

  public playSfx(kind: SfxKind): void {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ensureAudioGraph();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    if (kind === 'heartbeat') {
      this.playSoftPulse(ctx, this.sfxBus, 64, now, 0.15, 0.22);
      this.playSoftPulse(ctx, this.sfxBus, 54, now + 0.19, 0.13, 0.15);
      this.syntheticPulsePeak = Math.max(this.syntheticPulsePeak, 0.85);
      return;
    }

    if (kind === 'envelope') {
      this.playVoiceTone(ctx, this.sfxBus, 523.25, now, 0.32, 0.08, 'triangle');
      this.playVoiceTone(ctx, this.sfxBus, 659.25, now + 0.08, 0.38, 0.07, 'sine');
      return;
    }

    if (kind === 'unlock') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.playVoiceTone(ctx, this.sfxBus!, freq, now + idx * 0.075, 0.52, 0.075, 'sine');
      });
      this.syntheticPulsePeak = Math.max(this.syntheticPulsePeak, 0.95);
      return;
    }

    if (kind === 'sparkle') {
      this.playVoiceTone(ctx, this.sfxBus, 880, now, 0.32, 0.055, 'sine');
      this.playVoiceTone(ctx, this.sfxBus, 1318.5, now + 0.06, 0.36, 0.05, 'sine');
      return;
    }

    this.playVoiceTone(ctx, this.sfxBus, 783.99, now, 0.34, 0.06, 'sine');
  }

  /**
   * Plays a gentle warm acoustic chime cadence when testing Voice Note Auto-Ducking
   * without an uploaded MP3 voice recording yet.
   */
  public playDemoVoiceCadence(onEnd: () => void): () => void {
    const ctx = this.ensureAudioGraph();
    this.setVoiceDucking(true);
    let stopped = false;

    const melody = [392.0, 440.0, 493.88, 523.25, 493.88, 440.0];
    const timers: number[] = [];

    if (ctx && this.sfxBus && !this.muted) {
      melody.forEach((freq, idx) => {
        const tid = window.setTimeout(() => {
          if (stopped || !this.audioCtx || !this.sfxBus) return;
          this.playVoiceTone(
            this.audioCtx,
            this.sfxBus,
            freq,
            this.audioCtx.currentTime,
            0.55,
            0.055,
            'triangle'
          );
        }, idx * 520);
        timers.push(tid);
      });
    }

    const endTimer = window.setTimeout(() => {
      if (!stopped) {
        stopped = true;
        this.setVoiceDucking(false);
        onEnd();
      }
    }, 3600);
    timers.push(endTimer);

    return () => {
      if (stopped) return;
      stopped = true;
      timers.forEach((id) => window.clearTimeout(id));
      this.setVoiceDucking(false);
    };
  }

  public dispose(): void {
    this.stopSynthLoop();
    this.stopAmbientLayer();
    if (this.activeHowl) {
      this.activeHowl.unload();
      this.activeHowl = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.listeners.clear();
  }

  private emitState(): void {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  private applyEffectiveMusicGain(rampSeconds: number): void {
    const target = this.muted ? 0 : this.volume * this.duckFactor;
    if (this.musicBus && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(Math.max(0.0001, target), now, rampSeconds / 3);
    }
    if (this.activeHowl) {
      this.activeHowl.fade(this.activeHowl.volume(), target * 0.72, Math.round(rampSeconds * 1000));
    }
  }

  private startCurrentTrack(): void {
    const list = this.playlists[this.currentTheme] ?? [];
    const track = list[this.trackIndex % Math.max(1, list.length)] ?? null;

    if (this.activeHowl) {
      const prev = this.activeHowl;
      this.activeHowl = null;
      prev.fade(prev.volume(), 0, 550);
      window.setTimeout(() => prev.unload(), 600);
    }

    if (track?.url && track.url.trim().length > 0) {
      this.stopSynthLoop();
      const targetVol = this.muted ? 0 : this.volume * this.duckFactor * 0.72;
      const nextHowl = new Howl({
        src: [track.url],
        loop: true,
        volume: 0,
        html5: true,
        onloaderror: () => {
          if (!this.muted && this.unlocked && this.playing) {
            this.startPolyphonicSynthLoop(this.currentTheme, this.trackIndex);
          }
        },
      });
      nextHowl.play();
      nextHowl.fade(0, targetVol, 850);
      this.activeHowl = nextHowl;
      return;
    }

    this.startPolyphonicSynthLoop(this.currentTheme, this.trackIndex);
  }

  /**
   * Lush romantic polyphonic arpeggio + warm detuned pad synth (routed through AnalyserNode
   * so 3D particles genuinely react to real FFT bass & mid frequencies out-of-the-box).
   */
  private startPolyphonicSynthLoop(theme: SeasonalThemeId, variant: number): void {
    this.stopSynthLoop();
    const ctx = this.ensureAudioGraph();
    if (!ctx || !this.musicBus || this.muted || !this.playing) return;

    const progressions: Record<SeasonalThemeId, Array<{ root: number; arp: number[] }>> = {
      default: [
        { root: 130.81, arp: [261.63, 329.63, 392.0, 493.88] }, // Cmaj7
        { root: 110.0, arp: [220.0, 261.63, 329.63, 392.0] }, // Am7
        { root: 87.31, arp: [174.61, 220.0, 261.63, 329.63] }, // Fmaj7
        { root: 98.0, arp: [196.0, 246.94, 293.66, 392.0] }, // G6
      ],
      christmas: [
        { root: 146.83, arp: [293.66, 369.99, 440.0, 587.33] }, // Dmaj
        { root: 123.47, arp: [246.94, 293.66, 369.99, 493.88] }, // Bm7
        { root: 98.0, arp: [196.0, 246.94, 293.66, 392.0] }, // Gmaj
        { root: 110.0, arp: [220.0, 277.18, 329.63, 440.0] }, // A7
      ],
      tet: [
        // Vietnamese joyful pentatonic progression (C - D - E - G - A plucked đàn tranh feel)
        { root: 130.81, arp: [261.63, 293.66, 329.63, 392.0] },
        { root: 146.83, arp: [293.66, 329.63, 392.0, 440.0] },
        { root: 164.81, arp: [392.0, 440.0, 523.25, 392.0] },
        { root: 196.0, arp: [440.0, 392.0, 329.63, 293.66] },
      ],
      birthday: [
        { root: 130.81, arp: [261.63, 329.63, 392.0, 523.25] },
        { root: 146.83, arp: [293.66, 369.99, 440.0, 587.33] },
        { root: 164.81, arp: [329.63, 392.0, 493.88, 659.25] },
        { root: 196.0, arp: [392.0, 493.88, 587.33, 783.99] },
      ],
      anniversary: [
        { root: 123.47, arp: [246.94, 329.63, 392.0, 493.88] }, // Em/B
        { root: 130.81, arp: [261.63, 329.63, 392.0, 493.88] },
        { root: 110.0, arp: [220.0, 261.63, 329.63, 440.0] },
        { root: 98.0, arp: [196.0, 246.94, 329.63, 392.0] },
      ],
      rose: [
        { root: 130.81, arp: [261.63, 329.63, 392.0, 493.88] }, // Cmaj7
        { root: 110.0, arp: [220.0, 261.63, 329.63, 440.0] }, // Am7
        { root: 116.54, arp: [233.08, 293.66, 349.23, 466.16] }, // Bbmaj7
        { root: 98.0, arp: [196.0, 246.94, 293.66, 392.0] }, // G
      ],
      sakura: [
        // Calm Yo-scale pentatonic (D - E - G - A - B)
        { root: 146.83, arp: [293.66, 329.63, 392.0, 440.0] },
        { root: 164.81, arp: [329.63, 392.0, 440.0, 493.88] },
        { root: 196.0, arp: [392.0, 440.0, 587.33, 493.88] },
        { root: 146.83, arp: [440.0, 392.0, 329.63, 293.66] },
      ],
      musicbox: [
        // Sparkling celesta waltz progression
        { root: 174.61, arp: [523.25, 659.25, 783.99, 659.25] },
        { root: 130.81, arp: [523.25, 659.25, 783.99, 1046.5] },
        { root: 146.83, arp: [440.0, 587.33, 698.46, 587.33] },
        { root: 196.0, arp: [493.88, 587.33, 783.99, 587.33] },
      ],
    };

    const chords = progressions[theme] ?? progressions.default;
    const tempoMs = variant % 2 === 1 ? 560 : 680;
    const octaveShift = variant % 2 === 1 ? 1.5 : 1.0;

    const triggerStep = () => {
      if (!this.audioCtx || !this.musicBus || this.muted || !this.playing || document.hidden) {
        return;
      }
      const now = this.audioCtx.currentTime;
      const chordIdx = Math.floor(this.synthStep / 4) % chords.length;
      const noteInBar = this.synthStep % 4;
      const chord = chords[chordIdx];

      // Warm sustained sub-bass + pad bloom on downbeat of each bar (drives bass audio reactivity!)
      if (noteInBar === 0) {
        this.playVoiceTone(this.audioCtx, this.musicBus, chord.root, now, 2.5, 0.16, 'sine');
        this.playVoiceTone(
          this.audioCtx,
          this.musicBus,
          chord.root * 2,
          now,
          2.4,
          0.055,
          'triangle'
        );
        this.syntheticPulsePeak = Math.max(this.syntheticPulsePeak, 0.72);
      }

      // Crystalline music-box / Rhodes arpeggio note + delicate overtone (plucked đàn tranh timbre for Tết)
      const arpFreq = chord.arp[noteInBar] * (noteInBar === 3 ? octaveShift : 1);
      if (theme === 'tet') {
        this.playVoiceTone(this.audioCtx, this.musicBus, arpFreq, now, 0.95, 0.085, 'triangle');
        this.playVoiceTone(this.audioCtx, this.musicBus, arpFreq * 2, now, 0.42, 0.032, 'sine');
      } else {
        this.playVoiceTone(this.audioCtx, this.musicBus, arpFreq, now, 1.35, 0.068, 'sine');
        this.playVoiceTone(
          this.audioCtx,
          this.musicBus,
          arpFreq * 2,
          now + 0.015,
          0.75,
          0.018,
          'triangle'
        );
      }

      this.synthStep += 1;
    };

    triggerStep();
    this.synthTimer = window.setInterval(triggerStep, tempoMs);
  }

  private stopSynthLoop(): void {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  /**
   * Procedural Ambient Soundscape Layer (filtered pink noise wind/rain or soft heartbeat).
   */
  private startAmbientLayer(): void {
    this.stopAmbientLayer();
    const ctx = this.ensureAudioGraph();
    if (!ctx || !this.ambientBus || this.muted || !this.playing) return;

    const kind = this.ambientKinds[this.currentTheme] ?? 'heartbeat';
    const bus = this.ambientBus;
    bus.gain.setTargetAtTime(0.24, ctx.currentTime, 0.35);

    if (kind === 'heartbeat') {
      const id = window.setInterval(() => {
        if (!this.audioCtx || document.hidden || this.muted) return;
        const t = this.audioCtx.currentTime;
        this.playSoftPulse(this.audioCtx, bus, 58, t, 0.14, 0.25);
        this.playSoftPulse(this.audioCtx, bus, 50, t + 0.2, 0.12, 0.16);
      }, 1660);
      this.ambientCleanup = () => window.clearInterval(id);
      return;
    }

    if (kind === 'springBreeze') {
      const pentatonicChimes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      let step = 0;
      const id = window.setInterval(() => {
        if (!this.audioCtx || document.hidden || this.muted) return;
        const t = this.audioCtx.currentTime;
        const freq = pentatonicChimes[step % pentatonicChimes.length];
        step += 2;
        this.playVoiceTone(this.audioCtx, bus, freq, t, 1.8, 0.06, 'sine');
      }, 2100);
      this.ambientCleanup = () => window.clearInterval(id);
      return;
    }

    // Filtered noise buffer for winterWind, rain, or soft celebration shimmer
    const sampleRate = ctx.sampleRate;
    const bufferSize = sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.5;
    }

    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = kind === 'rain' ? 'bandpass' : 'lowpass';
    filter.frequency.value = kind === 'rain' ? 1150 : kind === 'winterWind' ? 420 : 780;
    filter.Q.value = kind === 'rain' ? 0.7 : 1.4;

    const localGain = ctx.createGain();
    localGain.gain.value = kind === 'rain' ? 0.22 : 0.18;

    source.connect(filter);
    filter.connect(localGain);
    localGain.connect(bus);
    source.start();

    this.ambientCleanup = () => {
      try {
        source.stop();
        source.disconnect();
        filter.disconnect();
        localGain.disconnect();
      } catch {
        // Already stopped
      }
    };
  }

  private stopAmbientLayer(): void {
    if (this.ambientCleanup) {
      this.ambientCleanup();
      this.ambientCleanup = null;
    }
  }

  private playVoiceTone(
    ctx: AudioContext,
    destination: AudioNode,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playSoftPulse(
    ctx: AudioContext,
    destination: AudioNode,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(32, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }
}
