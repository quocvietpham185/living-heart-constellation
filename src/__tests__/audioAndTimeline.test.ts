import { describe, expect, it } from 'vitest';
import { computeAudioEnergyBands } from '../shared/audio/soundEngine';
import { getChapterMotionSpec } from '../shared/timeline/choreography';

describe('Audio-Reactive Energy Extractor & Timeline Choreography', () => {
  it('returns zeros for silent FFT bins and detects bass-dominant energy cleanly', () => {
    expect(computeAudioEnergyBands(new Uint8Array(0))).toEqual({
      bass: 0,
      mid: 0,
      overall: 0,
    });

    const silent = new Uint8Array(64);
    expect(computeAudioEnergyBands(silent)).toEqual({ bass: 0, mid: 0, overall: 0 });

    const bassHeavy = new Uint8Array(64);
    for (let i = 0; i < 8; i++) bassHeavy[i] = 230;
    for (let i = 10; i < 30; i++) bassHeavy[i] = 40;

    const bands = computeAudioEnergyBands(bassHeavy);
    expect(bands.bass).toBeGreaterThan(0.75);
    expect(bands.mid).toBeLessThan(0.25);
    expect(bands.bass).toBeGreaterThan(bands.mid);
    expect(bands.overall).toBeLessThanOrEqual(1);
  });

  it('alternates horizontal and vertical story sweeps and delays photo entrance after text', () => {
    const ch0 = getChapterMotionSpec(0, 'cafe');
    const ch1 = getChapterMotionSpec(1, 'rain');
    const ch2 = getChapterMotionSpec(2, 'sunset');
    const ch3 = getChapterMotionSpec(3, 'winter');

    expect(ch0.textDirection).toBe('from-left');
    expect(ch0.photoDirection).toBe('from-right');
    expect(ch0.textOffset.x).toBeLessThan(0);
    expect(ch0.photoOffset.x).toBeGreaterThan(0);

    expect(ch1.textDirection).toBe('from-bottom');
    expect(ch1.photoDirection).toBe('from-top');
    expect(ch1.textOffset.y).toBeGreaterThan(0);
    expect(ch1.photoOffset.y).toBeLessThan(0);

    expect(ch2.textDirection).toBe('from-right');
    expect(ch3.textDirection).toBe('from-top');

    expect(ch0.photoDelaySeconds).toBeGreaterThan(0.3);
    expect(ch1.gifEffectLabel.length).toBeGreaterThan(4);
  });
});
