import * as THREE from 'three';
import gsap from 'gsap';
import {
  buildTetDioramaLayout,
  type Vec3Tuple,
} from '../shared/geometry/tetLayout';
import { createSeededRandom } from '../shared/geometry/mathUtils';
import type { TetEnvelopeItem } from '../content/types';

interface HangingEnvelopeNode {
  item: TetEnvelopeItem;
  pivot: THREE.Group;
  hitProxy: THREE.Mesh;
  baseYaw: number;
  swayPhase: number;
  openedRing: THREE.Mesh;
}

interface SwayingProp {
  pivot: THREE.Object3D;
  phase: number;
  amplitude: number;
  speed: number;
}

interface FallingPetalState {
  x: number;
  y: number;
  z: number;
  fallSpeed: number;
  swayFreq: number;
  swayAmp: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  scale: number;
  phase: number;
}

/**
 * Creates a smoothly tapered organic branch TubeGeometry along a CatmullRomCurve3
 * so bonsai limbs taper gracefully from gnarled base to delicate twig tips.
 */
function createTaperedBranchGeometry(
  points: Vec3Tuple[],
  baseRadius: number,
  tipRadius: number,
  tubularSegments = 18,
  radialSegments = 7
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p.x, p.y, p.z))
  );
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const vertices: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, P);
    // Slight organic gnarl modulation along bark
    const radius =
      THREE.MathUtils.lerp(baseRadius, tipRadius, Math.pow(u, 0.85)) *
      (1 + 0.08 * Math.sin(u * Math.PI * 5));

    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      N.set(
        cosA * normal.x + sinA * binormal.x,
        cosA * normal.y + sinA * binormal.y,
        cosA * normal.z + sinA * binormal.z
      ).normalize();

      v.copy(P).addScaledVector(N, radius);
      vertices.push(v.x, v.y, v.z);
      normals.push(N.x, N.y, N.z);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds a single cupped 3D 5-petal blossom geometry (Hoa Mai / Hoa Đào)
 * used inside an InstancedMesh for rich sculptural flowers with zero dot-cloud feel.
 */
function createFivePetalFlowerGeometry(): THREE.BufferGeometry {
  const vertices: number[] = [];
  const indices: number[] = [];
  const petalCount = 5;
  const petalLen = 0.082;
  const petalHalfW = 0.036;

  // Center vertex
  vertices.push(0, 0.008, 0);

  for (let p = 0; p < petalCount; p++) {
    const baseAngle = (p / petalCount) * Math.PI * 2;
    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);
    const perpX = -sinA;
    const perpZ = cosA;

    const startIdx = vertices.length / 3;

    // 4 points forming a softly cupped teardrop petal
    const pLeft = [
      cosA * petalLen * 0.45 + perpX * petalHalfW,
      0.018,
      sinA * petalLen * 0.45 + perpZ * petalHalfW,
    ];
    const pRight = [
      cosA * petalLen * 0.45 - perpX * petalHalfW,
      0.018,
      sinA * petalLen * 0.45 - perpZ * petalHalfW,
    ];
    const pTipL = [
      cosA * petalLen * 0.92 + perpX * petalHalfW * 0.55,
      0.028,
      sinA * petalLen * 0.92 + perpZ * petalHalfW * 0.55,
    ];
    const pTipR = [
      cosA * petalLen * 0.92 - perpX * petalHalfW * 0.55,
      0.028,
      sinA * petalLen * 0.92 - perpZ * petalHalfW * 0.55,
    ];
    const pApex = [cosA * petalLen, 0.022, sinA * petalLen];

    vertices.push(...pLeft, ...pRight, ...pTipL, ...pTipR, ...pApex);

    // Connect center -> petal fan
    indices.push(0, startIdx, startIdx + 2);
    indices.push(0, startIdx + 2, startIdx + 4);
    indices.push(0, startIdx + 4, startIdx + 3);
    indices.push(0, startIdx + 3, startIdx + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a single curved teardrop petal geometry for falling Mai/Đào spring petals.
 */
function createSinglePetalGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.045);
  shape.bezierCurveTo(0.038, -0.02, 0.042, 0.028, 0, 0.052);
  shape.bezierCurveTo(-0.042, 0.028, -0.038, -0.02, 0, -0.045);
  const geo = new THREE.ShapeGeometry(shape, 5);
  return geo;
}

/**
 * Generates handcrafted crimson-and-gold Vietnamese Lì Xì envelope texture with calligraphy.
 */
function createEnvelopeTexture(
  calligraphy: string,
  luckyNumber: string,
  bannerText: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich crimson silk paper gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#c81e1e');
    grad.addColorStop(0.5, '#a81318');
    grad.addColorStop(1, '#7f0d12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 384);

    // Traditional golden double frame
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, 228, 356);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
    ctx.strokeRect(24, 24, 208, 336);

    // Curved top envelope flap fold
    ctx.beginPath();
    ctx.moveTo(14, 72);
    ctx.quadraticCurveTo(128, 122, 242, 72);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Central golden diamond / circular seal medallion
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(128, 186, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(128, 186, 52, 0, Math.PI * 2);
    ctx.fill();

    // Vietnamese calligraphy character
    ctx.fillStyle = '#fef08a';
    ctx.font = '700 44px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(calligraphy, 128, 188);

    // Subtle golden Mai blossom ornaments at bottom corners
    ctx.fillStyle = '#fde047';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(bannerText, 128, 304);

    ctx.fillStyle = 'rgba(254, 240, 138, 0.8)';
    ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(luckyNumber, 128, 334);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates vertical Vietnamese Câu Đối Tết red-and-gold calligraphy scroll texture.
 */
function createCoupletTexture(lines: string[]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 640);
    grad.addColorStop(0, '#b91c1c');
    grad.addColorStop(0.5, '#991b1b');
    grad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 192, 640);

    // Brocade golden border
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 16, 168, 608);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)';
    ctx.strokeRect(22, 26, 148, 588);

    // Top & bottom blossom ornaments
    ctx.fillStyle = '#fde047';
    ctx.font = '600 22px serif';
    ctx.textAlign = 'center';
    ctx.fillText('❀', 96, 62);
    ctx.fillText('❀', 96, 594);

    // Stacked vertical Vietnamese calligraphy words
    ctx.fillStyle = '#fef08a';
    ctx.font = '700 34px "Cormorant Garamond", Georgia, serif';
    ctx.textBaseline = 'middle';

    const startY = 128;
    const stepY = 410 / Math.max(1, lines.length - 1);
    lines.forEach((word, idx) => {
      ctx.fillText(word, 96, startY + idx * stepY);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates realistic green dong-leaf texture for Bánh Chưng Xanh.
 */
function createBanhChungTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2d6a3e';
    ctx.fillRect(0, 0, 256, 256);

    // Diagonal dong leaf veins
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.22)';
    ctx.lineWidth = 2;
    for (let i = -256; i < 512; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }

    // Subtle folded leaf edges
    ctx.strokeStyle = 'rgba(20, 62, 34, 0.55)';
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 244, 244);

    // Natural cream bamboo tie strips (lạt giang)
    ctx.fillStyle = '#e7d5a8';
    ctx.fillRect(72, 0, 12, 256);
    ctx.fillRect(172, 0, 12, 256);
    ctx.fillRect(0, 72, 256, 12);
    ctx.fillRect(0, 172, 256, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Handcrafted Sculptural 3D Vietnamese Tết Diorama (Zero Neon / Zero Dot-Cloud):
 * - Warm directional & candlelit lacquer pavilion lighting rig
 * - Gnarled sculptural Bonsai Mai Vàng + hundreds of real 5-petal 3D flowers
 * - Ceramic lotus bonsai pot + crimson lacquer circular pedestal
 * - 4 pleated red silk lanterns swaying warmly
 * - 8 clickable Red Lì Xì Envelopes with Vietnamese calligraphy
 * - Pair of hanging Câu Đối Đỏ calligraphy scrolls
 * - Bánh Chưng Xanh (dong leaves + bamboo ties) + Fruit/Sweets lacquer tray
 * - Real 3D falling Mai & Đào petals fluttering in the spring breeze
 */
export class TetDiorama {
  public readonly group = new THREE.Group();
  public readonly hitProxies: THREE.Object3D[] = [];

  private readonly envelopes: HangingEnvelopeNode[] = [];
  private readonly swayingProps: SwayingProp[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly lanternLight: THREE.PointLight;
  private readonly lanternMaterials: THREE.MeshStandardMaterial[] = [];

  private readonly fallingMaiPetals: THREE.InstancedMesh;
  private readonly fallingDaoPetals: THREE.InstancedMesh;
  private readonly petalStates: FallingPetalState[] = [];
  private readonly petalDummy = new THREE.Object3D();

  private visibleState = false;
  private colorMode: 'dark' | 'light' = 'dark';
  private showTimeline: gsap.core.Timeline | null = null;

  constructor(
    tetEnvelopes: TetEnvelopeItem[],
    openedEnvelopeIds: ReadonlySet<string>,
    isMobile: boolean,
    customText?: {
      coupletLeft?: string[];
      coupletRight?: string[];
      envelopeBanner?: string;
    }
  ) {
    this.group.visible = false;
    this.group.scale.setScalar(0.001);

    // 1. Warm tactile studio & lantern lighting (no neon!)
    this.hemiLight = new THREE.HemisphereLight(0xfff1d0, 0x3b0f14, 1.15);
    this.keyLight = new THREE.DirectionalLight(0xffe6b3, 1.9);
    this.keyLight.position.set(4.2, 6.2, 5.0);
    this.rimLight = new THREE.DirectionalLight(0xff9b71, 0.85);
    this.rimLight.position.set(-4.5, 3.2, -3.8);
    this.lanternLight = new THREE.PointLight(0xffb554, 2.8, 10, 1.5);
    this.lanternLight.position.set(0, 1.45, 1.35);

    this.group.add(this.hemiLight, this.keyLight, this.rimLight, this.lanternLight);

    const layout = buildTetDioramaLayout(tetEnvelopes.length, isMobile ? 190 : 300);

    // 2. Lacquered Red-Gold Pedestal & Handcrafted Ceramic Bonsai Pot
    this.buildPedestalAndPot();

    // 3. Sculptural Gnarled Bonsai Mai Trunk & Branches
    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x432619,
      roughness: 0.88,
      metalness: 0.04,
    });
    this.disposables.push(barkMat);

    for (const branch of layout.branches) {
      const geo = createTaperedBranchGeometry(
        branch.points,
        branch.baseRadius,
        branch.tipRadius,
        branch.baseRadius > 0.1 ? 24 : 14,
        branch.baseRadius > 0.1 ? 9 : 6
      );
      this.disposables.push(geo);
      const mesh = new THREE.Mesh(geo, barkMat);
      this.group.add(mesh);
    }

    // 4. Hundreds of real 3D 5-petal Hoa Mai Vàng, Hoa Đào Phai & Lộc Non leaves
    this.buildInstancedBlossoms(layout.blossoms);

    // 5. 4 Sculpted Ribbed Red Silk Lanterns
    for (const lantern of layout.lanterns) {
      this.buildSilkLantern(lantern.position, lantern.scale, lantern.swayPhase);
    }

    const envelopeBanner = customText?.envelopeBanner?.trim() || '✿  LÌ XÌ XUÂN  ✿';
    const leftWords =
      customText?.coupletLeft && customText.coupletLeft.length > 0
        ? customText.coupletLeft
        : ['HOA', 'MAI', 'KHOE', 'SẮC', 'XUÂN'];
    const rightWords =
      customText?.coupletRight && customText.coupletRight.length > 0
        ? customText.coupletRight
        : ['TÌNH', 'MÃI', 'ĐẬM', 'SÂU', 'AN'];

    // 6. 8 Interactive Hanging Red Lì Xì Envelopes
    this.buildHangingEnvelopes(tetEnvelopes, layout.envelopes, openedEnvelopeIds, envelopeBanner);

    // 7. Flanking Hanging Vietnamese Câu Đối Scrolls
    this.buildCoupletScroll(new THREE.Vector3(-2.55, 0.15, -0.35), 0.34, leftWords, 0.4);
    this.buildCoupletScroll(new THREE.Vector3(2.55, 0.15, -0.35), -0.34, rightWords, 2.1);

    // 8. Traditional Tết Offerings at the base: Bánh Chưng Xanh, Watermelon/Tangerine Tray & Mứt Box
    this.buildTetOfferings();

    // 9. Falling 3D Mai & Đào Petals (real petal geometry, NOT dots)
    const petalCount = isMobile ? 64 : 110;
    const half = Math.floor(petalCount / 2);
    const petalGeo = createSinglePetalGeometry();
    const maiPetalMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x854d0e,
      emissiveIntensity: 0.18,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const daoPetalMat = new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      emissive: 0x9f1239,
      emissiveIntensity: 0.14,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    this.disposables.push(petalGeo, maiPetalMat, daoPetalMat);

    this.fallingMaiPetals = new THREE.InstancedMesh(petalGeo, maiPetalMat, half);
    this.fallingDaoPetals = new THREE.InstancedMesh(petalGeo, daoPetalMat, petalCount - half);
    this.group.add(this.fallingMaiPetals, this.fallingDaoPetals);

    const rand = createSeededRandom(20260201);
    for (let i = 0; i < petalCount; i++) {
      this.petalStates.push({
        x: (rand() - 0.5) * 7.8,
        y: (rand() - 0.5) * 6.4,
        z: (rand() - 0.5) * 6.8,
        fallSpeed: 0.28 + rand() * 0.42,
        swayFreq: 0.9 + rand() * 1.1,
        swayAmp: 0.28 + rand() * 0.4,
        rotX: rand() * Math.PI * 2,
        rotY: rand() * Math.PI * 2,
        rotZ: rand() * Math.PI * 2,
        spinX: (rand() - 0.5) * 1.6,
        spinY: (rand() - 0.5) * 1.4,
        spinZ: (rand() - 0.5) * 1.5,
        scale: 0.75 + rand() * 0.75,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  private buildPedestalAndPot(): void {
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x3b1216,
      roughness: 0.42,
      metalness: 0.12,
    });
    const crimsonLacquerMat = new THREE.MeshStandardMaterial({
      color: 0x8f181c,
      roughness: 0.28,
      metalness: 0.16,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.26,
      metalness: 0.78,
    });
    const soilMat = new THREE.MeshStandardMaterial({
      color: 0x2c1f18,
      roughness: 0.95,
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x3f6212,
      roughness: 0.9,
    });
    this.disposables.push(darkWoodMat, crimsonLacquerMat, goldMat, soilMat, mossMat);

    // Circular lacquer table pedestal
    const baseGeo = new THREE.CylinderGeometry(2.15, 2.28, 0.2, 48);
    const inlayGeo = new THREE.CylinderGeometry(1.94, 1.94, 0.215, 48);
    const trimGeo = new THREE.TorusGeometry(2.04, 0.022, 10, 56);
    this.disposables.push(baseGeo, inlayGeo, trimGeo);

    const baseMesh = new THREE.Mesh(baseGeo, darkWoodMat);
    baseMesh.position.y = -2.02;
    const inlayMesh = new THREE.Mesh(inlayGeo, crimsonLacquerMat);
    inlayMesh.position.y = -2.015;
    const trimMesh = new THREE.Mesh(trimGeo, goldMat);
    trimMesh.rotation.x = Math.PI / 2;
    trimMesh.position.y = -1.91;
    this.group.add(baseMesh, inlayMesh, trimMesh);

    // Sculpted ceramic bonsai pot using LatheGeometry
    const potProfile = [
      new THREE.Vector2(0.0, -1.9),
      new THREE.Vector2(0.48, -1.9),
      new THREE.Vector2(0.64, -1.68),
      new THREE.Vector2(0.76, -1.35),
      new THREE.Vector2(0.84, -1.24),
      new THREE.Vector2(0.74, -1.2),
      new THREE.Vector2(0.68, -1.27),
    ];
    const potGeo = new THREE.LatheGeometry(potProfile, 36);
    const potBandGeo = new THREE.TorusGeometry(0.72, 0.022, 10, 42);
    const soilGeo = new THREE.SphereGeometry(0.66, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45);
    const mossGeo = new THREE.SphereGeometry(0.24, 12, 8);
    this.disposables.push(potGeo, potBandGeo, soilGeo, mossGeo);

    const potMesh = new THREE.Mesh(potGeo, crimsonLacquerMat);
    const potBand = new THREE.Mesh(potBandGeo, goldMat);
    potBand.rotation.x = Math.PI / 2;
    potBand.position.y = -1.38;

    const soilMesh = new THREE.Mesh(soilGeo, soilMat);
    soilMesh.scale.set(1, 0.28, 1);
    soilMesh.position.y = -1.32;

    const moss1 = new THREE.Mesh(mossGeo, mossMat);
    moss1.scale.set(1.2, 0.35, 0.9);
    moss1.position.set(0.26, -1.26, 0.2);

    const moss2 = new THREE.Mesh(mossGeo, mossMat);
    moss2.scale.set(0.95, 0.3, 1.1);
    moss2.position.set(-0.28, -1.27, -0.15);

    this.group.add(potMesh, potBand, soilMesh, moss1, moss2);
  }

  private buildInstancedBlossoms(
    blossoms: Array<{
      position: Vec3Tuple;
      rotation: Vec3Tuple;
      scale: number;
      kind: 'mai' | 'dao' | 'leaf';
    }>
  ): void {
    const maiItems = blossoms.filter((b) => b.kind === 'mai');
    const daoItems = blossoms.filter((b) => b.kind === 'dao');
    const leafItems = blossoms.filter((b) => b.kind === 'leaf');

    const flowerGeo = createFivePetalFlowerGeometry();
    const stamenGeo = new THREE.SphereGeometry(0.02, 7, 7);
    const leafGeo = createSinglePetalGeometry();

    const maiMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xa16207,
      emissiveIntensity: 0.22,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    const stamenMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.5,
    });
    const daoMat = new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      emissive: 0x9f1239,
      emissiveIntensity: 0.16,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    this.disposables.push(flowerGeo, stamenGeo, leafGeo, maiMat, stamenMat, daoMat, leafMat);

    const dummy = new THREE.Object3D();

    if (maiItems.length > 0) {
      const maiMesh = new THREE.InstancedMesh(flowerGeo, maiMat, maiItems.length);
      const stamenMesh = new THREE.InstancedMesh(stamenGeo, stamenMat, maiItems.length);

      maiItems.forEach((b, i) => {
        dummy.position.set(b.position.x, b.position.y, b.position.z);
        dummy.rotation.set(b.rotation.x, b.rotation.y, b.rotation.z);
        dummy.scale.setScalar(b.scale);
        dummy.updateMatrix();
        maiMesh.setMatrixAt(i, dummy.matrix);
        stamenMesh.setMatrixAt(i, dummy.matrix);
      });
      maiMesh.instanceMatrix.needsUpdate = true;
      stamenMesh.instanceMatrix.needsUpdate = true;
      this.group.add(maiMesh, stamenMesh);
    }

    if (daoItems.length > 0) {
      const daoMesh = new THREE.InstancedMesh(flowerGeo, daoMat, daoItems.length);
      daoItems.forEach((b, i) => {
        dummy.position.set(b.position.x, b.position.y, b.position.z);
        dummy.rotation.set(b.rotation.x, b.rotation.y, b.rotation.z);
        dummy.scale.setScalar(b.scale * 0.92);
        dummy.updateMatrix();
        daoMesh.setMatrixAt(i, dummy.matrix);
      });
      daoMesh.instanceMatrix.needsUpdate = true;
      this.group.add(daoMesh);
    }

    if (leafItems.length > 0) {
      const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafItems.length);
      leafItems.forEach((b, i) => {
        dummy.position.set(b.position.x, b.position.y, b.position.z);
        dummy.rotation.set(b.rotation.x, b.rotation.y, b.rotation.z);
        dummy.scale.setScalar(b.scale * 1.4);
        dummy.updateMatrix();
        leafMesh.setMatrixAt(i, dummy.matrix);
      });
      leafMesh.instanceMatrix.needsUpdate = true;
      this.group.add(leafMesh);
    }
  }

  private buildSilkLantern(pos: Vec3Tuple, scale: number, swayPhase: number): void {
    const pivot = new THREE.Group();
    pivot.position.set(pos.x, pos.y + 0.35, pos.z);
    pivot.scale.setScalar(scale);

    // Classic ribbed oval lantern profile via LatheGeometry
    const points: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const angle = t * Math.PI;
      const rib = 1 + 0.045 * Math.sin(t * Math.PI * 8);
      const r = Math.max(0.05, Math.sin(angle) * 0.25 * rib);
      const y = -0.35 - Math.cos(angle) * 0.3;
      points.push(new THREE.Vector2(r, y));
    }
    const bodyGeo = new THREE.LatheGeometry(points, 20);
    const capGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.06, 16);
    const cordGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.32, 6);
    const tasselGeo = new THREE.ConeGeometry(0.042, 0.24, 10);

    const silkMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.62,
      roughness: 0.45,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.45,
      metalness: 0.25,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.28,
      metalness: 0.72,
    });
    this.lanternMaterials.push(silkMat);
    this.disposables.push(bodyGeo, capGeo, cordGeo, tasselGeo, silkMat, capMat, goldMat);

    const cord = new THREE.Mesh(cordGeo, goldMat);
    cord.position.y = -0.16;

    const body = new THREE.Mesh(bodyGeo, silkMat);
    const topCap = new THREE.Mesh(capGeo, capMat);
    topCap.position.y = -0.05;
    const bottomCap = new THREE.Mesh(capGeo, capMat);
    bottomCap.position.y = -0.65;

    const tassel = new THREE.Mesh(tasselGeo, goldMat);
    tassel.position.y = -0.82;

    pivot.add(cord, body, topCap, bottomCap, tassel);
    this.group.add(pivot);
    this.swayingProps.push({ pivot, phase: swayPhase, amplitude: 0.07, speed: 1.35 });
  }

  private buildHangingEnvelopes(
    items: TetEnvelopeItem[],
    anchors: Array<{
      branchAttach: Vec3Tuple;
      envelopeCenter: Vec3Tuple;
      facingYaw: number;
      swayPhase: number;
    }>,
    openedEnvelopeIds: ReadonlySet<string>,
    envelopeBanner: string
  ): void {
    const boxGeo = new THREE.BoxGeometry(0.28, 0.42, 0.026);
    const cordGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.22, 6);
    const tasselGeo = new THREE.ConeGeometry(0.024, 0.11, 8);
    const ringGeo = new THREE.RingGeometry(0.18, 0.22, 24);
    const hitGeo = new THREE.SphereGeometry(0.36, 8, 8);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.3,
      metalness: 0.75,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.45,
    });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.disposables.push(boxGeo, cordGeo, tasselGeo, ringGeo, hitGeo, goldMat, sideMat, hitMat);

    items.forEach((item, idx) => {
      const anchor = anchors[idx];
      if (!anchor) return;

      const pivot = new THREE.Group();
      pivot.position.set(anchor.branchAttach.x, anchor.branchAttach.y, anchor.branchAttach.z);
      pivot.rotation.y = anchor.facingYaw;

      const dropY = anchor.envelopeCenter.y - anchor.branchAttach.y;
      const cord = new THREE.Mesh(cordGeo, goldMat);
      cord.scale.y = Math.max(0.5, Math.abs(dropY) / 0.22);
      cord.position.y = dropY * 0.5;

      const frontTex = createEnvelopeTexture(item.calligraphy, item.luckyNumber, envelopeBanner);
      const faceMat = new THREE.MeshStandardMaterial({
        map: frontTex,
        roughness: 0.36,
        metalness: 0.15,
      });
      this.disposables.push(frontTex, faceMat);

      const envelopeMesh = new THREE.Mesh(boxGeo, [
        sideMat,
        sideMat,
        sideMat,
        sideMat,
        faceMat,
        faceMat,
      ]);
      envelopeMesh.position.y = dropY - 0.12;

      const tassel = new THREE.Mesh(tasselGeo, goldMat);
      tassel.position.y = dropY - 0.38;

      // Subtle golden halo indicator shown once user opens this envelope
      const openedMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: openedEnvelopeIds.has(item.id) ? 0.85 : 0.0,
      });
      this.disposables.push(openedMat);
      const openedRing = new THREE.Mesh(ringGeo, openedMat);
      openedRing.position.set(0, dropY - 0.12, 0.025);

      const hitProxy = new THREE.Mesh(hitGeo, hitMat);
      hitProxy.position.y = dropY - 0.12;
      hitProxy.userData = {
        hitKind: 'tetEnvelope',
        envelopeId: item.id,
      };

      pivot.add(cord, envelopeMesh, tassel, openedRing, hitProxy);
      this.group.add(pivot);
      this.hitProxies.push(hitProxy);
      this.envelopes.push({
        item,
        pivot,
        hitProxy,
        baseYaw: anchor.facingYaw,
        swayPhase: anchor.swayPhase,
        openedRing,
      });
    });
  }

  private buildCoupletScroll(
    position: THREE.Vector3,
    yaw: number,
    words: string[],
    swayPhase: number
  ): void {
    const pivot = new THREE.Group();
    pivot.position.set(position.x, position.y + 0.92, position.z);
    pivot.rotation.y = yaw;

    const tex = createCoupletTexture(words);
    const scrollGeo = new THREE.PlaneGeometry(0.56, 1.84);
    const scrollMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.52,
      side: THREE.DoubleSide,
    });
    const rodGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.68, 12);
    const rodMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.4,
      metalness: 0.2,
    });
    const knobGeo = new THREE.SphereGeometry(0.042, 10, 10);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.25,
      metalness: 0.78,
    });
    this.disposables.push(tex, scrollGeo, scrollMat, rodGeo, rodMat, knobGeo, goldMat);

    const cloth = new THREE.Mesh(scrollGeo, scrollMat);
    cloth.position.y = -0.92;

    const topRod = new THREE.Mesh(rodGeo, rodMat);
    topRod.rotation.z = Math.PI / 2;
    const bottomRod = new THREE.Mesh(rodGeo, rodMat);
    bottomRod.rotation.z = Math.PI / 2;
    bottomRod.position.y = -1.84;

    [-0.35, 0.35].forEach((xOff) => {
      const kTop = new THREE.Mesh(knobGeo, goldMat);
      kTop.position.set(xOff, 0, 0);
      const kBot = new THREE.Mesh(knobGeo, goldMat);
      kBot.position.set(xOff, -1.84, 0);
      pivot.add(kTop, kBot);
    });

    pivot.add(cloth, topRod, bottomRod);
    this.group.add(pivot);
    this.swayingProps.push({ pivot, phase: swayPhase, amplitude: 0.035, speed: 1.05 });
  }

  private buildTetOfferings(): void {
    // 1. Bánh Chưng Xanh wrapped in textured dong leaves + bamboo lạt ties
    const banhTex = createBanhChungTexture();
    const banhGeo = new THREE.BoxGeometry(0.56, 0.2, 0.56);
    const banhMat = new THREE.MeshStandardMaterial({
      map: banhTex,
      roughness: 0.75,
    });
    const banh1 = new THREE.Mesh(banhGeo, banhMat);
    banh1.position.set(-1.12, -1.8, 0.68);
    banh1.rotation.y = 0.28;

    const banh2 = new THREE.Mesh(banhGeo, banhMat);
    banh2.position.set(-1.14, -1.6, 0.66);
    banh2.rotation.y = 0.42;
    this.disposables.push(banhTex, banhGeo, banhMat);
    this.group.add(banh1, banh2);

    // 2. Red Lacquer Fruit Tray with Watermelon & Golden Tangerines
    const trayGeo = new THREE.CylinderGeometry(0.46, 0.32, 0.1, 28);
    const trayMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.3,
      metalness: 0.18,
    });
    const melonGeo = new THREE.SphereGeometry(0.24, 18, 14);
    const melonMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.45,
    });
    const tangerineGeo = new THREE.SphereGeometry(0.11, 14, 12);
    const tangerineMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.42,
    });
    this.disposables.push(trayGeo, trayMat, melonGeo, melonMat, tangerineGeo, tangerineMat);

    const trayGroup = new THREE.Group();
    trayGroup.position.set(1.16, -1.85, 0.66);
    trayGroup.add(new THREE.Mesh(trayGeo, trayMat));

    const melon = new THREE.Mesh(melonGeo, melonMat);
    melon.position.set(-0.08, 0.24, -0.05);
    trayGroup.add(melon);

    const tangerineCoords: Array<[number, number, number]> = [
      [0.2, 0.14, 0.12],
      [0.14, 0.14, -0.14],
      [-0.16, 0.14, 0.2],
    ];
    tangerineCoords.forEach(([x, y, z]) => {
      const t = new THREE.Mesh(tangerineGeo, tangerineMat);
      t.scale.set(1.08, 0.88, 1.08);
      t.position.set(x, y, z);
      trayGroup.add(t);
    });
    this.group.add(trayGroup);

    // 3. Hexagonal Red & Gold Lacquer Hộp Mứt Tết behind the pot
    const mutBoxGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.18, 6);
    const mutLidGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.05, 6);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.28,
      metalness: 0.72,
    });
    const knobGeo = new THREE.SphereGeometry(0.055, 12, 10);
    this.disposables.push(mutBoxGeo, mutLidGeo, goldMat, knobGeo);

    const mutGroup = new THREE.Group();
    mutGroup.position.set(0.08, -1.82, -1.22);
    mutGroup.add(new THREE.Mesh(mutBoxGeo, trayMat));
    const lid = new THREE.Mesh(mutLidGeo, trayMat);
    lid.position.y = 0.1;
    const lidKnob = new THREE.Mesh(knobGeo, goldMat);
    lidKnob.position.y = 0.15;
    mutGroup.add(lid, lidKnob);
    this.group.add(mutGroup);
  }

  public setColorMode(mode: 'dark' | 'light'): void {
    this.colorMode = mode;
    if (mode === 'light') {
      // Bright warm Vietnamese Mùng 1 spring morning sunshine
      this.hemiLight.intensity = 1.65;
      this.keyLight.intensity = 2.25;
      this.rimLight.intensity = 0.75;
      this.lanternLight.intensity = 1.3;
      this.lanternMaterials.forEach((mat) => {
        mat.emissiveIntensity = 0.22;
      });
    } else {
      // Cozy lantern-lit Giao Thừa evening
      this.hemiLight.intensity = 1.05;
      this.keyLight.intensity = 1.75;
      this.rimLight.intensity = 0.9;
      this.lanternLight.intensity = 3.1;
      this.lanternMaterials.forEach((mat) => {
        mat.emissiveIntensity = 0.65;
      });
    }
  }

  public setVisible(show: boolean): void {
    if (show === this.visibleState) return;
    this.visibleState = show;
    this.showTimeline?.kill();

    if (show) {
      this.group.visible = true;
      this.group.position.y = -0.65;
      this.showTimeline = gsap.timeline();
      this.showTimeline.to(
        this.group.scale,
        { x: 1, y: 1, z: 1, duration: 1.05, ease: 'back.out(1.25)' },
        0
      );
      this.showTimeline.to(
        this.group.position,
        { y: 0, duration: 1.05, ease: 'power3.out' },
        0
      );
    } else {
      this.showTimeline = gsap.timeline({
        onComplete: () => {
          if (!this.visibleState) {
            this.group.visible = false;
          }
        },
      });
      this.showTimeline.to(
        this.group.scale,
        { x: 0.001, y: 0.001, z: 0.001, duration: 0.55, ease: 'power2.in' },
        0
      );
    }
  }

  public markEnvelopeOpened(envelopeId: string): void {
    const node = this.envelopes.find((e) => e.item.id === envelopeId);
    if (!node) return;
    const mat = node.openedRing.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.85;
    gsap.fromTo(
      node.pivot.rotation,
      { z: -0.22 },
      { z: 0, duration: 0.85, ease: 'elastic.out(1, 0.35)' }
    );
  }

  public getEnvelopeWorldPosition(envelopeId: string): THREE.Vector3 | null {
    const node = this.envelopes.find((e) => e.item.id === envelopeId);
    if (!node) return null;
    const out = new THREE.Vector3();
    node.hitProxy.getWorldPosition(out);
    return out;
  }

  public update(dt: number, elapsed: number): void {
    if (!this.group.visible) return;

    // Warm candlelight breathe on lantern PointLight
    const baseLantern = this.colorMode === 'light' ? 1.3 : 3.1;
    this.lanternLight.intensity = baseLantern + Math.sin(elapsed * 4.2) * 0.25 + Math.cos(elapsed * 7.1) * 0.12;

    // Gentle spring breeze sway for lanterns & Câu Đối scrolls
    for (const prop of this.swayingProps) {
      prop.pivot.rotation.z = Math.sin(elapsed * prop.speed + prop.phase) * prop.amplitude;
    }

    // Gentle breeze flutter for hanging Red Lì Xì Envelopes
    for (const env of this.envelopes) {
      env.pivot.rotation.z = Math.sin(elapsed * 1.65 + env.swayPhase) * 0.075;
      env.pivot.rotation.y = env.baseYaw + Math.sin(elapsed * 0.9 + env.swayPhase) * 0.16;
    }

    // Update tumbling 3D Mai & Đào spring petals
    const half = this.fallingMaiPetals.count;
    for (let i = 0; i < this.petalStates.length; i++) {
      const p = this.petalStates[i];
      p.y -= p.fallSpeed * dt;
      if (p.y < -2.6) {
        p.y = 3.4;
      }
      p.rotX += p.spinX * dt;
      p.rotY += p.spinY * dt;
      p.rotZ += p.spinZ * dt;

      const x = p.x + Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp;
      const z = p.z + Math.cos(elapsed * p.swayFreq * 0.8 + p.phase) * p.swayAmp;

      this.petalDummy.position.set(x, p.y, z);
      this.petalDummy.rotation.set(p.rotX, p.rotY, p.rotZ);
      this.petalDummy.scale.setScalar(p.scale);
      this.petalDummy.updateMatrix();

      if (i < half) {
        this.fallingMaiPetals.setMatrixAt(i, this.petalDummy.matrix);
      } else {
        this.fallingDaoPetals.setMatrixAt(i - half, this.petalDummy.matrix);
      }
    }
    this.fallingMaiPetals.instanceMatrix.needsUpdate = true;
    this.fallingDaoPetals.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.showTimeline?.kill();
    this.disposables.forEach((d) => d.dispose());
    this.fallingMaiPetals.dispose();
    this.fallingDaoPetals.dispose();
  }
}
