import { describe, expect, it } from 'vitest';
import { buildTetDioramaLayout } from '../shared/geometry/tetLayout';
import { loadContentBundle } from '../content/contentLoader';

describe('Sculptural Vietnamese Tết Diorama Layout & Wishes', () => {
  it('loads all 8 unique Vietnamese Lì Xì wishes cleanly from tetWishes.json', () => {
    const bundle = loadContentBundle();
    expect(bundle.tetEnvelopes.length).toBe(8);
    const ids = new Set(bundle.tetEnvelopes.map((e) => e.id));
    expect(ids.size).toBe(8);
    for (const env of bundle.tetEnvelopes) {
      expect(env.calligraphy.length).toBeGreaterThan(0);
      expect(env.wish.length).toBeGreaterThan(10);
      expect(env.voucher.length).toBeGreaterThan(10);
    }
  });

  it('builds finite tapered Bonsai Mai branches, 5-petal blossoms, lanterns, and non-overlapping Lì Xì anchors', () => {
    const layout = buildTetDioramaLayout(8, 240, 20260129);

    // 1 trunk + 7 primary limbs + 14 twigs = 22 sculpted organic branches
    expect(layout.branches.length).toBe(22);
    expect(layout.blossoms.length).toBe(240);
    expect(layout.envelopes.length).toBe(8);
    expect(layout.lanterns.length).toBe(4);

    // Every branch tapers from thicker base to thinner tip with finite coords
    for (const branch of layout.branches) {
      expect(branch.baseRadius).toBeGreaterThan(branch.tipRadius);
      for (const p of branch.points) {
        expect(Number.isFinite(p.x)).toBe(true);
        expect(Number.isFinite(p.y)).toBe(true);
        expect(Number.isFinite(p.z)).toBe(true);
      }
    }

    // Hanging Lì Xì envelopes stay clearly separated from one another and hang below branch tips
    for (let i = 0; i < layout.envelopes.length; i++) {
      const a = layout.envelopes[i];
      expect(a.envelopeCenter.y).toBeLessThan(a.branchAttach.y);
      for (let j = i + 1; j < layout.envelopes.length; j++) {
        const b = layout.envelopes[j];
        const dist = Math.hypot(
          a.envelopeCenter.x - b.envelopeCenter.x,
          a.envelopeCenter.y - b.envelopeCenter.y,
          a.envelopeCenter.z - b.envelopeCenter.z
        );
        expect(dist).toBeGreaterThan(0.55);
      }
    }
  });
});
