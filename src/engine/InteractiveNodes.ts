import * as THREE from 'three';
import gsap from 'gsap';
import type { AppPageId, EasterEggItem } from '../content/types';

interface SatellitePortalNode {
  page: AppPageId;
  label: string;
  accentDark: string;
  accentLight: string;
  orbitRadius: number;
  orbitSpeed: number;
  orbitPhase: number;
  yOffset: number;
  group: THREE.Group;
  charmPivot: THREE.Group;
  labelSprite: THREE.Sprite;
  hitProxy: THREE.Mesh;
}

interface HotspotEggNode {
  egg: EasterEggItem;
  group: THREE.Group;
  starPivot: THREE.Group;
  flareMat: THREE.SpriteMaterial;
  coreMat: THREE.MeshBasicMaterial;
  hitProxy: THREE.Mesh;
  baseY: number;
  phase: number;
  found: boolean;
}

/**
 * High-DPI refined floating label texture that adapts cleanly to Dark and Light modes.
 */
function createRefinedLabelTexture(
  text: string,
  accentHex: string,
  mode: 'dark' | 'light'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const padX = 56;
    const padY = 24;
    const pillW = canvas.width - padX * 2;
    const pillH = canvas.height - padY * 2;
    const radius = pillH / 2;

    // Soft glass backdrop matching active Light / Dark mode
    ctx.save();
    ctx.shadowColor = mode === 'light' ? 'rgba(159, 18, 57, 0.16)' : 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;

    ctx.fillStyle =
      mode === 'light' ? 'rgba(255, 250, 252, 0.88)' : 'rgba(14, 9, 28, 0.72)';
    ctx.beginPath();
    ctx.roundRect(padX, padY, pillW, pillH, radius);
    ctx.fill();
    ctx.restore();

    // Hairline metallic accent border
    ctx.strokeStyle = mode === 'light' ? `${accentHex}99` : `${accentHex}aa`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(padX, padY, pillW, pillH, radius);
    ctx.stroke();

    // Small glowing accent dot on left side
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(padX + 42, canvas.height / 2, 7, 0, Math.PI * 2);
    ctx.fill();

    // Refined crisp typography
    ctx.fillStyle = mode === 'light' ? '#4c112a' : '#fff5f7';
    ctx.font = '600 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2 + 12, canvas.height / 2 + 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Generates a soft 4-point starlight glow flare texture for delicate celestial Easter Egg beacons.
 */
function createStarFlareTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 64;
    const cy = 64;

    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 52);
    halo.addColorStop(0, 'rgba(255,255,255,0.98)');
    halo.addColorStop(0.22, 'rgba(255,244,214,0.72)');
    halo.addColorStop(0.55, 'rgba(255,220,160,0.18)');
    halo.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 128, 128);

    // Delicate 4-point cross star rays
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.moveTo(cx, 6);
    ctx.quadraticCurveTo(cx + 5, cy - 5, 122, cy);
    ctx.quadraticCurveTo(cx + 5, cy + 5, cx, 122);
    ctx.quadraticCurveTo(cx - 5, cy + 5, 6, cy);
    ctx.quadraticCurveTo(cx - 5, cy - 5, cx, 6);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Miniature vintage wax-sealed Love Letter texture for the 3D "Thư Tình" charm.
 */
function createMiniEnvelopeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm cream linen envelope paper
    const grad = ctx.createLinearGradient(0, 0, 256, 176);
    grad.addColorStop(0, '#fffaf0');
    grad.addColorStop(1, '#f5e4d2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 176);

    // Subtle gold border trim
    ctx.strokeStyle = '#d4a373';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 240, 160);

    // Triangular envelope flap fold lines
    ctx.strokeStyle = 'rgba(180, 125, 95, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 12);
    ctx.lineTo(128, 98);
    ctx.lineTo(246, 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(10, 164);
    ctx.lineTo(94, 92);
    ctx.moveTo(246, 164);
    ctx.lineTo(162, 92);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Miniature dreamy Polaroid card texture for the 3D "Phòng Ảnh" charm.
 */
function createMiniPolaroidCharmTexture(variant: 'sunset' | 'starlight'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 232;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Crisp Polaroid paper card
    ctx.fillStyle = '#fffcf8';
    ctx.fillRect(0, 0, 192, 232);
    ctx.strokeStyle = 'rgba(180, 150, 160, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 188, 228);

    // Inner photo window
    const px = 16;
    const py = 16;
    const pw = 160;
    const ph = 152;
    const grad = ctx.createLinearGradient(px, py, px, py + ph);
    if (variant === 'sunset') {
      grad.addColorStop(0, '#3b1d5e');
      grad.addColorStop(0.55, '#e15b84');
      grad.addColorStop(1, '#fbbf77');
    } else {
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.6, '#4c1d95');
      grad.addColorStop(1, '#ec4899');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, pw, ph);

    // Glowing moon/sun + silhouette hill + tiny heart
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(variant === 'sunset' ? 116 : 74, 62, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(20, 12, 32, 0.72)';
    ctx.beginPath();
    ctx.moveTo(px, py + ph);
    ctx.quadraticCurveTo(96, py + ph - 48, px + pw, py + ph - 18);
    ctx.lineTo(px + pw, py + ph);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fda4af';
    ctx.font = 'bold 24px serif';
    ctx.textAlign = 'center';
    ctx.fillText('♥', 96, 122);

    // Tiny handwritten-like signature flourish on Polaroid chin
    ctx.strokeStyle = '#9d6b7c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(54, 200);
    ctx.bezierCurveTo(78, 190, 114, 208, 138, 196);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Manages sculptural miniature 3D portal keepsakes (replacing plain spheres):
 * - "Ký Ức": Golden Celestial Astrolabe cradling a rose-quartz crystal
 * - "Thư Tình": Wax-sealed 3D Love Envelope with raised crimson heart seal
 * - "Phòng Ảnh": Floating Duo of Miniature Polaroid Photo Cards with golden clip
 * Plus delicate 4-point twinkling starlight Easter Egg beacons and distance-normalized
 * Hi-DPI labels that adapt to Light/Dark mode and never blow up near the camera.
 */
export class InteractiveNodes {
  public readonly group = new THREE.Group();
  public readonly portalProxies: THREE.Object3D[] = [];
  public readonly eggProxies: THREE.Object3D[] = [];
  public readonly heartCoreProxy: THREE.Mesh;

  private readonly portals: SatellitePortalNode[] = [];
  private readonly hotspots: HotspotEggNode[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private visibleOnHome = true;
  private colorMode: 'dark' | 'light' = 'dark';
  private visibilityTween: gsap.core.Tween | null = null;
  private readonly tmpWorldPos = new THREE.Vector3();

  constructor(
    easterEggs: EasterEggItem[],
    foundEggIds: ReadonlySet<string>,
    portalLabels: { timeline: string; letters: string; gallery: string } = {
      timeline: 'Memories',
      letters: 'Letters',
      gallery: 'Gallery',
    }
  ) {
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.disposables.push(hitMat);

    // Central Heart Tap Proxy (for 5x tap pulse Easter Egg)
    const heartHitGeo = new THREE.SphereGeometry(1.65, 10, 10);
    this.disposables.push(heartHitGeo);
    this.heartCoreProxy = new THREE.Mesh(heartHitGeo, hitMat);
    this.heartCoreProxy.userData = { hitKind: 'heartCore' };
    this.group.add(this.heartCoreProxy);

    const portalConfigs: Array<{
      page: AppPageId;
      label: string;
      accentDark: string;
      accentLight: string;
      orbitRadius: number;
      orbitSpeed: number;
      orbitPhase: number;
      yOffset: number;
    }> = [
      {
        page: 'timeline',
        label: portalLabels.timeline,
        accentDark: '#f472b6',
        accentLight: '#db2777',
        orbitRadius: 3.75,
        orbitSpeed: 0.11,
        orbitPhase: 0.45,
        yOffset: 0.85,
      },
      {
        page: 'letters',
        label: portalLabels.letters,
        accentDark: '#fbbf24',
        accentLight: '#d97706',
        orbitRadius: 3.9,
        orbitSpeed: 0.1,
        orbitPhase: 2.55,
        yOffset: -0.65,
      },
      {
        page: 'gallery',
        label: portalLabels.gallery,
        accentDark: '#60a5fa',
        accentLight: '#2563eb',
        orbitRadius: 3.8,
        orbitSpeed: 0.105,
        orbitPhase: 4.65,
        yOffset: 0.25,
      },
    ];

    const portalHitGeo = new THREE.SphereGeometry(0.58, 8, 8);
    this.disposables.push(portalHitGeo);

    for (const cfg of portalConfigs) {
      const nodeGroup = new THREE.Group();
      const charmPivot = this.buildPortalCharm(cfg.page);
      nodeGroup.add(charmPivot);

      const labelTex = createRefinedLabelTexture(cfg.label, cfg.accentDark, 'dark');
      const labelMat = new THREE.SpriteMaterial({
        map: labelTex,
        transparent: true,
        depthWrite: false,
      });
      this.disposables.push(labelMat);
      const labelSprite = new THREE.Sprite(labelMat);
      labelSprite.position.set(0, 0.46, 0);
      nodeGroup.add(labelSprite);

      const hitProxy = new THREE.Mesh(portalHitGeo, hitMat);
      hitProxy.userData = { hitKind: 'portal', page: cfg.page };
      nodeGroup.add(hitProxy);

      this.group.add(nodeGroup);
      this.portalProxies.push(hitProxy);
      this.portals.push({
        ...cfg,
        group: nodeGroup,
        charmPivot,
        labelSprite,
        hitProxy,
      });
    }

    // Delicate 4-Point Twinkling Starlight Charms for 3D Easter Egg Hotspots
    const starFlareTex = createStarFlareTexture();
    const crystalGeo = new THREE.OctahedronGeometry(0.085, 0);
    const eggHitGeo = new THREE.SphereGeometry(0.42, 8, 8);
    this.disposables.push(starFlareTex, crystalGeo, eggHitGeo);

    easterEggs
      .filter((egg) => egg.triggerKind === 'hotspot3d' && egg.anchorPosition !== null)
      .forEach((egg, idx) => {
        const [x, y, z] = egg.anchorPosition!;
        const isFound = foundEggIds.has(egg.id);
        const eggGroup = new THREE.Group();
        eggGroup.position.set(x, y, z);

        const starPivot = new THREE.Group();
        const coreColor = isFound ? 0x10b981 : 0xf59e0b;
        const coreMat = new THREE.MeshBasicMaterial({ color: coreColor });
        const flareMat = new THREE.SpriteMaterial({
          map: starFlareTex,
          color: isFound ? 0x6ee7b7 : 0xfde68a,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        this.disposables.push(coreMat, flareMat);

        const crystal = new THREE.Mesh(crystalGeo, coreMat);
        crystal.scale.set(0.85, 1.35, 0.85);
        starPivot.add(crystal);

        const flare = new THREE.Sprite(flareMat);
        flare.scale.set(0.48, 0.48, 1);
        eggGroup.add(starPivot, flare);

        const hitProxy = new THREE.Mesh(eggHitGeo, hitMat);
        hitProxy.userData = { hitKind: 'easterEgg', eggId: egg.id };
        eggGroup.add(hitProxy);

        this.group.add(eggGroup);
        this.eggProxies.push(hitProxy);
        this.hotspots.push({
          egg,
          group: eggGroup,
          starPivot,
          flareMat,
          coreMat,
          hitProxy,
          baseY: y,
          phase: idx * 1.7,
          found: isFound,
        });
      });
  }

  /**
   * Sculpted bespoke miniature 3D keepsakes for each of the 3 portal worlds.
   */
  private buildPortalCharm(page: AppPageId): THREE.Group {
    const pivot = new THREE.Group();

    if (page === 'gallery') {
      // Miniature Floating Duo of Polaroid Photo Cards fanned gently with a golden heart pin
      const cardGeo = new THREE.BoxGeometry(0.32, 0.39, 0.016);
      const sideMat = new THREE.MeshBasicMaterial({ color: 0xf4ece4 });
      const texA = createMiniPolaroidCharmTexture('sunset');
      const texB = createMiniPolaroidCharmTexture('starlight');
      const matA = new THREE.MeshBasicMaterial({ map: texA });
      const matB = new THREE.MeshBasicMaterial({ map: texB });
      const pinGeo = new THREE.TorusGeometry(0.045, 0.011, 8, 20);
      const goldMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      this.disposables.push(cardGeo, sideMat, texA, texB, matA, matB, pinGeo, goldMat);

      const backCard = new THREE.Mesh(cardGeo, [sideMat, sideMat, sideMat, sideMat, matB, matB]);
      backCard.position.set(0.08, 0.02, -0.025);
      backCard.rotation.z = -0.22;
      backCard.rotation.y = 0.14;

      const frontCard = new THREE.Mesh(cardGeo, [sideMat, sideMat, sideMat, sideMat, matA, matA]);
      frontCard.position.set(-0.05, -0.01, 0.02);
      frontCard.rotation.z = 0.14;

      const goldClip = new THREE.Mesh(pinGeo, goldMat);
      goldClip.position.set(-0.02, 0.21, 0.03);

      pivot.add(backCard, frontCard, goldClip);
      return pivot;
    }

    if (page === 'letters') {
      // Sculpted Miniature Wax-Sealed Cream Love Envelope
      const envGeo = new THREE.BoxGeometry(0.42, 0.28, 0.022);
      const edgeMat = new THREE.MeshBasicMaterial({ color: 0xe6d2be });
      const envTex = createMiniEnvelopeTexture();
      const faceMat = new THREE.MeshBasicMaterial({ map: envTex });
      const sealGeo = new THREE.CylinderGeometry(0.058, 0.062, 0.018, 20);
      const sealMat = new THREE.MeshBasicMaterial({ color: 0xe11d48 });
      const innerSealGeo = new THREE.TorusGeometry(0.036, 0.007, 8, 20);
      const goldMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      this.disposables.push(envGeo, edgeMat, envTex, faceMat, sealGeo, sealMat, innerSealGeo, goldMat);

      const body = new THREE.Mesh(envGeo, [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, faceMat]);
      const waxFront = new THREE.Mesh(sealGeo, sealMat);
      waxFront.rotation.x = Math.PI / 2;
      waxFront.position.set(0, -0.01, 0.014);

      const waxRing = new THREE.Mesh(innerSealGeo, goldMat);
      waxRing.position.set(0, -0.01, 0.025);

      pivot.rotation.z = 0.1;
      pivot.add(body, waxFront, waxRing);
      return pivot;
    }

    // 'timeline' ("Ký Ức"): Miniature Golden Celestial Astrolabe cradling a Rose-Quartz Crystal
    const outerRingGeo = new THREE.TorusGeometry(0.24, 0.013, 10, 36);
    const innerRingGeo = new THREE.TorusGeometry(0.175, 0.011, 10, 32);
    const crystalGeo = new THREE.OctahedronGeometry(0.105, 0);
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const roseGoldMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
    const crystalMat = new THREE.MeshBasicMaterial({
      color: 0xfda4af,
      transparent: true,
      opacity: 0.9,
    });
    this.disposables.push(outerRingGeo, innerRingGeo, crystalGeo, goldMat, roseGoldMat, crystalMat);

    const outerRing = new THREE.Mesh(outerRingGeo, goldMat);
    outerRing.rotation.x = Math.PI * 0.32;
    const innerRing = new THREE.Mesh(innerRingGeo, roseGoldMat);
    innerRing.rotation.y = Math.PI * 0.35;
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.scale.set(0.85, 1.3, 0.85);

    pivot.add(outerRing, innerRing, crystal);
    return pivot;
  }

  public setColorMode(mode: 'dark' | 'light'): void {
    if (mode === this.colorMode) return;
    this.colorMode = mode;

    // Refresh crisp pill labels for optimal contrast on pastel Light sky vs midnight Dark sky
    for (const portal of this.portals) {
      const mat = portal.labelSprite.material;
      const oldMap = mat.map;
      const accent = mode === 'light' ? portal.accentLight : portal.accentDark;
      const nextTex = createRefinedLabelTexture(portal.label, accent, mode);
      mat.map = nextTex;
      mat.needsUpdate = true;
      oldMap?.dispose();
    }

    // Keep starlight Easter Egg beacons vividly visible in Light mode too
    for (const h of this.hotspots) {
      h.flareMat.blending = mode === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending;
      h.flareMat.color.setHex(
        h.found
          ? mode === 'light'
            ? 0x059669
            : 0x6ee7b7
          : mode === 'light'
            ? 0xd97706
            : 0xfde68a
      );
      h.flareMat.needsUpdate = true;
    }
  }

  public setPortalLabels(labels: { timeline: string; letters: string; gallery: string }): void {
    for (const portal of this.portals) {
      const nextLabel =
        portal.page === 'timeline'
          ? labels.timeline
          : portal.page === 'letters'
            ? labels.letters
            : labels.gallery;
      if (nextLabel === portal.label) continue;
      portal.label = nextLabel;
      const mat = portal.labelSprite.material;
      const oldMap = mat.map;
      const accent = this.colorMode === 'light' ? portal.accentLight : portal.accentDark;
      mat.map = createRefinedLabelTexture(nextLabel, accent, this.colorMode);
      mat.needsUpdate = true;
      oldMap?.dispose();
    }
  }

  public markEasterEggFound(eggId: string): void {
    const node = this.hotspots.find((h) => h.egg.id === eggId);
    if (!node) return;
    node.found = true;
    node.coreMat.color.setHex(this.colorMode === 'light' ? 0x059669 : 0x34d399);
    node.flareMat.color.setHex(this.colorMode === 'light' ? 0x059669 : 0x6ee7b7);
  }

  public setHomeActive(isHome: boolean): void {
    if (isHome === this.visibleOnHome) return;
    this.visibleOnHome = isHome;

    this.visibilityTween?.kill();
    if (isHome) {
      this.group.visible = true;
      this.visibilityTween = gsap.to(this.group.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.8,
        ease: 'power2.out',
      });
    } else {
      this.visibilityTween = gsap.to(this.group.scale, {
        x: 0.001,
        y: 0.001,
        z: 0.001,
        duration: 0.55,
        ease: 'power2.in',
        onComplete: () => {
          if (!this.visibleOnHome) {
            this.group.visible = false;
          }
        },
      });
    }
  }

  public update(elapsed: number, camera: THREE.Camera): void {
    if (!this.group.visible) return;

    for (const portal of this.portals) {
      const angle = elapsed * portal.orbitSpeed + portal.orbitPhase;
      // Gentle elliptical orbit (z compressed 0.62x) so charms frame the hero without flying into the lens
      portal.group.position.set(
        Math.cos(angle) * portal.orbitRadius,
        portal.yOffset + Math.sin(elapsed * 0.95 + portal.orbitPhase) * 0.14,
        Math.sin(angle) * portal.orbitRadius * 0.62
      );

      // Smooth graceful charm idle motion
      portal.charmPivot.rotation.y = Math.sin(elapsed * 0.85 + portal.orbitPhase) * 0.55;
      portal.charmPivot.rotation.x = Math.sin(elapsed * 0.65 + portal.orbitPhase) * 0.14;

      // Distance-normalized label sizing so labels stay petite & uniform at front and back of orbit
      portal.group.getWorldPosition(this.tmpWorldPos);
      const dist = Math.max(3.5, camera.position.distanceTo(this.tmpWorldPos));
      const labelW = THREE.MathUtils.clamp(dist * 0.125, 0.72, 1.15);
      const labelH = labelW * 0.25;
      portal.labelSprite.scale.set(labelW, labelH, 1);
    }

    for (const h of this.hotspots) {
      h.group.position.y = h.baseY + Math.sin(elapsed * 2.0 + h.phase) * 0.09;
      h.starPivot.rotation.y = elapsed * 1.4 + h.phase;
      h.starPivot.rotation.z = Math.sin(elapsed * 1.2 + h.phase) * 0.25;
      const shimmer = 0.72 + 0.28 * Math.sin(elapsed * 3.6 + h.phase);
      h.flareMat.opacity = shimmer;
    }
  }

  public dispose(): void {
    this.visibilityTween?.kill();
    for (const portal of this.portals) {
      portal.labelSprite.material.map?.dispose();
    }
    this.disposables.forEach((d) => d.dispose());
  }
}
