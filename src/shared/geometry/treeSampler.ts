import { createSeededRandom, type ParticleCloudData } from './mathUtils';

export interface TreeSampleOptions {
  count: number;
  height?: number;
  baseRadius?: number;
  seed?: number;
}

export interface PolaroidAnchor {
  position: [number, number, number];
  /** Outward Y-axis rotation in radians so the frame faces away from the tree trunk */
  rotationY: number;
  /** Subtle organic hanging tilt */
  tiltZ: number;
}

/**
 * Computes the outer cone radius at normalized height h in [0, 1],
 * scalloped into realistic tiered evergreen boughs.
 */
export function evaluateTreeRadiusAtHeight(h: number, baseRadius = 1.92): number {
  const clampedH = Math.min(1, Math.max(0, h));
  const linearCone = Math.pow(1 - clampedH, 0.92) * baseRadius;
  const tiers = 6.0;
  const tierFrac = (clampedH * tiers) % 1;
  // Each pine tier flares out near its bottom and tucks slightly under the tier above
  const tierSculpt = 0.76 + 0.28 * (1 - tierFrac);
  return Math.max(0.05, linearCone * tierSculpt);
}

/**
 * Generates a 3D Christmas Tree particle cloud designed as a direct morph target
 * from the beating heart: tiered foliage + golden spiral garland + 3D star topper + trunk.
 */
export function sampleChristmasTreeParticles(options: TreeSampleOptions): ParticleCloudData {
  const { count, height = 4.4, baseRadius = 1.92, seed = 20251225 } = options;
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError(`Tree particle count must be a positive integer, got ${count}`);
  }

  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const layerTypes = new Float32Array(count);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  const foliageEnd = Math.floor(count * 0.58);
  const ribbonEnd = Math.floor(count * 0.79);
  const starEnd = Math.floor(count * 0.89);
  const trunkEnd = Math.floor(count * 0.94);

  const baseY = -2.15;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let px: number;
    let py: number;
    let pz: number;
    let layer: number;
    let size: number;

    if (i < foliageEnd) {
      // Tiered pine foliage biased towards outer silhouette so branches read crisply
      const h = 1 - Math.sqrt(rand()); // More particles toward lower wider boughs
      const maxR = evaluateTreeRadiusAtHeight(h, baseRadius);
      const radialFill = 0.35 + 0.65 * Math.pow(rand(), 0.35);
      const theta = rand() * Math.PI * 2;
      // Slight pine branch droop toward outer tips
      const droop = radialFill * 0.12 * (1 - h);

      px = Math.cos(theta) * maxR * radialFill;
      py = baseY + h * height - droop;
      pz = Math.sin(theta) * maxR * radialFill;
      layer = radialFill > 0.86 ? 1 : 0;
      size = 0.65 + rand() * 0.85;
    } else if (i < ribbonEnd) {
      // Glowing golden light-garland spiraling 5.5 times around the tree
      const t = (i - foliageEnd) / Math.max(1, ribbonEnd - foliageEnd);
      const turns = 5.5;
      const theta = t * turns * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const outerR = evaluateTreeRadiusAtHeight(t, baseRadius) + 0.08 + (rand() - 0.5) * 0.06;

      px = Math.cos(theta) * outerR;
      py = baseY + t * height * 0.96 + (rand() - 0.5) * 0.05;
      pz = Math.sin(theta) * outerR;
      layer = 2; // Golden glow accent
      size = 0.95 + rand() * 1.1;
    } else if (i < starEnd) {
      // 3D 5-pointed star topper perched above the tree apex
      const starCenterY = baseY + height + 0.28;
      const armIndex = Math.floor(rand() * 5);
      const isOuterSegment = rand() > 0.25;
      const armAngle = (armIndex * 2 * Math.PI) / 5 + Math.PI / 2;
      const nextValleyAngle = armAngle + Math.PI / 5;
      const outerLen = 0.44;
      const innerLen = 0.18;

      const u = rand();
      const angle = isOuterSegment
        ? armAngle + (rand() - 0.5) * 0.22 * (1 - u)
        : nextValleyAngle + (rand() - 0.5) * 0.18;
      const rad = isOuterSegment ? u * outerLen : u * innerLen;

      px = Math.cos(angle) * rad;
      py = starCenterY + Math.sin(angle) * rad;
      pz = (rand() - 0.5) * (1 - rad / outerLen) * 0.18;
      layer = 2;
      size = 1.0 + rand() * 1.15;
    } else if (i < trunkEnd) {
      // Warm tree trunk base
      const h = rand();
      const theta = rand() * Math.PI * 2;
      const r = 0.22 * Math.sqrt(rand());
      px = Math.cos(theta) * r;
      py = baseY - 0.52 + h * 0.62;
      pz = Math.sin(theta) * r;
      layer = 0;
      size = 0.7 + rand() * 0.5;
    } else {
      // Magical drifting sparkles / fireflies around the Christmas tree
      const h = rand();
      const theta = rand() * Math.PI * 2;
      const r = evaluateTreeRadiusAtHeight(h, baseRadius) + 0.35 + rand() * 0.95;
      px = Math.cos(theta) * r;
      py = baseY + h * (height + 0.5);
      pz = Math.sin(theta) * r;
      layer = 2;
      size = 0.45 + rand() * 0.95;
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
 * Generates evenly spaced, non-overlapping golden-angle anchors on the outside
 * of the Christmas tree cone where 3D Polaroid memory frames hang.
 */
export function computePolaroidAnchors(
  count: number,
  height = 4.4,
  baseRadius = 1.92
): PolaroidAnchor[] {
  if (count <= 0) return [];
  const anchors: PolaroidAnchor[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5)); // ~2.39996 rad
  const baseY = -2.15;

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    // Hang between 16% and 78% of tree height so frames never clip trunk or star topper
    const h = 0.16 + t * 0.62;
    const coneRadius = evaluateTreeRadiusAtHeight(h, baseRadius);
    const orbitRadius = coneRadius + 0.24;
    const theta = i * goldenAngle + 0.35;

    const x = Math.cos(theta) * orbitRadius;
    const y = baseY + h * height;
    const z = Math.sin(theta) * orbitRadius;

    // Face outward along the radial vector (x, z)
    const rotationY = Math.atan2(x, z);
    const tiltZ = ((i % 3) - 1) * 0.085;

    anchors.push({
      position: [x, y, z],
      rotationY,
      tiltZ,
    });
  }

  return anchors;
}
