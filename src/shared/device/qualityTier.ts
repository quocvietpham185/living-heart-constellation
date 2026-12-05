export type QualityTierName = 'low' | 'medium' | 'high';

export interface DeviceHints {
  userAgent?: string;
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
  devicePixelRatio?: number;
  maxTouchPoints?: number;
  viewportWidth?: number;
}

export interface QualityProfile {
  tier: QualityTierName;
  isMobile: boolean;
  particleCount: number;
  snowCount: number;
  maxDpr: number;
  effectiveDpr: number;
  enableBloom: boolean;
  bloomResolutionScale: number;
  fakeBloomBoost: number;
  pointSizeScale: number;
}

const MOBILE_UA_REGEX = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile/i;

export function detectIsMobile(hints: DeviceHints): boolean {
  const uaMobile = hints.userAgent ? MOBILE_UA_REGEX.test(hints.userAgent) : false;
  const touchSmallScreen =
    (hints.maxTouchPoints ?? 0) > 1 && (hints.viewportWidth ?? 1280) <= 1024;
  return uaMobile || touchSmallScreen;
}

/**
 * Computes a mobile-safe WebGL quality profile.
 * Always clamps DPR <= 1.5 on mobile (and <= 2.0 on desktop) so 3x Retina displays
 * never burn 9x fragment fill-rate.
 */
export function resolveQualityProfile(
  hints: DeviceHints,
  overrideTier?: QualityTierName
): QualityProfile {
  const isMobile = detectIsMobile(hints);
  const rawDpr = Math.max(1, hints.devicePixelRatio ?? 1);
  const cores = hints.hardwareConcurrency ?? (isMobile ? 4 : 8);
  const memGb = hints.deviceMemoryGb ?? (isMobile ? 4 : 8);

  let tier: QualityTierName;
  if (overrideTier) {
    tier = overrideTier;
  } else if (!isMobile && cores >= 6 && memGb >= 8) {
    tier = 'high';
  } else if (isMobile && (cores <= 4 || memGb <= 3)) {
    tier = 'low';
  } else {
    tier = 'medium';
  }

  const maxDpr = isMobile ? (tier === 'low' ? 1.25 : 1.5) : 2.0;
  const effectiveDpr = Math.min(rawDpr, maxDpr);

  if (tier === 'high') {
    return {
      tier: 'high',
      isMobile,
      particleCount: isMobile ? 16000 : 28000,
      snowCount: isMobile ? 450 : 900,
      maxDpr,
      effectiveDpr,
      enableBloom: true,
      bloomResolutionScale: 0.75,
      fakeBloomBoost: 0.15,
      pointSizeScale: 1.0,
    };
  }

  if (tier === 'medium') {
    return {
      tier: 'medium',
      isMobile,
      particleCount: isMobile ? 11000 : 18000,
      snowCount: isMobile ? 320 : 600,
      maxDpr,
      effectiveDpr,
      enableBloom: true,
      bloomResolutionScale: 0.5,
      fakeBloomBoost: 0.35,
      pointSizeScale: isMobile ? 1.15 : 1.05,
    };
  }

  return {
    tier: 'low',
    isMobile,
    particleCount: 5500,
    snowCount: 180,
    maxDpr,
    effectiveDpr,
    enableBloom: false,
    bloomResolutionScale: 0.5,
    fakeBloomBoost: 0.9,
    pointSizeScale: 1.32,
  };
}

export function getBrowserDeviceHints(): DeviceHints {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {};
  }
  const navWithMem = navigator as Navigator & { deviceMemory?: number };
  return {
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemoryGb: navWithMem.deviceMemory,
    devicePixelRatio: window.devicePixelRatio,
    maxTouchPoints: navigator.maxTouchPoints,
    viewportWidth: window.innerWidth,
  };
}

/**
 * Returns the next lower tier when sustained FPS drops below threshold,
 * or null if already at the lowest tier.
 */
export function downgradeTier(current: QualityTierName): QualityTierName | null {
  if (current === 'high') return 'medium';
  if (current === 'medium') return 'low';
  return null;
}
