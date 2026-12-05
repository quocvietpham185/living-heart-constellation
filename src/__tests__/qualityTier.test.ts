import { describe, expect, it } from 'vitest';
import {
  detectIsMobile,
  downgradeTier,
  resolveQualityProfile,
} from '../shared/device/qualityTier';

describe('Mobile Adaptive Quality Tiering', () => {
  it('clamps DPR strictly <= 1.5 on 3x Retina mobile devices', () => {
    const iphone = resolveQualityProfile({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
      devicePixelRatio: 3,
      hardwareConcurrency: 6,
      deviceMemoryGb: 6,
      viewportWidth: 390,
      maxTouchPoints: 5,
    });

    expect(iphone.isMobile).toBe(true);
    expect(iphone.effectiveDpr).toBeLessThanOrEqual(1.5);
    expect(iphone.particleCount).toBeLessThanOrEqual(16000);
  });

  it('disables expensive postprocessing Bloom and boosts shader glow on low-end mobile', () => {
    const lowAndroid = resolveQualityProfile({
      userAgent: 'Mozilla/5.0 (Linux; Android 12; Mobile)',
      devicePixelRatio: 2.75,
      hardwareConcurrency: 4,
      deviceMemoryGb: 2,
      viewportWidth: 360,
      maxTouchPoints: 5,
    });

    expect(lowAndroid.tier).toBe('low');
    expect(lowAndroid.enableBloom).toBe(false);
    expect(lowAndroid.fakeBloomBoost).toBeGreaterThan(0.75);
    expect(lowAndroid.effectiveDpr).toBeLessThanOrEqual(1.25);
  });

  it('allocates high tier for capable desktop machines with DPR capped at 2.0', () => {
    const desktop = resolveQualityProfile({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      devicePixelRatio: 2.5,
      hardwareConcurrency: 12,
      deviceMemoryGb: 16,
      viewportWidth: 1920,
      maxTouchPoints: 0,
    });

    expect(detectIsMobile({ userAgent: 'Windows NT 10.0', viewportWidth: 1920 })).toBe(false);
    expect(desktop.tier).toBe('high');
    expect(desktop.enableBloom).toBe(true);
    expect(desktop.effectiveDpr).toBe(2.0);
    expect(desktop.particleCount).toBe(28000);
  });

  it('downgrades gracefully from high -> medium -> low -> null', () => {
    expect(downgradeTier('high')).toBe('medium');
    expect(downgradeTier('medium')).toBe('low');
    expect(downgradeTier('low')).toBeNull();
  });
});
