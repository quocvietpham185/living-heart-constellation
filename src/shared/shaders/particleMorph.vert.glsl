attribute vec3 aTargetPosition;
attribute float aScale;
attribute float aPhase;
attribute float aLayerFrom;
attribute float aLayerTo;

uniform float uTime;
uniform float uMorphProgress;
uniform float uHeartbeatStrength;
uniform float uTapBurst;
uniform float uAudioBass;
uniform float uAudioMid;
uniform vec3 uAttractPoint;
uniform float uAttractStrength;
uniform float uDisperse;
uniform float uPixelRatio;
uniform float uPointSizeScale;
uniform vec3 uColorCore;
uniform vec3 uColorShell;
uniform vec3 uColorAccent;

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;

mat2 rotate2D(float angle) {
  float s = sin(angle);
  float c = cos(angle);
  return mat2(c, -s, s, c);
}

void main() {
  // Smooth staggered morph so particles cascade like fireflies rather than moving rigidly
  float delay = fract(aPhase * 0.3183098) * 0.28;
  float localMorph = clamp((uMorphProgress - delay) / (1.0 - 0.28), 0.0, 1.0);
  float smoothMorph = localMorph * localMorph * (3.0 - 2.0 * localMorph);

  vec3 pos = mix(position, aTargetPosition, smoothMorph);
  float layer = mix(aLayerFrom, aLayerTo, smoothMorph);

  // Spiraling vortex lift during shape transition (e.g., Heart -> Christmas Tree)
  float transitionArch = sin(smoothMorph * 3.14159265);
  if (transitionArch > 0.001) {
    float swirlAngle = transitionArch * (1.35 + 0.35 * sin(aPhase));
    pos.xz = rotate2D(swirlAngle) * pos.xz;
    pos.y += transitionArch * 0.32 * sin(aPhase * 2.0);
    pos += normalize(pos + vec3(0.0001)) * (transitionArch * 0.34);
  }

  // Two-phase biological heartbeat ("lub-dub") at ~72 BPM
  float period = 60.0 / 72.0;
  float beatPhase = fract(uTime / period);
  float lub = exp(-pow((beatPhase - 0.14) / 0.055, 2.0));
  float dub = 0.62 * exp(-pow((beatPhase - 0.30) / 0.065, 2.0));
  float heartbeat = (lub + dub) * uHeartbeatStrength;

  // Halo particles lag slightly behind core beat for a shockwave ripple + audio bass breathing
  float radialPulse = 1.0;
  if (layer < 0.5) {
    radialPulse += heartbeat * 0.135 + uAudioBass * 0.095;
  } else if (layer < 1.5) {
    radialPulse += heartbeat * 0.095 + uAudioBass * 0.07;
  } else {
    float echoPhase = fract((uTime - 0.08) / period);
    float haloBeat = exp(-pow((echoPhase - 0.18) / 0.09, 2.0)) * uHeartbeatStrength;
    radialPulse += haloBeat * 0.085 + uAudioMid * 0.12;
  }
  radialPulse += uTapBurst * (0.18 + 0.08 * sin(aPhase * 4.0));
  pos *= radialPulse;

  // Gentle organic stardust drift amplified subtly by music mid-band
  float driftAmp = mix(0.032, 0.075, step(1.5, layer)) * (1.0 + uAudioMid * 0.45);
  pos.x += sin(uTime * 0.9 + aPhase * 2.1 + pos.y * 0.8) * driftAmp;
  pos.y += cos(uTime * 0.75 + aPhase * 1.7 + pos.x * 0.8) * driftAmp;
  pos.z += sin(uTime * 0.85 + aPhase * 2.5) * driftAmp;

  // Sub-page dispersion: gently expand into an atmospheric starry backdrop
  if (uDisperse > 0.001) {
    vec3 spreadDir = normalize(pos + vec3(sin(aPhase), cos(aPhase * 1.3), sin(aPhase * 0.7)) * 0.5);
    pos = mix(pos, pos * 1.75 + spreadDir * (1.8 + fract(aPhase) * 2.6), uDisperse);
  }

  // Long-press magnetic attraction gesture (Easter Egg)
  if (uAttractStrength > 0.001) {
    vec3 toTarget = uAttractPoint - pos;
    float distToFinger = length(toTarget);
    float pull = uAttractStrength * smoothstep(5.5, 0.25, distToFinger) * 0.62;
    pos += toTarget * pull;
  }

  // Color blending across volumetric core -> shell -> accent ribbon/halo
  vec3 baseColor = mix(uColorCore, uColorShell, clamp(layer, 0.0, 1.0));
  baseColor = mix(baseColor, uColorAccent, clamp(layer - 1.0, 0.0, 1.0));

  float twinkle = 0.74 + 0.26 * sin(uTime * 2.6 + aPhase * 5.0 + uAudioMid * 1.4);
  float audioGlow = uAudioBass * 0.28 + uAudioMid * 0.22 * step(1.5, layer);
  vColor = baseColor * (0.92 + heartbeat * 0.24 + uTapBurst * 0.35 + audioGlow);
  vSparkle = clamp(twinkle + uAudioMid * 0.2, 0.0, 1.35);
  vAlpha = mix(0.95, 0.42, uDisperse * 0.75) * twinkle;

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float depthScale = 22.0 / max(1.5, -mvPosition.z);
  float sizeBoost = 1.0 + heartbeat * 0.16 + transitionArch * 0.22 + uTapBurst * 0.25 + uAudioBass * 0.22 + uAudioMid * 0.14 * step(1.5, layer);
  gl_PointSize = clamp(aScale * depthScale * uPixelRatio * uPointSizeScale * sizeBoost, 1.5, 42.0);
}
