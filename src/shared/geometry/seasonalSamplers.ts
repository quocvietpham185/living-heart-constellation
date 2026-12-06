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

/**
 * Enchanted Glass Rose particle silhouette: Fibonacci blooming petals + graceful stem + glass cloche halo.
 */
export function sampleRoseParticles(count: number, seed = 20260214): ParticleCloudData {
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError(`Rose particle count must be positive, got ${count}`);
  }

  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const layerTypes = new Float32Array(count);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  const bloomEnd = Math.floor(count * 0.56);
  const stemEnd = Math.floor(count * 0.72);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let px: number;
    let py: number;
    let pz: number;
    let layer: number;
    let size: number;

    if (i < bloomEnd) {
      const idx = i / Math.max(1, bloomEnd);
      const spiralAngle = i * goldenAngle + (rand() - 0.5) * 0.14;
      const radial = 0.12 + Math.pow(idx, 0.58) * 1.05;
      const cupHeight = 0.75 + Math.cos(radial * 1.35) * 0.48 + (rand() - 0.5) * 0.08;
      const petalWave = 0.12 * Math.sin(spiralAngle * 5 + radial * 3.2);
      px = Math.cos(spiralAngle) * (radial + petalWave);
      py = cupHeight;
      pz = Math.sin(spiralAngle) * (radial + petalWave);
      layer = radial > 0.75 ? 1 : 0;
      size = 0.7 + rand() * 0.8;
    } else if (i < stemEnd) {
      const u = rand();
      const swayX = Math.sin(u * Math.PI) * 0.12;
      const r = 0.04 * Math.sqrt(rand());
      const a = rand() * Math.PI * 2;
      px = swayX + Math.cos(a) * r;
      py = -1.6 + u * 2.25;
      pz = Math.sin(a) * r;
      layer = 2;
      size = 0.55 + rand() * 0.45;
    } else {
      // Crystal cloche dome contour + floating golden base rim
      const isBase = rand() < 0.25;
      const theta = rand() * Math.PI * 2;
      if (isBase) {
        const rad = 1.15 + rand() * 0.4;
        px = Math.cos(theta) * rad;
        py = -1.65 + (rand() - 0.5) * 0.14;
        pz = Math.sin(theta) * rad;
      } else {
        const phi = rand() * Math.PI * 0.52;
        const domeY = Math.sin(phi) * 1.45;
        const domeR = phi < 0.15 ? 1.48 : Math.cos(phi) * 1.48;
        const wallY = rand() < 0.48 ? -1.6 + rand() * 2.1 : 0.48 + domeY;
        const wallR = wallY <= 0.48 ? 1.48 : domeR;
        px = Math.cos(theta) * wallR;
        py = wallY;
        pz = Math.sin(theta) * wallR;
      }
      layer = 2;
      size = 0.42 + rand() * 0.85;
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
 * Sakura Bridge & Blossom Tree particle silhouette for classic particle mode.
 */
export function sampleSakuraParticles(count: number, seed = 20260404): ParticleCloudData {
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError(`Sakura particle count must be positive, got ${count}`);
  }

  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const layerTypes = new Float32Array(count);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  const blossomEnd = Math.floor(count * 0.56);
  const bridgeEnd = Math.floor(count * 0.82);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let px: number;
    let py: number;
    let pz: number;
    let layer: number;
    let size: number;

    if (i < blossomEnd) {
      const cx = (rand() < 0.55 ? -0.9 : 0.65) + (rand() - 0.5) * 1.3;
      const cy = 0.85 + (rand() - 0.5) * 1.1;
      const cz = (rand() - 0.5) * 1.25;
      px = cx;
      py = cy;
      pz = cz;
      layer = rand() < 0.35 ? 1 : 0;
      size = 0.65 + rand() * 0.9;
    } else if (i < bridgeEnd) {
      const u = rand() * 2 - 1;
      const archY = Math.cos(u * Math.PI * 0.5) * 0.62 - 0.85;
      px = u * 1.85;
      py = archY + (rand() - 0.5) * 0.08;
      pz = (rand() - 0.5) * 0.68;
      layer = 2;
      size = 0.55 + rand() * 0.5;
    } else {
      // Drifting blossom petals & pond ripples
      const theta = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 2.15;
      px = Math.cos(theta) * rad;
      py = -1.45 + rand() * 3.1;
      pz = Math.sin(theta) * rad;
      layer = 2;
      size = 0.45 + rand() * 0.85;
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
 * Carousel Music Box particle silhouette: Striped tent canopy + rotating spindle column + plinth.
 */
export function sampleMusicBoxParticles(count: number, seed = 20260606): ParticleCloudData {
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError(`MusicBox particle count must be positive, got ${count}`);
  }

  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const layerTypes = new Float32Array(count);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  const canopyEnd = Math.floor(count * 0.42);
  const charmEnd = Math.floor(count * 0.72);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let px: number;
    let py: number;
    let pz: number;
    let layer: number;
    let size: number;

    if (i < canopyEnd) {
      const h = rand();
      const rad = (1 - h) * 1.65;
      const theta = rand() * Math.PI * 2;
      px = Math.cos(theta) * rad;
      py = 0.65 + h * 1.25;
      pz = Math.sin(theta) * rad;
      layer = Math.floor(theta / (Math.PI / 4)) % 2 === 0 ? 1 : 2;
      size = 0.6 + rand() * 0.75;
    } else if (i < charmEnd) {
      const poleIdx = i % 4;
      const theta = (poleIdx * Math.PI) / 2;
      const orbitR = 1.05;
      const cx = Math.cos(theta) * orbitR;
      const cz = Math.sin(theta) * orbitR;
      const isCharm = rand() > 0.35;
      if (isCharm) {
        const a = rand() * Math.PI * 2;
        const r = 0.22 * Math.sqrt(rand());
        px = cx + Math.cos(a) * r;
        py = -0.15 + Math.sin(a) * r + (poleIdx % 2 === 0 ? 0.15 : -0.15);
        pz = cz + (rand() - 0.5) * 0.16;
        layer = 1;
        size = 0.75 + rand() * 0.75;
      } else {
        px = cx + (rand() - 0.5) * 0.04;
        py = -1.05 + rand() * 1.75;
        pz = cz + (rand() - 0.5) * 0.04;
        layer = 2;
        size = 0.5 + rand() * 0.45;
      }
    } else {
      const theta = rand() * Math.PI * 2;
      const rad = 0.9 + rand() * 0.8;
      px = Math.cos(theta) * rad;
      py = -1.35 + (rand() - 0.5) * 0.48;
      pz = Math.sin(theta) * rad;
      layer = 0;
      size = 0.55 + rand() * 0.65;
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
 * Festive Lunar Spring Blossom particle silhouette when user explicitly chooses Particle mode on Tết.
 */
export function sampleTetParticles(count: number, seed = 20260129): ParticleCloudData {
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError(`Tet particle count must be positive, got ${count}`);
  }

  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const layerTypes = new Float32Array(count);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  const canopyEnd = Math.floor(count * 0.72);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let px: number;
    let py: number;
    let pz: number;
    let layer: number;
    let size: number;

    if (i < canopyEnd) {
      const u = rand() * Math.PI * 2;
      const v = rand() * 2 - 1;
      const r = 0.5 + Math.pow(rand(), 0.55) * 1.35;
      const sinP = Math.sqrt(Math.max(0, 1 - v * v));
      px = Math.cos(u) * sinP * r + 0.15;
      py = 0.45 + v * r * 0.78;
      pz = Math.sin(u) * sinP * r * 0.85;
      layer = rand() < 0.35 ? 2 : 1;
      size = 0.7 + rand() * 0.9;
    } else {
      const u = rand();
      const trunkCurve = Math.sin(u * Math.PI * 0.95) * 0.36;
      const r = (1 - u * 0.65) * 0.24 * Math.sqrt(rand());
      const a = rand() * Math.PI * 2;
      px = trunkCurve + Math.cos(a) * r - 0.15;
      py = -1.6 + u * 2.1;
      pz = Math.sin(a) * r;
      layer = 0;
      size = 0.6 + rand() * 0.55;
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
