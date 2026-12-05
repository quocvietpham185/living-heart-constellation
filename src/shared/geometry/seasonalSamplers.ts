import { createSeededRandom, type ParticleCloudData } from './mathUtils';
import { evaluateHeart2D } from './heartSampler';

/**
 * Birthday Mode morph target: 3-tier glowing celebratory cake + 5 candles with flames
 * + celebratory sky-firework starbursts around the upper crown.
 */
export function sampleBirthdayParticles(count: number, seed = 20250818): ParticleCloudData {
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError(`Birthday particle count must be positive, got ${count}`);
  }

  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const layerTypes = new Float32Array(count);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  const cakeEnd = Math.floor(count * 0.64);
  const candlesEnd = Math.floor(count * 0.78);

  const tiers = [
    { yBottom: -1.75, yTop: -0.9, radius: 1.65 },
    { yBottom: -0.9, yTop: -0.18, radius: 1.22 },
    { yBottom: -0.18, yTop: 0.45, radius: 0.82 },
  ];

  const candlePositions: Array<[number, number]> = [
    [0, 0],
    [0.42, 0],
    [-0.42, 0],
    [0, 0.42],
    [0, -0.42],
  ];

  const fireworkCenters: Array<[number, number, number]> = [
    [-1.7, 1.85, -0.4],
    [1.65, 1.95, 0.35],
    [0.0, 2.35, -0.75],
  ];

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let px: number;
    let py: number;
    let pz: number;
    let layer: number;
    let size: number;

    if (i < cakeEnd) {
      const rPick = rand();
      const tier = rPick < 0.48 ? tiers[0] : rPick < 0.8 ? tiers[1] : tiers[2];
      const theta = rand() * Math.PI * 2;
      const isTopLid = rand() < 0.28;
      if (isTopLid) {
        const rad = Math.sqrt(rand()) * tier.radius;
        px = Math.cos(theta) * rad;
        py = tier.yTop + (rand() - 0.5) * 0.03;
        pz = Math.sin(theta) * rad;
        layer = rad > tier.radius * 0.86 ? 2 : 1; // Glowing frosting trim
      } else {
        const rad = tier.radius * (0.88 + 0.12 * Math.sqrt(rand()));
        const h = rand();
        px = Math.cos(theta) * rad;
        py = tier.yBottom + h * (tier.yTop - tier.yBottom);
        pz = Math.sin(theta) * rad;
        // Scalloped pearl ring along the rim
        const isTrim = h > 0.88 || h < 0.1;
        layer = isTrim ? 2 : 1;
      }
      size = 0.7 + rand() * 0.8;
    } else if (i < candlesEnd) {
      const candle = candlePositions[i % candlePositions.length];
      const isFlame = rand() > 0.62;
      const theta = rand() * Math.PI * 2;
      if (isFlame) {
        const flameH = rand();
        const flameR = Math.sin(flameH * Math.PI) * 0.095;
        px = candle[0] + Math.cos(theta) * flameR;
        py = 1.08 + flameH * 0.42;
        pz = candle[1] + Math.sin(theta) * flameR;
        layer = 2; // Bright golden candle flame
        size = 1.05 + rand() * 1.1;
      } else {
        const r = 0.055 * Math.sqrt(rand());
        px = candle[0] + Math.cos(theta) * r;
        py = 0.45 + rand() * 0.62;
        pz = candle[1] + Math.sin(theta) * r;
        layer = 0;
        size = 0.65 + rand() * 0.5;
      }
    } else {
      // Celebratory 3D firework bursts blooming above the cake
      const center = fireworkCenters[i % fireworkCenters.length];
      const u = rand() * 2 - 1;
      const phi = rand() * Math.PI * 2;
      const sinTheta = Math.sqrt(Math.max(0, 1 - u * u));
      const burstR = (0.18 + Math.pow(rand(), 0.55) * 0.88);

      px = center[0] + sinTheta * Math.cos(phi) * burstR;
      py = center[1] + u * burstR;
      pz = center[2] + sinTheta * Math.sin(phi) * burstR;
      layer = 2;
      size = 0.55 + rand() * 1.15;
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

/**
 * Anniversary Mode morph target: Twin interlocking 3D hearts linked by an infinity (∞) stardust ribbon.
 */
export function sampleAnniversaryParticles(count: number, seed = 20251010): ParticleCloudData {
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError(`Anniversary particle count must be positive, got ${count}`);
  }

  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const layerTypes = new Float32Array(count);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  const twinEnd = Math.floor(count * 0.72);
  const heartScale = 1.42;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let px: number;
    let py: number;
    let pz: number;
    let layer: number;
    let size: number;

    if (i < twinEnd) {
      const isLeft = i % 2 === 0;
      const t = rand() * Math.PI * 2;
      const [hx, hy] = evaluateHeart2D(t);
      const r = 0.72 + 0.28 * Math.pow(rand(), 0.4);
      const depth = (rand() < 0.5 ? -1 : 1) * Math.sqrt(Math.max(0.02, 1 - r * r * 0.75)) * 0.36;

      const localX = hx * r * heartScale;
      const localY = hy * r * heartScale;
      const localZ = depth * heartScale;

      // Tilt twin hearts gently toward one another and interlock along Z
      const yaw = isLeft ? 0.32 : -0.32;
      const roll = isLeft ? 0.16 : -0.16;
      const cosR = Math.cos(roll);
      const sinR = Math.sin(roll);
      const rx = localX * cosR - localY * sinR;
      const ry = localX * sinR + localY * cosR;

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      px = rx * cosY + localZ * sinY + (isLeft ? -0.78 : 0.78);
      py = ry + 0.15;
      pz = -rx * sinY + localZ * cosY + (isLeft ? 0.18 : -0.18);

      layer = isLeft ? 1 : 0;
      size = 0.7 + rand() * 0.9;
    } else {
      // Lemniscate of Bernoulli (∞) glowing orbital ribbon weaving around the twin hearts
      const t = rand() * Math.PI * 2;
      const denom = 1 + Math.sin(t) * Math.sin(t);
      const scaleInf = 2.65;
      const ix = (scaleInf * Math.cos(t)) / denom;
      const iy = (scaleInf * Math.sin(t) * Math.cos(t)) / denom;
      const ribbonTube = 0.16;

      px = ix + (rand() - 0.5) * ribbonTube;
      py = iy * 0.85 - 0.2 + (rand() - 0.5) * ribbonTube;
      pz = Math.sin(t * 2) * 0.85 + (rand() - 0.5) * ribbonTube;
      layer = 2;
      size = 0.85 + rand() * 1.1;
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
