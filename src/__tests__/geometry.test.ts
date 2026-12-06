import { describe, expect, it } from 'vitest';
import { sampleHeartParticles } from '../shared/geometry/heartSampler';
import {
  computePolaroidAnchors,
  evaluateTreeRadiusAtHeight,
  sampleChristmasTreeParticles,
} from '../shared/geometry/treeSampler';
import * as THREE from 'three';
import {
  sampleAnniversaryParticles,
  sampleBirthdayParticles,
  sampleMusicBoxParticles,
  sampleRoseParticles,
  sampleSakuraParticles,
  sampleTetParticles,
} from '../shared/geometry/seasonalSamplers';
import {
  createCurvedRosePetalGeometry,
  createPrecisionGearGeometry,
  createTrue3DHeartGeometry,
  createTwistedRibbonGeometry,
} from '../shared/geometry/proceduralShapes';
import { evaluateHeartbeatPulse } from '../shared/geometry/mathUtils';

function assertFiniteBounded(positions: Float32Array, maxAbs: number): void {
  for (let i = 0; i < positions.length; i++) {
    const val = positions[i];
    expect(Number.isFinite(val)).toBe(true);
    expect(Math.abs(val)).toBeLessThanOrEqual(maxAbs);
  }
}

describe('3D Particle Geometry Samplers', () => {
  it('generates finite, deterministic heart particles within bounds', () => {
    const a = sampleHeartParticles({ count: 600, seed: 42 });
    const b = sampleHeartParticles({ count: 600, seed: 42 });

    expect(a.positions.length).toBe(600 * 3);
    expect(a.layerTypes.length).toBe(600);
    expect(a.scales.length).toBe(600);
    expect(a.positions).toEqual(b.positions);
    assertFiniteBounded(a.positions, 6.0);
  });

  it('rejects non-positive particle counts', () => {
    expect(() => sampleHeartParticles({ count: 0 })).toThrow(RangeError);
    expect(() => sampleChristmasTreeParticles({ count: -10 })).toThrow(RangeError);
    expect(() => sampleBirthdayParticles(0)).toThrow(RangeError);
    expect(() => sampleAnniversaryParticles(-1)).toThrow(RangeError);
  });

  it('generates finite seasonal targets matching exact vertex count', () => {
    const tree = sampleChristmasTreeParticles({ count: 500 });
    const cake = sampleBirthdayParticles(500);
    const anni = sampleAnniversaryParticles(500);
    const rose = sampleRoseParticles(500);
    const sakura = sampleSakuraParticles(500);
    const musicbox = sampleMusicBoxParticles(500);
    const tet = sampleTetParticles(500);

    for (const cloud of [tree, cake, anni, rose, sakura, musicbox, tet]) {
      expect(cloud.positions.length).toBe(1500);
      assertFiniteBounded(cloud.positions, 6.5);
    }
  });

  it('places Christmas Polaroid anchors cleanly outside the tree cone without overlap', () => {
    const anchors = computePolaroidAnchors(10, 4.4, 1.92);
    expect(anchors).toHaveLength(10);

    for (const anchor of anchors) {
      const [x, y, z] = anchor.position;
      const h = (y + 2.15) / 4.4;
      const coneR = evaluateTreeRadiusAtHeight(h, 1.92);
      const radialDist = Math.hypot(x, z);

      expect(radialDist).toBeGreaterThan(coneR + 0.15);
      expect(y).toBeGreaterThan(-1.8);
      expect(y).toBeLessThan(2.0);
      expect(Number.isFinite(anchor.rotationY)).toBe(true);
    }

    // Ensure no two hanging Polaroids share the exact same spot
    for (let i = 0; i < anchors.length; i++) {
      for (let j = i + 1; j < anchors.length; j++) {
        const a = anchors[i].position;
        const b = anchors[j].position;
        const dist = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        expect(dist).toBeGreaterThan(0.45);
      }
    }
  });

  it('produces realistic lub-dub heartbeat waveform (systolic peak > resting phase)', () => {
    const period = 60 / 72;
    const lubPeak = evaluateHeartbeatPulse(period * 0.14, 72);
    const dubPeak = evaluateHeartbeatPulse(period * 0.3, 72);
    const resting = evaluateHeartbeatPulse(period * 0.8, 72);

    expect(lubPeak).toBeGreaterThan(0.85);
    expect(dubPeak).toBeGreaterThan(0.45);
    expect(lubPeak).toBeGreaterThan(dubPeak);
    expect(resting).toBeLessThan(0.05);
  });

  it('builds watertight true-3D lofted heart, twisted Mobius ribbon, curved rose petal, and gear geometries', () => {
    const heartGeo = createTrue3DHeartGeometry(1.2, 24, 12, 0.55);
    const petalGeo = createCurvedRosePetalGeometry(0.5, 0.68, 0.2, 0.14, 8, 8);
    const gearGeo = createPrecisionGearGeometry(0.6, 12, 0.04, 4);
    const ribbonCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, 0.4, 1),
        new THREE.Vector3(-1, 0, 0),
        new THREE.Vector3(0, -0.4, -1),
      ],
      true
    );
    const ribbonGeo = createTwistedRibbonGeometry(ribbonCurve, {
      tubularSegments: 32,
      crossSegments: 6,
      twistTurns: 0.5,
    });

    for (const geo of [heartGeo, petalGeo, gearGeo, ribbonGeo]) {
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
      expect(posAttr.count).toBeGreaterThan(20);
      assertFiniteBounded(posAttr.array as Float32Array, 4.0);
      geo.dispose();
    }
  });
});
