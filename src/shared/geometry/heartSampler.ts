import { createSeededRandom, type ParticleCloudData } from './mathUtils';

export interface HeartSampleOptions {
  count: number;
  scale?: number;
  seed?: number;
}

/**
 * Parametric 2D heart outline normalized roughly to [-1, 1] x [-1.06, 0.81].
 */
export function evaluateHeart2D(t: number): [number, number] {
  const sinT = Math.sin(t);
  const x = (16 * sinT * sinT * sinT) / 16;
  const y =
    (13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)) /
    16;
  return [x, y + 0.14];
}

/**
 * Generates a sculptural 3D beating-heart particle cloud inspired by viral
 * cinema WebGL hearts: razor-crisp glowing shell + lush volumetric core + aura halo.
 */
export function sampleHeartParticles(options: HeartSampleOptions): ParticleCloudData {
  const { count, scale = 2.15, seed = 20250214 } = options;
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError(`Heart particle count must be a positive integer, got ${count}`);
  }

  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const layerTypes = new Float32Array(count);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  const shellEnd = Math.floor(count * 0.58);
  const coreEnd = Math.floor(count * 0.84);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const t = rand() * Math.PI * 2;
    const [hx, hy] = evaluateHeart2D(t);
    const lobeFactor = 0.72 + 0.28 * Math.sin(t) * Math.sin(t);

    let px: number;
    let py: number;
    let pz: number;
    let layer: number;
    let size: number;

    if (i < shellEnd) {
      // Crisp sculptural outer 3D heart shell biased toward the glowing silhouette
      const radialBias = 1 - Math.pow(rand(), 2.6) * 0.34;
      const depthProfile = Math.sqrt(Math.max(0.02, 1 - radialBias * radialBias * 0.82));
      const signZ = rand() < 0.5 ? -1 : 1;
      const jitter = (rand() - 0.5) * 0.045;

      px = hx * radialBias * scale + jitter;
      py = hy * radialBias * scale + jitter;
      pz = signZ * depthProfile * 0.52 * lobeFactor * scale + (rand() - 0.5) * 0.06;
      layer = 1;
      size = 0.75 + rand() * 0.95;
    } else if (i < coreEnd) {
      // Soft glowing inner volumetric core
      const r = Math.pow(rand(), 0.58) * 0.86;
      const maxZ = Math.sqrt(Math.max(0.02, 1 - r * r)) * 0.44 * lobeFactor;
      px = hx * r * scale;
      py = hy * r * scale;
      pz = (rand() * 2 - 1) * maxZ * scale;
      layer = 0;
      size = 0.55 + rand() * 0.8;
    } else {
      // Outer drifting stardust halo + cinematic sparkles around the heart
      const expand = 1.05 + Math.pow(rand(), 1.35) * 0.62;
      const spreadZ = (rand() * 2 - 1) * 0.85 * scale;
      px = hx * expand * scale + (rand() - 0.5) * 0.32;
      py = hy * expand * scale + (rand() - 0.5) * 0.32;
      pz = spreadZ;
      layer = 2;
      size = 0.45 + rand() * 1.15;
    }

    positions[i3] = px;
    positions[i3 + 1] = py;
    positions[i3 + 2] = pz;
    layerTypes[i] = layer;
    scales[i] = size;
    phases[i] = rand() * Math.PI * 2;
  }

  return { positions, layerTypes, scales, phases };
}
