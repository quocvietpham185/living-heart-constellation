import * as THREE from 'three';
import { evaluateHeart2D } from './heartSampler';

/**
 * Generates a watertight, doubly-curved true 3D parametric heart BufferGeometry
 * (plump front & back lobes, sculpted cleft, tapered bottom tip — never flat-extruded).
 */
export function createTrue3DHeartGeometry(
  scale = 1.35,
  segU = 64,
  segV = 28,
  depthRatio = 0.56
): THREE.BufferGeometry {
  const safeU = Math.max(12, Math.floor(segU));
  const safeV = Math.max(8, Math.floor(segV));

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= safeV; iv++) {
    const vNorm = iv / safeV;
    const phi = vNorm * Math.PI; // 0 (front apex) -> PI (back apex)
    const radialWeight = Math.sin(phi);
    const zBase = Math.cos(phi) * depthRatio;

    for (let iu = 0; iu <= safeU; iu++) {
      const uNorm = iu / safeU;
      const theta = uNorm * Math.PI * 2;
      const [hx, hy] = evaluateHeart2D(theta);

      // Gentle plumpness modulation thicker in the heart lobes and pinched toward edge
      const lobeFullness = 0.68 + 0.32 * Math.sin(theta) * Math.sin(theta);
      // Slight upward curve tilt along lobes so profile reads gracefully from every angle
      const px = hx * radialWeight * scale;
      const py = hy * radialWeight * scale * (0.94 + 0.06 * Math.sin(phi));
      const pz = zBase * lobeFullness * scale;

      positions.push(px, py, pz);
      uvs.push(uNorm, vNorm);
    }
  }

  const stride = safeU + 1;
  for (let iv = 0; iv < safeV; iv++) {
    for (let iu = 0; iu < safeU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;

      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.center();
  return geo;
}

/**
 * Lofts a sculptural twisted Mobius-like flat metallic/ceramic ribbon along any 3D curve.
 */
export function createTwistedRibbonGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  options: {
    tubularSegments?: number;
    crossSegments?: number;
    width?: number;
    thickness?: number;
    twistTurns?: number;
    closed?: boolean;
  } = {}
): THREE.BufferGeometry {
  const tubularSegs = Math.max(16, options.tubularSegments ?? 120);
  const crossSegs = Math.max(6, options.crossSegments ?? 10);
  const width = options.width ?? 0.22;
  const thickness = options.thickness ?? 0.032;
  const twistTurns = options.twistTurns ?? 0.5;
  const closed = options.closed ?? true;

  const frames = curve.computeFrenetFrames(tubularSegs, closed);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const nAxis = new THREE.Vector3();
  const bAxis = new THREE.Vector3();
  const radial = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, pt);
    const twistAngle = u * Math.PI * 2 * twistTurns;
    const cosTw = Math.cos(twistAngle);
    const sinTw = Math.sin(twistAngle);

    const N = frames.normals[i];
    const B = frames.binormals[i];
    nAxis.copy(N).multiplyScalar(cosTw).addScaledVector(B, sinTw).normalize();
    bAxis.copy(B).multiplyScalar(cosTw).addScaledVector(N, -sinTw).normalize();

    // Subtle taper at ends when open
    const taper = closed ? 1.0 : Math.sin(u * Math.PI) * 0.65 + 0.35;

    for (let j = 0; j <= crossSegs; j++) {
      const v = j / crossSegs;
      const phi = v * Math.PI * 2;
      // Superellipse-like ribbon cross section with crisp sculptural edge ridge
      const rx = Math.cos(phi) * (width * 0.5 * taper);
      const ry = Math.sin(phi) * (thickness * 0.5 * taper);

      radial
        .copy(pt)
        .addScaledVector(nAxis, rx)
        .addScaledVector(bAxis, ry);

      positions.push(radial.x, radial.y, radial.z);
      uvs.push(u, v);
    }
  }

  const stride = crossSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < crossSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;

      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an organic double-curved botanical rose petal with pinched base,
 * concave blossom cup, and reflexed upper lip curl.
 */
export function createCurvedRosePetalGeometry(
  width = 0.52,
  height = 0.68,
  cupDepth = 0.22,
  lipCurl = 0.16,
  segU = 12,
  segV = 12
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base stem attachment, 1 = upper rim
    // Teardrop petal silhouette: narrow base swelling smoothly then gently notched top
    const silhouette = Math.sin(Math.pow(v, 0.72) * Math.PI * 0.92);
    const edgeNotch = v > 0.78 ? 1 - 0.08 * Math.pow((v - 0.78) / 0.22, 2) : 1;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const uCentered = u * 2 - 1; // [-1, 1]

      const px = uCentered * silhouette * (width * 0.5);
      const py = v * height * edgeNotch;
      // Cup curvature across width + reflex outward lip curl near top
      const cupZ =
        (1 - uCentered * uCentered) * Math.sin(v * Math.PI) * cupDepth -
        Math.pow(Math.max(0, v - 0.62) / 0.38, 2) * lipCurl;

      positions.push(px, py, cupZ);
      uvs.push(u, v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an interlocking spoked horology brass gear wheel centered in XZ plane.
 */
export function createPrecisionGearGeometry(
  pitchRadius = 0.5,
  teethCount = 16,
  thickness = 0.045,
  spokes = 5
): THREE.BufferGeometry {
  const outerR = pitchRadius * 1.1;
  const rootR = pitchRadius * 0.92;
  const innerRimR = pitchRadius * 0.74;
  const hubR = pitchRadius * 0.24;

  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teethCount;

  for (let i = 0; i < teethCount; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.32;
    const a3 = a0 + step * 0.56;
    const a4 = a0 + step * 0.7;

    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  // Hollow window cutouts between spokes
  if (spokes >= 3 && innerRimR > hubR * 1.45) {
    const spokeSpan = (Math.PI * 2) / spokes;
    const gapPad = 0.16;
    for (let s = 0; s < spokes; s++) {
      const startA = s * spokeSpan + gapPad;
      const endA = (s + 1) * spokeSpan - gapPad;
      if (endA <= startA + 0.1) continue;

      const hole = new THREE.Path();
      hole.absarc(0, 0, innerRimR, startA, endA, false);
      hole.lineTo(Math.cos(endA) * hubR, Math.sin(endA) * hubR);
      hole.absarc(0, 0, hubR, endA, startA, true);
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.18,
    bevelSize: thickness * 0.14,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}
