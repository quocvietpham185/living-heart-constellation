uniform float uFakeBloomBoost;
uniform float uGlobalOpacity;

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;

void main() {
  if (uGlobalOpacity <= 0.002) {
    discard;
  }
  vec2 centered = gl_PointCoord - vec2(0.5);
  float dist = length(centered);
  if (dist > 0.5) {
    discard;
  }

  // Hot luminous core + smooth exponential outer halo (no alpha texture lookup needed)
  float core = pow(clamp(1.0 - dist * 2.0, 0.0, 1.0), 3.0);
  float halo = smoothstep(0.5, 0.0, dist) * mix(0.45, 0.72, uFakeBloomBoost);
  float intensity = core * 1.15 + halo;

  vec3 finalColor = mix(vColor, vec3(1.0, 0.97, 0.98), core * 0.48 * vSparkle);
  float alpha = clamp(intensity * vAlpha * uGlobalOpacity, 0.0, 1.0);

  gl_FragColor = vec4(finalColor, alpha);
}
