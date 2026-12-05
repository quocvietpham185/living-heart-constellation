/**
 * Deterministic PRNG (Mulberry32) so particle layouts and Polaroid anchors
 * are reproducible across frames, devices, and unit tests.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Pure two-phase biological heartbeat waveform ("lub-dub") in [0, 1].
 * Mirrors the GLSL vertex shader beat function for tests & UI synchronization.
 */
export function evaluateHeartbeatPulse(timeSeconds: number, bpm = 72): number {
  const period = 60 / Math.max(30, bpm);
  const phase = ((timeSeconds % period) + period) % period / period;

  // Primary systolic peak ("lub") around phase 0.14
  const lub = Math.exp(-Math.pow((phase - 0.14) / 0.055, 2));
  // Secondary diastolic echo ("dub") around phase 0.30
  const dub = 0.62 * Math.exp(-Math.pow((phase - 0.30) / 0.065, 2));

  return clamp(lub + dub, 0, 1.15);
}

export interface ParticleCloudData {
  positions: Float32Array;
  /** 0 = inner volumetric core, 1 = primary shell/body, 2 = glowing accent/ribbon/halo */
  layerTypes: Float32Array;
  scales: Float32Array;
  phases: Float32Array;
}
