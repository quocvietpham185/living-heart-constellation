import { createSeededRandom } from './mathUtils';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface TetBranchSpec {
  points: Vec3Tuple[];
  baseRadius: number;
  tipRadius: number;
}

export interface TetBlossomPlacement {
  position: Vec3Tuple;
  rotation: Vec3Tuple;
  scale: number;
  kind: 'mai' | 'dao' | 'leaf';
}

export interface TetEnvelopeAnchor {
  branchAttach: Vec3Tuple;
  envelopeCenter: Vec3Tuple;
  facingYaw: number;
  swayPhase: number;
}

export interface TetLanternAnchor {
  position: Vec3Tuple;
  scale: number;
  swayPhase: number;
}

export interface TetDioramaLayout {
  branches: TetBranchSpec[];
  blossoms: TetBlossomPlacement[];
  envelopes: TetEnvelopeAnchor[];
  lanterns: TetLanternAnchor[];
}

function samplePolyline(points: Vec3Tuple[], t: number): Vec3Tuple {
  const clamped = Math.min(1, Math.max(0, t));
  const scaled = clamped * (points.length - 1);
  const idx = Math.min(points.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const a = points[idx];
  const b = points[idx + 1];
  return {
    x: a.x + (b.x - a.x) * localT,
    y: a.y + (b.y - a.y) * localT,
    z: a.z + (b.z - a.z) * localT,
  };
}

/**
 * Generates an organic, sculptural Vietnamese Bonsai Mai Vàng architecture:
 * - Gnarled S-curve main trunk rising from the ceramic pot at y = -1.25
 * - 7 sweeping asymmetric bonsai limbs + 12 outer flowering twigs
 * - Clustered 5-petal golden Mai blossoms, subtle pink Đào accents & spring green buds
 * - 8 non-overlapping hanging Red Lì Xì envelope anchors
 * - 4 flanking warm red silk lantern positions
 */
export function buildTetDioramaLayout(
  envelopeCount = 8,
  blossomBudget = 280,
  seed = 20260129
): TetDioramaLayout {
  const rand = createSeededRandom(seed);
  const branches: TetBranchSpec[] = [];

  // Primary S-curved gnarled trunk
  const trunkPoints: Vec3Tuple[] = [
    { x: 0.0, y: -1.25, z: 0.0 },
    { x: -0.18, y: -0.58, z: 0.14 },
    { x: 0.24, y: 0.15, z: -0.09 },
    { x: -0.06, y: 0.92, z: 0.08 },
    { x: 0.14, y: 1.56, z: -0.05 },
    { x: -0.04, y: 1.98, z: 0.04 },
  ];
  branches.push({ points: trunkPoints, baseRadius: 0.165, tipRadius: 0.042 });

  // 7 sweeping sculptural primary limbs reaching outward in 360°
  const limbSeeds: Array<{
    trunkT: number;
    angle: number;
    reach: number;
    lift: number;
    radius: number;
  }> = [
    { trunkT: 0.36, angle: 0.15, reach: 1.55, lift: 0.55, radius: 0.072 },
    { trunkT: 0.44, angle: 2.35, reach: 1.62, lift: 0.62, radius: 0.074 },
    { trunkT: 0.54, angle: -1.75, reach: 1.48, lift: 0.52, radius: 0.066 },
    { trunkT: 0.62, angle: 1.15, reach: 1.42, lift: 0.68, radius: 0.062 },
    { trunkT: 0.72, angle: -0.68, reach: 1.38, lift: 0.65, radius: 0.058 },
    { trunkT: 0.82, angle: 2.95, reach: 1.25, lift: 0.58, radius: 0.052 },
    { trunkT: 0.92, angle: -2.4, reach: 1.05, lift: 0.52, radius: 0.045 },
  ];

  const primaryLimbs: TetBranchSpec[] = [];

  for (const limb of limbSeeds) {
    const start = samplePolyline(trunkPoints, limb.trunkT);
    const dx = Math.cos(limb.angle);
    const dz = Math.sin(limb.angle);
    const midBend = (rand() - 0.5) * 0.32;

    const p1: Vec3Tuple = {
      x: start.x + dx * limb.reach * 0.42 - dz * midBend,
      y: start.y + limb.lift * 0.32,
      z: start.z + dz * limb.reach * 0.42 + dx * midBend,
    };
    const p2: Vec3Tuple = {
      x: start.x + dx * limb.reach * 0.78 + dz * midBend * 0.6,
      y: start.y + limb.lift * 0.74,
      z: start.z + dz * limb.reach * 0.78 - dx * midBend * 0.6,
    };
    const p3: Vec3Tuple = {
      x: start.x + dx * limb.reach,
      y: start.y + limb.lift + (rand() - 0.3) * 0.16,
      z: start.z + dz * limb.reach,
    };

    const limbSpec: TetBranchSpec = {
      points: [start, p1, p2, p3],
      baseRadius: limb.radius,
      tipRadius: 0.018,
    };
    branches.push(limbSpec);
    primaryLimbs.push(limbSpec);

    // 2 delicate upward-arching twigs sprouting from each main limb
    for (let k = 0; k < 2; k++) {
      const twigStart = samplePolyline(limbSpec.points, 0.48 + k * 0.28);
      const twigAngle = limb.angle + (k === 0 ? 0.65 : -0.68);
      const twigReach = 0.48 + rand() * 0.28;
      const twigLift = 0.28 + rand() * 0.25;
      const tMid: Vec3Tuple = {
        x: twigStart.x + Math.cos(twigAngle) * twigReach * 0.55,
        y: twigStart.y + twigLift * 0.5,
        z: twigStart.z + Math.sin(twigAngle) * twigReach * 0.55,
      };
      const tEnd: Vec3Tuple = {
        x: twigStart.x + Math.cos(twigAngle) * twigReach,
        y: twigStart.y + twigLift,
        z: twigStart.z + Math.sin(twigAngle) * twigReach,
      };
      branches.push({
        points: [twigStart, tMid, tEnd],
        baseRadius: 0.028,
        tipRadius: 0.011,
      });
    }
  }

  // Cluster real 3D 5-petal flowers along outer sections of limbs & twigs (never bare trunk base)
  const floweringBranches = branches.slice(1);
  const blossoms: TetBlossomPlacement[] = [];
  for (let i = 0; i < blossomBudget; i++) {
    const branch = floweringBranches[i % floweringBranches.length];
    const t = 0.28 + Math.pow(rand(), 0.72) * 0.72;
    const base = samplePolyline(branch.points, t);

    // Organic flower cluster offset around twig
    const theta = rand() * Math.PI * 2;
    const phi = rand() * Math.PI;
    const spread = 0.06 + rand() * 0.22;
    const position: Vec3Tuple = {
      x: base.x + Math.sin(phi) * Math.cos(theta) * spread,
      y: base.y + Math.cos(phi) * spread * 0.75 + 0.04,
      z: base.z + Math.sin(phi) * Math.sin(theta) * spread,
    };

    const pick = rand();
    const kind: 'mai' | 'dao' | 'leaf' =
      pick < 0.74 ? 'mai' : pick < 0.87 ? 'dao' : 'leaf';

    blossoms.push({
      position,
      rotation: {
        x: (rand() - 0.5) * 1.4,
        y: rand() * Math.PI * 2,
        z: (rand() - 0.5) * 1.4,
      },
      scale: kind === 'leaf' ? 0.65 + rand() * 0.45 : 0.72 + rand() * 0.68,
      kind,
    });
  }

  // Place 8 well-spaced interactive hanging Red Lì Xì Envelopes suspended cleanly under branch tips
  const envelopes: TetEnvelopeAnchor[] = [];
  const count = Math.max(0, envelopeCount);
  for (let i = 0; i < count; i++) {
    const angle = (i / Math.max(1, count)) * Math.PI * 2 + 0.25;
    const limb = primaryLimbs[i % primaryLimbs.length];
    const tip = samplePolyline(limb.points, 0.82);

    // Pull anchor nicely onto an unobstructed outer ring around the bonsai canopy
    const radius = 1.28 + (i % 2) * 0.34;
    const attachX = Math.cos(angle) * radius;
    const attachZ = Math.sin(angle) * radius;
    const attachY = Math.min(1.65, Math.max(0.15, tip.y - 0.05 + ((i % 3) - 1) * 0.22));
    const cordLength = 0.36 + (i % 2) * 0.1;

    envelopes.push({
      branchAttach: { x: attachX, y: attachY, z: attachZ },
      envelopeCenter: { x: attachX, y: attachY - cordLength, z: attachZ },
      facingYaw: Math.atan2(attachX, attachZ),
      swayPhase: i * 0.85,
    });
  }

  // 4 sculpted pleated silk lanterns flanking the upper bonsai pavilion
  const lanterns: TetLanternAnchor[] = [
    { position: { x: -2.05, y: 1.55, z: 0.65 }, scale: 1.0, swayPhase: 0.2 },
    { position: { x: 2.05, y: 1.62, z: 0.55 }, scale: 1.0, swayPhase: 1.7 },
    { position: { x: -1.55, y: 1.92, z: -1.35 }, scale: 0.88, swayPhase: 3.1 },
    { position: { x: 1.6, y: 1.85, z: -1.3 }, scale: 0.88, swayPhase: 4.5 },
  ];

  return { branches, blossoms, envelopes, lanterns };
}
