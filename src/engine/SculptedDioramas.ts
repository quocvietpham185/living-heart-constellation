import * as THREE from 'three';
import gsap from 'gsap';
import {
  createCurvedRosePetalGeometry,
  createPrecisionGearGeometry,
  createTrue3DHeartGeometry,
  createTwistedRibbonGeometry,
} from '../shared/geometry/proceduralShapes';
import { createSeededRandom, evaluateHeartbeatPulse } from '../shared/geometry/mathUtils';
import type { SeasonalThemeId, VisualStyleId } from '../shared/theme/themeResolver';
import type { ThemeVisualConfig } from '../content/types';

export type SculptedStyleId = Exclude<VisualStyleId, 'particles'>;

interface OrbitingRef {
  object: THREE.Object3D;
  radius: number;
  speed: number;
  phase: number;
  baseY: number;
  bobAmp: number;
  spinSelf?: boolean;
}

interface FlappingWingPair {
  leftWing: THREE.Object3D;
  rightWing: THREE.Object3D;
  craneGroup: THREE.Object3D;
  basePos: THREE.Vector3;
  phase: number;
  speed: number;
}

interface CandleFlameRef {
  mesh: THREE.Mesh;
  baseScaleY: number;
  phase: number;
}

interface GearedPartRef {
  mesh: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
}

interface RippleWaveRef {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phase: number;
}

/**
 * Generates a subtle radial ambient-occlusion contact shadow texture for plinth grounding.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
    grad.addColorStop(0, 'rgba(18, 8, 22, 0.34)');
    grad.addColorStop(0.55, 'rgba(18, 8, 22, 0.14)');
    grad.addColorStop(1, 'rgba(18, 8, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an articulated architectural Origami Silk Crane with smooth tapered beak & angular wings.
 */
function createRefinedOrigamiCrane(
  wingMat: THREE.Material,
  bodyMat: THREE.Material,
  goldMat: THREE.Material,
  trackGeo: (g: THREE.BufferGeometry) => THREE.BufferGeometry,
  scale = 1
): {
  root: THREE.Group;
  leftWing: THREE.Object3D;
  rightWing: THREE.Object3D;
} {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const torsoGeo = trackGeo(new THREE.OctahedronGeometry(0.16, 0));
  torsoGeo.scale(0.68, 0.44, 1.55);
  root.add(new THREE.Mesh(torsoGeo, bodyMat));

  const neckGeo = trackGeo(new THREE.ConeGeometry(0.042, 0.32, 4));
  const neck = new THREE.Mesh(neckGeo, bodyMat);
  neck.position.set(0, 0.13, 0.22);
  neck.rotation.x = Math.PI * 0.26;
  root.add(neck);

  const headGeo = trackGeo(new THREE.ConeGeometry(0.03, 0.15, 4));
  const head = new THREE.Mesh(headGeo, goldMat);
  head.position.set(0, 0.24, 0.36);
  head.rotation.x = Math.PI * 0.64;
  root.add(head);

  const tailGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.34, 4));
  const tail = new THREE.Mesh(tailGeo, bodyMat);
  tail.position.set(0, 0.14, -0.24);
  tail.rotation.x = -Math.PI * 0.29;
  root.add(tail);

  const makeWing = (sign: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.03, 0.03, 0.01);
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.14);
    shape.lineTo(sign * 0.48, -0.02);
    shape.lineTo(sign * 0.32, 0.12);
    shape.lineTo(0, 0.15);
    shape.closePath();

    const wingGeo = trackGeo(
      new THREE.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: false })
    );
    wingGeo.rotateX(-Math.PI / 2);
    pivot.add(new THREE.Mesh(wingGeo, wingMat));
    return pivot;
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  root.add(leftWing, rightWing);
  return { root, leftWing, rightWing };
}

/**
 * Museum-grade Kinetic Sculptures & Dioramas Engine.
 * Supports three distinct non-neon material universes (Gallery Porcelain/Gold Sculpture,
 * Architectural Kirigami Paper & Brass Wire, Dichroic Liquid Crystal) with RoomEnvironment IBL.
 */
export class SculptedDioramas {
  public readonly group = new THREE.Group();

  private readonly modelRoot = new THREE.Group();
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;

  private envTarget: THREE.WebGLRenderTarget | null = null;
  private envSceneRef: THREE.Scene | null = null;
  private envBuilding: Promise<void> | null = null;

  private shadowTexture: THREE.CanvasTexture | null = null;
  private activeTheme: SeasonalThemeId = 'default';
  private activeStyle: SculptedStyleId = 'sculpture';
  private activeVisual: ThemeVisualConfig | null = null;
  private colorMode: 'dark' | 'light' = 'dark';
  private visibleState = false;
  private disperseValue = 0;

  private modelGeometries: THREE.BufferGeometry[] = [];
  private modelMaterials: THREE.Material[] = [];

  private heroPulseNode: THREE.Object3D | null = null;
  private gearedParts: GearedPartRef[] = [];
  private orbiters: OrbitingRef[] = [];
  private flappingCranes: FlappingWingPair[] = [];
  private candleFlames: CandleFlameRef[] = [];
  private rippleWaves: RippleWaveRef[] = [];

  private disperseTween: gsap.core.Tween | null = null;
  private celebrateBurst = 0;

  constructor() {
    this.group.visible = false;

    this.hemiLight = new THREE.HemisphereLight(0xfff5f0, 0x302032, 0.85);
    this.keyLight = new THREE.DirectionalLight(0xfffaf0, 1.55);
    this.keyLight.position.set(5.2, 7.4, 5.8);
    this.rimLight = new THREE.DirectionalLight(0xfde68a, 1.05);
    this.rimLight.position.set(-5.5, 4.2, -5.0);
    this.fillLight = new THREE.DirectionalLight(0xe0e7ff, 0.55);
    this.fillLight.position.set(-4.0, -2.5, 4.0);

    this.modelRoot.position.y = 0.32;
    this.modelRoot.scale.setScalar(0.84);
    this.group.add(
      this.hemiLight,
      this.keyLight,
      this.rimLight,
      this.fillLight,
      this.modelRoot
    );
  }

  /**
   * Lazily generates a crisp procedural RoomEnvironment PMREM cubemap for realistic metallic & glass IBL.
   */
  public attachEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    this.envSceneRef = scene;
    if (this.envTarget) {
      scene.environment = this.envTarget.texture;
      this.syncEnvironmentIntensity();
      return;
    }
    if (this.envBuilding) return;

    this.envBuilding = (async () => {
      try {
        const { RoomEnvironment } = await import(
          'three/examples/jsm/environments/RoomEnvironment.js'
        );
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const room = new RoomEnvironment();
        const rt = pmrem.fromScene(room, 0.04);
        room.dispose();
        pmrem.dispose();
        this.envTarget = rt;
        if (this.visibleState && this.envSceneRef) {
          this.envSceneRef.environment = rt.texture;
          this.syncEnvironmentIntensity();
        }
      } catch {
        // Fallback smoothly to hemisphere + directional rig
      }
    })();
  }

  private syncEnvironmentIntensity(): void {
    if (!this.envSceneRef) return;
    if (!this.visibleState) {
      this.envSceneRef.environmentIntensity = 0.4;
      return;
    }
    if (this.envTarget) {
      this.envSceneRef.environment = this.envTarget.texture;
    }
    if (this.activeStyle === 'crystal') {
      this.envSceneRef.environmentIntensity = this.colorMode === 'light' ? 1.1 : 1.28;
    } else if (this.activeStyle === 'hologram') {
      this.envSceneRef.environmentIntensity = 0.72;
    } else if (this.activeStyle === 'origami') {
      this.envSceneRef.environmentIntensity = 0.35;
    } else {
      this.envSceneRef.environmentIntensity = this.colorMode === 'light' ? 0.92 : 1.05;
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.modelGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.modelMaterials.push(mat);
    return mat;
  }

  private makeMaterial(
    hex: string | number,
    role: 'hero' | 'porcelain' | 'walnut' | 'gold' | 'platinum' | 'glass' | 'flame' | 'water' | 'moss'
  ): THREE.Material {
    const color = new THREE.Color(hex);

    if (this.activeStyle === 'hologram') {
      const neonTint = color.clone().lerp(new THREE.Color('#38bdf8'), 0.25);
      if (role === 'glass' || role === 'water') {
        return this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: '#67e8f9',
            emissive: '#06b6d4',
            emissiveIntensity: this.colorMode === 'light' ? 0.16 : 0.38,
            roughness: 0.08,
            clearcoat: 1.0,
            transparent: true,
            opacity: 0.26,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
      }
      if (role === 'gold' || role === 'platinum') {
        return this.trackMat(
          new THREE.MeshStandardMaterial({
            color: role === 'gold' ? '#fde047' : '#a5f3fc',
            emissive: role === 'gold' ? '#f59e0b' : '#22d3ee',
            emissiveIntensity: this.colorMode === 'light' ? 0.22 : 0.55,
            roughness: 0.22,
            metalness: 0.85,
          })
        );
      }
      if (role === 'flame') {
        return this.trackMat(
          new THREE.MeshBasicMaterial({
            color: '#fef08a',
          })
        );
      }
      if (role === 'walnut' || role === 'porcelain') {
        return this.trackMat(
          new THREE.MeshStandardMaterial({
            color: role === 'walnut' ? '#1e1b4b' : '#cbd5e1',
            emissive: role === 'walnut' ? '#312e81' : '#38bdf8',
            emissiveIntensity: 0.22,
            roughness: 0.28,
            metalness: 0.65,
            transparent: true,
            opacity: 0.72,
          })
        );
      }
      return this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: neonTint,
          emissive: color,
          emissiveIntensity: this.colorMode === 'light' ? 0.28 : 0.68,
          roughness: 0.15,
          metalness: 0.15,
          clearcoat: 1.0,
          transparent: true,
          opacity: this.colorMode === 'light' ? 0.84 : 0.62,
          side: THREE.DoubleSide,
        })
      );
    }

    if (this.activeStyle === 'origami') {
      if (role === 'glass') {
        return this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: '#fffcf5',
            roughness: 0.55,
            metalness: 0.0,
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
      }
      if (role === 'gold' || role === 'platinum') {
        // Fine architectural brass wireframe & champagne foil card
        return this.trackMat(
          new THREE.MeshStandardMaterial({
            color: role === 'platinum' ? '#cbd5e1' : '#d6b472',
            roughness: 0.42,
            metalness: 0.72,
          })
        );
      }
      if (role === 'flame') {
        return this.trackMat(
          new THREE.MeshStandardMaterial({
            color: '#fde68a',
            emissive: '#f59e0b',
            emissiveIntensity: 0.55,
            roughness: 0.85,
            flatShading: true,
          })
        );
      }
      if (role === 'water') {
        return this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: '#e0f2fe',
            roughness: 0.25,
            metalness: 0.05,
            clearcoat: 0.6,
            transparent: true,
            opacity: 0.88,
          })
        );
      }

      // Soft warm muted cotton cardstock palette (editorial museum papercraft)
      const warmStone = new THREE.Color('#f7efe4');
      if (role === 'porcelain') color.set('#faf3e8');
      else if (role === 'walnut') color.set('#c4a993');
      else color.lerp(warmStone, 0.3);

      return this.trackMat(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.94,
          metalness: 0.0,
          flatShading: true,
          side: THREE.DoubleSide,
        })
      );
    }

    if (this.activeStyle === 'crystal') {
      if (role === 'glass') {
        return this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: '#eff6ff',
            roughness: 0.03,
            metalness: 0.0,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
            iridescence: 0.9,
            iridescenceIOR: 1.4,
            transparent: true,
            opacity: 0.18,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
      }
      if (role === 'gold' || role === 'platinum') {
        // Smoked obsidian titanium vs mirror platinum
        return this.trackMat(
          new THREE.MeshStandardMaterial({
            color: role === 'gold' ? '#d8dee9' : '#334155',
            roughness: 0.14,
            metalness: 0.95,
          })
        );
      }
      if (role === 'porcelain' || role === 'walnut') {
        return this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: role === 'walnut' ? '#1e293b' : '#f1f5f9',
            roughness: 0.18,
            metalness: 0.15,
            clearcoat: 0.85,
          })
        );
      }
      if (role === 'flame') {
        return this.trackMat(
          new THREE.MeshStandardMaterial({
            color: '#e0f2fe',
            emissive: '#93c5fd',
            emissiveIntensity: 0.85,
            roughness: 0.12,
          })
        );
      }
      if (role === 'water') {
        return this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: '#bae6fd',
            roughness: 0.04,
            metalness: 0.12,
            clearcoat: 1.0,
            iridescence: 1.0,
            transparent: true,
            opacity: 0.86,
          })
        );
      }

      // Dichroic optical prism gemstone
      color.lerp(new THREE.Color('#f8fafc'), 0.18);
      return this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.05,
          metalness: 0.04,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          iridescence: 1.0,
          iridescenceIOR: 1.55,
          transparent: true,
          opacity: 0.88,
          flatShading: true,
          side: THREE.DoubleSide,
        })
      );
    }

    // Default: 'sculpture' — Gallery Bisque Porcelain, Champagne Gold & Dichroic Pearls
    if (role === 'glass') {
      return this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#ffffff',
          roughness: 0.03,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.03,
          transparent: true,
          opacity: 0.15,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
    }
    if (role === 'gold') {
      // Refined pale brushed champagne gold (not garish yellow brass)
      return this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#e3c588',
          roughness: 0.19,
          metalness: 0.94,
        })
      );
    }
    if (role === 'platinum') {
      return this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#e5e7eb',
          roughness: 0.16,
          metalness: 0.94,
        })
      );
    }
    if (role === 'porcelain') {
      return this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#faf6f0',
          roughness: 0.34,
          metalness: 0.02,
          clearcoat: 0.42,
          clearcoatRoughness: 0.18,
          sheen: 0.45,
          sheenColor: new THREE.Color('#fde8e8'),
        })
      );
    }
    if (role === 'walnut') {
      return this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: this.colorMode === 'light' ? '#5e453b' : '#2c2024',
          roughness: 0.44,
          metalness: 0.05,
          clearcoat: 0.3,
        })
      );
    }
    if (role === 'flame') {
      return this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#fef08a',
          emissive: '#fbbf24',
          emissiveIntensity: 0.95,
          roughness: 0.25,
        })
      );
    }
    if (role === 'water') {
      return this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#bae6fd',
          roughness: 0.05,
          metalness: 0.08,
          clearcoat: 1.0,
          iridescence: 0.55,
          transparent: true,
          opacity: 0.88,
        })
      );
    }
    if (role === 'moss') {
      return this.trackMat(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.78,
          metalness: 0.02,
          side: THREE.DoubleSide,
        })
      );
    }

    // Hero lacquer / pearl ceramic with subtle iridescent glaze
    color.lerp(new THREE.Color('#fff5f7'), this.colorMode === 'light' ? 0.1 : 0.04);
    return this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.18,
        metalness: 0.05,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        iridescence: 0.38,
        iridescenceIOR: 1.38,
        side: THREE.DoubleSide,
      })
    );
  }

  /**
   * Builds a sculpted Lathe pedestal + radial contact shadow disc to anchor any 3D centerpiece.
   */
  private addGalleryPlinth(
    yTop: number,
    radius = 1.55,
    matBody: THREE.Material,
    matTrim: THREE.Material
  ): void {
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0, -0.34),
      new THREE.Vector2(radius * 1.08, -0.34),
      new THREE.Vector2(radius * 1.06, -0.22),
      new THREE.Vector2(radius * 0.95, -0.14),
      new THREE.Vector2(radius * 0.96, -0.05),
      new THREE.Vector2(radius * 0.88, 0),
      new THREE.Vector2(0, 0),
    ];
    const segs = this.activeStyle === 'origami' ? 12 : 48;
    const lathe = this.trackGeo(new THREE.LatheGeometry(profile, segs));
    const plinth = new THREE.Mesh(lathe, matBody);
    plinth.position.y = yTop;
    this.modelRoot.add(plinth);

    const trimRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(radius * 0.91, 0.02, 10, segs)),
      matTrim
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = yTop + 0.005;
    this.modelRoot.add(trimRing);

    if (!this.shadowTexture) {
      this.shadowTexture = createContactShadowTexture();
    }
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.shadowTexture,
        transparent: true,
        opacity: this.colorMode === 'light' ? 0.72 : 0.45,
        depthWrite: false,
      })
    );
    const shadowPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(radius * 3.1, radius * 3.1)),
      shadowMat
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = yTop - 0.345;
    this.modelRoot.add(shadowPlane);
  }

  public setThemeAndStyle(
    theme: SeasonalThemeId,
    style: SculptedStyleId,
    visual: ThemeVisualConfig
  ): void {
    const unchanged =
      this.activeTheme === theme &&
      this.activeStyle === style &&
      this.activeVisual?.colors.core === visual.colors.core &&
      this.activeVisual?.colors.shell === visual.colors.shell &&
      this.activeVisual?.colors.accent === visual.colors.accent &&
      this.modelRoot.children.length > 0;

    this.activeTheme = theme;
    this.activeStyle = style;
    this.activeVisual = visual;

    if (!unchanged) {
      this.rebuildActiveModel();
    }
    this.syncLightingMood();
    this.syncEnvironmentIntensity();
  }

  public setColorMode(mode: 'dark' | 'light'): void {
    this.colorMode = mode;
    if (this.activeVisual && this.activeTheme !== 'tet') {
      this.rebuildActiveModel();
    }
    this.syncLightingMood();
    this.syncEnvironmentIntensity();
  }

  private syncLightingMood(): void {
    const isLight = this.colorMode === 'light';
    if (this.activeStyle === 'origami') {
      this.hemiLight.color.setHex(isLight ? 0xfffcf5 : 0xfce7f3);
      this.hemiLight.groundColor.setHex(isLight ? 0xdfd0bf : 0x2e1f27);
      this.hemiLight.intensity = isLight ? 1.15 : 0.92;
      this.keyLight.intensity = isLight ? 1.55 : 1.35;
      this.rimLight.intensity = 0.75;
      this.fillLight.intensity = 0.55;
      return;
    }

    if (this.activeStyle === 'crystal') {
      this.hemiLight.color.setHex(0xf0f9ff);
      this.hemiLight.groundColor.setHex(isLight ? 0xcbd5e1 : 0x16142e);
      this.hemiLight.intensity = isLight ? 0.95 : 0.78;
      this.keyLight.intensity = 1.7;
      this.rimLight.color.setHex(0xc4b5fd);
      this.rimLight.intensity = 1.35;
      this.fillLight.intensity = 0.7;
      return;
    }

    // Sculpture gallery studio mood
    this.hemiLight.color.setHex(0xfff7f2);
    this.hemiLight.groundColor.setHex(isLight ? 0xdec8bc : 0x291523);
    this.hemiLight.intensity = isLight ? 1.02 : 0.8;
    this.keyLight.intensity = 1.58;
    this.rimLight.color.setHex(isLight ? 0xfef3c7 : 0xfda4af);
    this.rimLight.intensity = isLight ? 0.85 : 1.25;
    this.fillLight.intensity = 0.55;
  }

  private clearCurrentModel(): void {
    this.heroPulseNode = null;
    this.gearedParts = [];
    this.orbiters = [];
    this.flappingCranes = [];
    this.candleFlames = [];
    this.rippleWaves = [];

    while (this.modelRoot.children.length > 0) {
      this.modelRoot.remove(this.modelRoot.children[0]);
    }
    for (const geo of this.modelGeometries) {
      geo.dispose();
    }
    for (const mat of this.modelMaterials) {
      mat.dispose();
    }
    this.modelGeometries = [];
    this.modelMaterials = [];
  }

  private rebuildActiveModel(): void {
    this.clearCurrentModel();
    if (!this.activeVisual || this.activeTheme === 'tet') {
      return;
    }

    switch (this.activeTheme) {
      case 'default':
        this.buildHeartOrrery(this.activeVisual);
        break;
      case 'christmas':
        this.buildChristmasSpruceTree(this.activeVisual);
        break;
      case 'birthday':
        this.buildBirthdayWaveChandelier(this.activeVisual);
        break;
      case 'anniversary':
        this.buildAnniversaryMobiusSculpture(this.activeVisual);
        break;
      case 'rose':
        this.buildBotanicalRoseCage(this.activeVisual);
        break;
      case 'sakura':
        this.buildZenSakuraMoonGate();
        break;
      case 'musicbox':
        this.buildHorologyMusicBoxOrrery(this.activeVisual);
        break;
    }

    if (this.activeStyle === 'hologram' && this.activeVisual) {
      this.applyHologramWireOverlay(this.activeVisual);
    }
  }

  private applyHologramWireOverlay(visual: ThemeVisualConfig): void {
    const wireMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: this.colorMode === 'light' ? visual.colors.core : visual.colors.shell,
        wireframe: true,
        transparent: true,
        opacity: this.colorMode === 'light' ? 0.28 : 0.36,
        blending: this.colorMode === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const targets: THREE.Mesh[] = [];
    this.modelRoot.traverse((child) => {
      if (child instanceof THREE.Mesh && child.geometry) {
        const pos = child.geometry.getAttribute('position');
        if (pos && pos.count > 24 && pos.count < 2600 && !(child.material instanceof THREE.MeshBasicMaterial)) {
          targets.push(child);
        }
      }
    });
    for (const mesh of targets.slice(0, 28)) {
      const overlay = new THREE.Mesh(mesh.geometry, wireMat);
      overlay.scale.setScalar(1.006);
      mesh.add(overlay);
    }
  }

  /**
   * 1. Heart Mode: Doubly-curved plump 3D Heart + graduated Armillary Astrolabe + fluid gold ribbon.
   */
  private buildHeartOrrery(visual: ThemeVisualConfig): void {
    const segU = this.activeStyle === 'origami' ? 16 : this.activeStyle === 'crystal' ? 22 : 64;
    const segV = this.activeStyle === 'origami' ? 8 : this.activeStyle === 'crystal' ? 12 : 28;
    const heartGeo = this.trackGeo(createTrue3DHeartGeometry(1.18, segU, segV, 0.58));

    const heartMat = this.makeMaterial(
      this.activeStyle === 'origami' ? '#e5989b' : visual.colors.core,
      'hero'
    );
    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.position.y = 0.08;
    this.heroPulseNode = heartMesh;
    this.modelRoot.add(heartMesh);

    const goldMat = this.makeMaterial('#e3c588', 'gold');
    const pearlMat = this.makeMaterial('#fff8f0', 'porcelain');

    // Fine armillary brass / platinum gimbal rings with cardinal degree markers
    const ringSpecs = [
      { r: 1.78, tube: 0.022, rx: 0.34, rz: 0.22, speed: 0.18 },
      { r: 2.08, tube: 0.018, rx: -0.46, rz: 0.55, speed: -0.14 },
      { r: 2.38, tube: 0.015, rx: 0.88, rz: -0.25, speed: 0.11 },
    ];
    for (const cfg of ringSpecs) {
      const ringPivot = new THREE.Group();
      ringPivot.position.y = 0.08;
      ringPivot.rotation.set(cfg.rx, 0, cfg.rz);
      const torus = new THREE.Mesh(
        this.trackGeo(
          new THREE.TorusGeometry(cfg.r, cfg.tube, 10, this.activeStyle === 'origami' ? 24 : 72)
        ),
        goldMat
      );
      ringPivot.add(torus);

      // Four degree jewel studs along cardinal compass points
      const studGeo = this.trackGeo(new THREE.OctahedronGeometry(0.052, 0));
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        const stud = new THREE.Mesh(studGeo, pearlMat);
        stud.position.set(Math.cos(a) * cfg.r, Math.sin(a) * cfg.r, 0);
        ringPivot.add(stud);
      }

      this.gearedParts.push({ mesh: ringPivot, axis: 'y', speed: cfg.speed });
      this.modelRoot.add(ringPivot);
    }

    // Sweeping calligraphic golden ribbon loop embracing the heart
    const ribbonPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * Math.PI * 2;
      ribbonPts.push(
        new THREE.Vector3(
          Math.cos(t) * 1.92,
          0.08 + Math.sin(t * 2) * 0.52,
          Math.sin(t) * 1.92
        )
      );
    }
    const ribbonGeo = this.trackGeo(
      createTwistedRibbonGeometry(new THREE.CatmullRomCurve3(ribbonPts, true), {
        tubularSegments: 108,
        crossSegments: 8,
        width: 0.085,
        thickness: 0.016,
        twistTurns: 1.5,
      })
    );
    const ribbonMesh = new THREE.Mesh(ribbonGeo, goldMat);
    this.gearedParts.push({ mesh: ribbonMesh, axis: 'y', speed: -0.09 });
    this.modelRoot.add(ribbonMesh);

    if (this.activeStyle === 'origami') {
      const wire = new THREE.Mesh(
        this.trackGeo(new THREE.IcosahedronGeometry(2.2, 1)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            color: '#c9a66b',
            wireframe: true,
            transparent: true,
            opacity: 0.28,
          })
        )
      );
      wire.position.y = 0.08;
      this.gearedParts.push({ mesh: wire, axis: 'y', speed: 0.08 });
      this.modelRoot.add(wire);
    }

    // Subtle floating freshwater pearls
    const orbGeo = this.trackGeo(
      this.activeStyle === 'sculpture'
        ? new THREE.SphereGeometry(0.068, 16, 16)
        : new THREE.OctahedronGeometry(0.078, 0)
    );
    for (let i = 0; i < 6; i++) {
      const pearl = new THREE.Mesh(orbGeo, pearlMat);
      this.orbiters.push({
        object: pearl,
        radius: 1.65 + (i % 2) * 0.45,
        speed: 0.25 + (i % 3) * 0.06,
        phase: (i / 6) * Math.PI * 2,
        baseY: -0.3 + (i % 3) * 0.35,
        bobAmp: 0.14,
      });
      this.modelRoot.add(pearl);
    }
  }

  /**
   * 2. Christmas Mode: Lush 7-Tiered Botanical Evergreen Spruce with Glass Baubles, Gift Boxes & Star Topper.
   * Sized cleanly so all 10 Polaroid memory ornaments hang naturally right around outer bough tips.
   */
  private buildChristmasSpruceTree(visual: ThemeVisualConfig): void {
    const goldMat = this.makeMaterial('#e3c588', 'gold');
    const walnutMat = this.makeMaterial('#4b352e', 'walnut');
    const snowMat = this.makeMaterial('#f8fafc', 'porcelain');
    const spruceDeepMat = this.makeMaterial(
      this.activeStyle === 'origami' ? '#2d6a4f' : '#0b4630',
      'moss'
    );
    const spruceTipMat = this.makeMaterial(
      this.activeStyle === 'origami' ? '#52b788' : '#146b45',
      'moss'
    );
    const rubyBaubleMat = this.makeMaterial('#dc2626', 'hero');
    const warmLightMat = this.makeMaterial('#fde047', 'flame');
    const giftMats = [
      this.makeMaterial('#b91c1c', 'hero'),
      this.makeMaterial(visual.colors.core, 'hero'),
      this.makeMaterial('#1d4ed8', 'hero'),
    ];

    this.addGalleryPlinth(-1.72, 1.56, walnutMat, goldMat);

    // Textured dark wood trunk running cleanly up the spine
    const trunk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.085, 0.22, 2.75, 14)),
      walnutMat
    );
    trunk.position.y = -0.32;
    this.modelRoot.add(trunk);

    // Sculpted arched evergreen pine frond mesh drooping gracefully outward & downward
    const frondGeo = this.trackGeo(
      createCurvedRosePetalGeometry(
        0.52,
        1.14,
        -0.08,
        -0.24,
        this.activeStyle === 'origami' ? 4 : 7,
        this.activeStyle === 'origami' ? 5 : 8
      )
    );
    const baubleGeo = this.trackGeo(
      this.activeStyle === 'origami'
        ? new THREE.OctahedronGeometry(0.085, 0)
        : new THREE.SphereGeometry(0.082, 14, 14)
    );
    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.042, 8, 8));
    const snowCapGeo = this.trackGeo(new THREE.SphereGeometry(0.085, 8, 6));
    snowCapGeo.scale(1.35, 0.32, 0.85);

    const tierCount = 7;
    const rand = createSeededRandom(20251225);

    for (let t = 0; t < tierCount; t++) {
      const hFrac = t / (tierCount - 1); // 0 = bottom wide whorl -> 1 = top spire whorl
      const tierY = THREE.MathUtils.lerp(-1.14, 1.18, Math.pow(hFrac, 0.96));
      const branchLen = THREE.MathUtils.lerp(1.42, 0.34, hFrac);
      const branchCount = Math.max(5, Math.round(THREE.MathUtils.lerp(12, 5, hFrac)));
      const yawJitter = t * 0.48;

      for (let b = 0; b < branchCount; b++) {
        const angle = (b / branchCount) * Math.PI * 2 + yawJitter + (rand() - 0.5) * 0.14;
        const pivot = new THREE.Group();
        pivot.position.set(0, tierY, 0);
        pivot.rotation.y = angle;

        const frond = new THREE.Mesh(
          frondGeo,
          t >= 4 ? spruceTipMat : b % 3 === 0 ? spruceTipMat : spruceDeepMat
        );
        frond.scale.set(
          THREE.MathUtils.lerp(1.04, 0.58, hFrac),
          branchLen,
          1.0
        );
        frond.rotation.x = THREE.MathUtils.lerp(1.22, 0.85, hFrac);
        frond.position.z = 0.08;
        pivot.add(frond);

        // Subtle snow tuft near outer branch tip on alternating boughs
        if ((b + t) % 2 === 0 && hFrac < 0.88) {
          const tipDist = branchLen * 0.82;
          const snowTuft = new THREE.Mesh(snowCapGeo, snowMat);
          snowTuft.position.set(0, -branchLen * 0.24, tipDist);
          pivot.add(snowTuft);
        }

        // Hanging glass ornament baubles & warm fairy bulbs beneath outer boughs
        if (b % 2 === 0 && t < 6) {
          const dropDist = branchLen * 0.78;
          const dropY = -branchLen * 0.36 - 0.06;
          const bauble = new THREE.Mesh(baubleGeo, (b + t) % 4 === 0 ? goldMat : rubyBaubleMat);
          bauble.position.set(0, dropY, dropDist);
          pivot.add(bauble);
        } else {
          const lightDist = branchLen * 0.84;
          const bulb = new THREE.Mesh(bulbGeo, warmLightMat);
          bulb.position.set(0, -branchLen * 0.28, lightDist);
          pivot.add(bulb);
        }

        this.modelRoot.add(pivot);
      }
    }

    // Wrapped satin velvet gift boxes tucked cleanly around trunk on snow plinth
    const giftSpecs: Array<{ pos: [number, number, number]; rot: number; scale: number }> = [
      { pos: [-0.82, -1.5, 0.64], rot: 0.38, scale: 1.0 },
      { pos: [0.85, -1.52, 0.52], rot: -0.45, scale: 0.92 },
      { pos: [0.05, -1.52, -0.88], rot: 0.22, scale: 0.86 },
    ];
    giftSpecs.forEach((gs, idx) => {
      const boxGroup = new THREE.Group();
      boxGroup.position.set(...gs.pos);
      boxGroup.rotation.y = gs.rot;
      boxGroup.scale.setScalar(gs.scale);

      const box = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.42, 0.34, 0.42)),
        giftMats[idx]
      );
      const ribA = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.44, 0.36, 0.065)),
        goldMat
      );
      const ribB = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.065, 0.36, 0.44)),
        goldMat
      );
      boxGroup.add(box, ribA, ribB);
      this.modelRoot.add(boxGroup);
    });

    // Multi-point sculpted Golden Star Topper
    const starGroup = new THREE.Group();
    starGroup.position.y = 1.54;
    const spikeV = this.trackGeo(new THREE.OctahedronGeometry(0.22, 0));
    spikeV.scale(0.52, 1.35, 0.52);
    const spikeH = this.trackGeo(new THREE.OctahedronGeometry(0.18, 0));
    spikeH.scale(1.25, 0.42, 0.42);
    starGroup.add(new THREE.Mesh(spikeV, goldMat), new THREE.Mesh(spikeH, goldMat));
    this.gearedParts.push({ mesh: starGroup, axis: 'y', speed: 0.42 });
    this.modelRoot.add(starGroup);
  }

  /**
   * 3. Birthday Mode: Gravity-Defying Floating Porcelain Wave Tiers & Kinetic Wish Ribbons.
   */
  private buildBirthdayWaveChandelier(visual: ThemeVisualConfig): void {
    const goldMat = this.makeMaterial('#e3c588', 'gold');
    const porcelainMat = this.makeMaterial('#faf6f0', 'porcelain');
    const glazeMat = this.makeMaterial(
      this.activeStyle === 'origami' ? '#e7a1b0' : visual.colors.core,
      'hero'
    );
    const blushMat = this.makeMaterial(visual.colors.shell, 'hero');

    this.addGalleryPlinth(-1.68, 1.48, porcelainMat, goldMat);

    // Subtle glass crystal support column inside center
    const glassMat = this.makeMaterial('#ffffff', 'glass');
    const stemGlass = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 2.0, 24)),
      glassMat
    );
    stemGlass.position.y = -0.68;
    this.modelRoot.add(stemGlass);

    // 3 floating sculpted concave wave-disc tiers with delicate champagne-gold rims
    const tiers = [
      { r: 1.32, y: -1.16, mat: glazeMat },
      { r: 0.98, y: -0.5, mat: blushMat },
      { r: 0.66, y: 0.14, mat: porcelainMat },
    ];
    const segs = this.activeStyle === 'origami' ? 12 : 48;

    tiers.forEach((tier, idx) => {
      const waveProfile: THREE.Vector2[] = [
        new THREE.Vector2(0, -0.1),
        new THREE.Vector2(tier.r * 0.92, -0.09),
        new THREE.Vector2(tier.r, 0.02),
        new THREE.Vector2(tier.r * 0.94, 0.11),
        new THREE.Vector2(tier.r * 0.55, 0.07),
        new THREE.Vector2(0, 0.09),
      ];
      const discGeo = this.trackGeo(new THREE.LatheGeometry(waveProfile, segs));
      const discMesh = new THREE.Mesh(discGeo, tier.mat);
      discMesh.position.y = tier.y;
      this.modelRoot.add(discMesh);

      const collar = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(tier.r * 0.98, 0.016, 8, segs)),
        goldMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = tier.y + 0.09;
      this.modelRoot.add(collar);

      if (idx === 2) {
        this.heroPulseNode = discMesh;
      }
    });

    // 5 slender brass taper candle needles + organic glowing flames
    const candleOffsets: Array<[number, number]> = [
      [0, 0],
      [0.34, 0],
      [-0.34, 0],
      [0, 0.34],
      [0, -0.34],
    ];
    const candleGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.032, 0.54, 14));
    const flameGeo = this.trackGeo(new THREE.SphereGeometry(0.044, 12, 12));
    flameGeo.scale(0.85, 1.85, 0.85);
    const flameMat = this.makeMaterial('#fde047', 'flame');

    candleOffsets.forEach(([cx, cz], idx) => {
      const heightVar = idx === 0 ? 0.14 : 0;
      const candle = new THREE.Mesh(candleGeo, porcelainMat);
      candle.position.set(cx, 0.48 + heightVar * 0.5, cz);
      const collar = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.032, 0.008, 6, 16)),
        goldMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(cx, 0.24, cz);
      this.modelRoot.add(candle, collar);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(cx, 0.84 + heightVar, cz);
      this.candleFlames.push({ mesh: flame, baseScaleY: 1, phase: idx * 1.4 });
      this.modelRoot.add(flame);
    });

    // Sweeping calligraphic celebration ribbons climbing upward in a graceful spiral
    for (let s = 0; s < 2; s++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 54; i++) {
        const u = i / 54;
        const a = u * Math.PI * 3.2 + s * Math.PI;
        const rad = THREE.MathUtils.lerp(1.65, 0.82, u) + 0.16 * Math.sin(u * Math.PI * 3);
        const y = -1.4 + u * 2.75;
        pts.push(new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad));
      }
      const ribbonGeo = this.trackGeo(
        createTwistedRibbonGeometry(new THREE.CatmullRomCurve3(pts, false), {
          tubularSegments: 84,
          crossSegments: 8,
          width: 0.085,
          thickness: 0.015,
          twistTurns: 2.5,
          closed: false,
        })
      );
      this.modelRoot.add(new THREE.Mesh(ribbonGeo, s === 0 ? goldMat : glazeMat));
    }

    // Translucent floating celebration bubbles / pearls
    const bubbleGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 20, 20));
    const bubbleMat = this.makeMaterial('#fde68a', 'glass');
    for (let i = 0; i < 7; i++) {
      const bubble = new THREE.Mesh(bubbleGeo, i % 2 === 0 ? bubbleMat : porcelainMat);
      bubble.scale.setScalar(0.65 + (i % 3) * 0.35);
      this.orbiters.push({
        object: bubble,
        radius: 1.48 + (i % 3) * 0.26,
        speed: 0.28 + (i % 2) * 0.1,
        phase: (i / 7) * Math.PI * 2,
        baseY: -0.25 + (i % 4) * 0.45,
        bobAmp: 0.18,
      });
      this.modelRoot.add(bubble);
    }
  }

  /**
   * 4. Anniversary Mode: Sculptural Dual Intertwined Mobius Ribbons & Floating Binary Eclipse.
   * Directly replaces pixelated particle dots with refined gallery sculpture.
   */
  private buildAnniversaryMobiusSculpture(visual: ThemeVisualConfig): void {
    const goldMat = this.makeMaterial('#e3c588', 'gold');
    const platinumMat = this.makeMaterial('#e2e8f0', 'platinum');
    const walnutMat = this.makeMaterial('#3e2a2c', 'walnut');
    const rosePearlMat = this.makeMaterial(
      this.activeStyle === 'origami' ? '#e5989b' : visual.colors.core,
      'hero'
    );
    const ivoryMat = this.makeMaterial('#faf6f0', 'porcelain');

    this.addGalleryPlinth(-1.62, 1.56, walnutMat, goldMat);

    // Two continuous tilted Mobius calligraphy ribbons sweeping seamlessly around the center
    const buildMobiusLoop = (
      rx: number,
      ry: number,
      tiltX: number,
      tiltZ: number,
      twistTurns: number,
      mat: THREE.Material
    ) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 72; i++) {
        const t = (i / 72) * Math.PI * 2;
        const x = Math.cos(t) * rx;
        const y = Math.sin(t * 2) * ry + Math.sin(t) * 0.35;
        const z = Math.sin(t) * rx * 0.86;
        pts.push(new THREE.Vector3(x, y, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const geo = this.trackGeo(
        createTwistedRibbonGeometry(curve, {
          tubularSegments: 120,
          crossSegments: 10,
          width: 0.17,
          thickness: 0.028,
          twistTurns,
          closed: true,
        })
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.set(tiltX, 0, tiltZ);
      this.modelRoot.add(mesh);
    };

    buildMobiusLoop(1.42, 0.45, 0.32, 0.28, 1.0, goldMat);
    buildMobiusLoop(1.36, 0.42, -0.36, -0.28, -1.0, platinumMat);

    // Plump true-3D sculpted mini-heart & pearl crescent cradling at center
    const segU = this.activeStyle === 'origami' ? 16 : 44;
    const segV = this.activeStyle === 'origami' ? 8 : 20;
    const centerGroup = new THREE.Group();
    centerGroup.position.y = 0.08;

    const heartMesh = new THREE.Mesh(
      this.trackGeo(createTrue3DHeartGeometry(0.56, segU, segV, 0.56)),
      rosePearlMat
    );
    heartMesh.position.set(-0.22, 0.08, 0.14);
    heartMesh.rotation.set(0.08, 0.35, 0.14);

    const pearlCompanion = new THREE.Mesh(
      this.trackGeo(
        this.activeStyle === 'origami'
          ? new THREE.OctahedronGeometry(0.32, 1)
          : new THREE.SphereGeometry(0.3, 28, 28)
      ),
      ivoryMat
    );
    pearlCompanion.position.set(0.3, -0.06, -0.14);

    // Fine gold halo orbit around the binary pair
    const halo = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.76, 0.012, 8, 56)),
      goldMat
    );
    halo.rotation.set(1.1, 0.4, 0);

    centerGroup.add(heartMesh, pearlCompanion, halo);
    this.heroPulseNode = centerGroup;
    this.gearedParts.push({ mesh: centerGroup, axis: 'y', speed: 0.24 });
    this.modelRoot.add(centerGroup);

    // 6 orbiting lustrous pearls
    const beadGeo = this.trackGeo(new THREE.SphereGeometry(0.065, 14, 14));
    for (let i = 0; i < 6; i++) {
      const bead = new THREE.Mesh(beadGeo, ivoryMat);
      this.orbiters.push({
        object: bead,
        radius: 1.72,
        speed: 0.26,
        phase: (i / 6) * Math.PI * 2,
        baseY: (i % 2 === 0 ? 1 : -1) * 0.32,
        bobAmp: 0.12,
      });
      this.modelRoot.add(bead);
    }
  }

  /**
   * 5. Rose Mode: 22-Petal Double-Curved Botanical Rose inside a Delicate Brass Guilloche Cloche.
   */
  private buildBotanicalRoseCage(visual: ThemeVisualConfig): void {
    const goldMat = this.makeMaterial('#e3c588', 'gold');
    const walnutMat = this.makeMaterial('#3a2521', 'walnut');
    const stemMat = this.makeMaterial('#3f6212', 'moss');
    const innerPetalMat = this.makeMaterial(
      this.activeStyle === 'origami' ? '#b85d6f' : visual.colors.core,
      'hero'
    );
    const outerPetalMat = this.makeMaterial(
      this.activeStyle === 'origami' ? '#eab2bd' : visual.colors.shell,
      'hero'
    );
    const glassMat = this.makeMaterial('#ffffff', 'glass');

    this.addGalleryPlinth(-1.66, 1.48, walnutMat, goldMat);

    // Graceful S-curved stem + curved botanical leaves
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -1.66, 0),
      new THREE.Vector3(-0.08, -0.95, 0.06),
      new THREE.Vector3(0.09, -0.22, -0.05),
      new THREE.Vector3(0, 0.42, 0),
    ]);
    this.modelRoot.add(
      new THREE.Mesh(
        this.trackGeo(new THREE.TubeGeometry(stemCurve, 28, 0.042, 10, false)),
        stemMat
      )
    );

    const leafGeo = this.trackGeo(
      createCurvedRosePetalGeometry(0.42, 0.62, 0.1, 0.14, 8, 8)
    );
    const leafSpecs: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
      { pos: [-0.04, -0.68, 0.04], rot: [1.15, -0.3, 0.85] },
      { pos: [0.05, -0.32, -0.04], rot: [1.05, 0.45, -0.9] },
      { pos: [-0.02, 0.04, 0.03], rot: [1.2, 2.2, 0.5] },
    ];
    for (const ls of leafSpecs) {
      const leaf = new THREE.Mesh(leafGeo, stemMat);
      leaf.position.set(...ls.pos);
      leaf.rotation.set(...ls.rot);
      this.modelRoot.add(leaf);
    }

    // 22-petal sculpted Fibonacci Botanical Rose Blossom
    const roseHead = new THREE.Group();
    roseHead.position.set(0, 0.48, 0);
    roseHead.rotation.x = 0.16;

    const petalSegs = this.activeStyle === 'origami' ? 6 : 12;
    const petalGeo = this.trackGeo(
      createCurvedRosePetalGeometry(0.5, 0.66, 0.2, 0.16, petalSegs, petalSegs)
    );
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const petalCount = 22;

    for (let i = 0; i < petalCount; i++) {
      const t = i / (petalCount - 1);
      const wrap = new THREE.Group();
      wrap.rotation.y = i * goldenAngle;

      const petal = new THREE.Mesh(petalGeo, i < 9 ? innerPetalMat : outerPetalMat);
      const flareAngle = 0.18 + t * 0.72;
      petal.rotation.x = flareAngle;
      petal.scale.setScalar(0.46 + t * 0.68);
      petal.position.set(0, -0.06, 0.06 + t * 0.16);
      wrap.add(petal);
      roseHead.add(wrap);
    }

    // Tiny crystal dewdrops perched on outer petals
    const dewGeo = this.trackGeo(new THREE.SphereGeometry(0.034, 10, 10));
    for (let d = 0; d < 4; d++) {
      const a = d * 1.6;
      const dew = new THREE.Mesh(dewGeo, glassMat);
      dew.position.set(Math.cos(a) * 0.36, 0.24 + (d % 2) * 0.1, Math.sin(a) * 0.36);
      roseHead.add(dew);
    }

    this.heroPulseNode = roseHead;
    this.modelRoot.add(roseHead);

    // Delicate 6-ribbed architectural brass Guilloche cloche frame + glass bell dome
    const ribRadius = 1.32;
    for (let r = 0; r < 6; r++) {
      const angle = (r / 6) * Math.PI * 2;
      const ribPts = [
        new THREE.Vector3(Math.cos(angle) * ribRadius, -1.64, Math.sin(angle) * ribRadius),
        new THREE.Vector3(Math.cos(angle) * ribRadius, 0.42, Math.sin(angle) * ribRadius),
        new THREE.Vector3(Math.cos(angle) * 0.72, 1.48, Math.sin(angle) * 0.72),
        new THREE.Vector3(0, 1.82, 0),
      ];
      const ribGeo = this.trackGeo(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts, false), 28, 0.011, 6, false)
      );
      this.modelRoot.add(new THREE.Mesh(ribGeo, goldMat));
    }

    const finial = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.11, 0)),
      goldMat
    );
    finial.position.y = 1.9;
    this.modelRoot.add(finial);

    const segs = this.activeStyle === 'origami' ? 12 : 40;
    const domeBody = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.3, 1.3, 2.04, segs, 1, true)),
      glassMat
    );
    domeBody.position.y = -0.6;
    const domeCap = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(1.3, segs, 18, 0, Math.PI * 2, 0, Math.PI / 2)),
      glassMat
    );
    domeCap.position.y = 0.42;
    this.modelRoot.add(domeBody, domeCap);

    // Slowly falling sculpted petals inside glass cloche
    const fallenGeo = this.trackGeo(createCurvedRosePetalGeometry(0.22, 0.28, 0.06, 0.06, 6, 6));
    for (let i = 0; i < 5; i++) {
      const fp = new THREE.Mesh(fallenGeo, i % 2 === 0 ? goldMat : outerPetalMat);
      this.orbiters.push({
        object: fp,
        radius: 0.78 + (i % 2) * 0.16,
        speed: 0.25,
        phase: (i / 5) * Math.PI * 2,
        baseY: -0.95 + i * 0.34,
        bobAmp: 0.12,
        spinSelf: true,
      });
      this.modelRoot.add(fp);
    }
  }

  /**
   * 6. Sakura Mode: Floating Kintsugi Moon-Gate & Zen Reflecting Basin with Origami Silk Cranes.
   */
  private buildZenSakuraMoonGate(): void {
    const goldMat = this.makeMaterial('#e3c588', 'gold');
    const stoneMat = this.makeMaterial('#cbd5e1', 'porcelain');
    const basinWalnutMat = this.makeMaterial('#332b2d', 'walnut');
    const waterMat = this.makeMaterial('#bae6fd', 'water');
    const barkMat = this.makeMaterial('#4b352c', 'walnut');
    const blossomMat = this.makeMaterial('#fbcfe8', 'hero');
    const deepBlossomMat = this.makeMaterial('#f472b6', 'hero');
    const segs = this.activeStyle === 'origami' ? 14 : 48;

    // Grounded Zen slate & brass reflecting basin
    this.addGalleryPlinth(-1.58, 1.92, basinWalnutMat, goldMat);

    const waterDisc = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.66, 1.66, 0.04, segs)),
      waterMat
    );
    waterDisc.position.y = -1.56;
    this.modelRoot.add(waterDisc);

    // Expanding subtle concentric water ripples
    for (let i = 0; i < 3; i++) {
      const rMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const rMesh = new THREE.Mesh(
        this.trackGeo(new THREE.RingGeometry(0.28, 0.31, 40)),
        rMat
      );
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(0.25, -1.535, 0.35);
      this.rippleWaves.push({ mesh: rMesh, mat: rMat, phase: i * 0.33 });
      this.modelRoot.add(rMesh);
    }

    // Asymmetrical Minimalist Kintsugi Moon-Gate Arch framing the composition
    const gateRadius = 1.46;
    const gateArch = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(gateRadius, 0.052, 16, segs, Math.PI * 1.46)),
      goldMat
    );
    gateArch.position.set(0, 0.06, -0.18);
    gateArch.rotation.z = -Math.PI * 0.23;
    this.modelRoot.add(gateArch);

    // Luminous porcelain Harvest Moon disc suspended gently inside arch
    const moonMesh = new THREE.Mesh(
      this.trackGeo(
        this.activeStyle === 'origami'
          ? new THREE.CylinderGeometry(0.68, 0.68, 0.06, 14)
          : new THREE.SphereGeometry(0.66, 32, 32)
      ),
      stoneMat
    );
    if (this.activeStyle === 'origami') {
      moonMesh.rotation.x = Math.PI / 2;
    } else {
      moonMesh.scale.set(1, 1, 0.16);
    }
    moonMesh.position.set(0.22, 0.38, -0.45);
    this.modelRoot.add(moonMesh);

    // Organic sculpted bonsai cherry-blossom bough sweeping across the Moon-Gate
    const branchA = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.38, -1.42, -0.35),
      new THREE.Vector3(-1.12, -0.38, -0.22),
      new THREE.Vector3(-0.54, 0.35, -0.05),
      new THREE.Vector3(0.24, 0.68, 0.12),
      new THREE.Vector3(0.95, 0.72, 0.22),
    ]);
    this.modelRoot.add(
      new THREE.Mesh(
        this.trackGeo(new THREE.TubeGeometry(branchA, 32, 0.068, 10, false)),
        barkMat
      )
    );

    const branchB = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.62, 0.28, -0.06),
      new THREE.Vector3(-0.18, 1.02, -0.14),
      new THREE.Vector3(0.42, 1.18, 0.02),
    ]);
    this.modelRoot.add(
      new THREE.Mesh(
        this.trackGeo(new THREE.TubeGeometry(branchB, 20, 0.042, 8, false)),
        barkMat
      )
    );

    // Delicate curved 5-petal sakura rosettes along branches
    const petalGeo = this.trackGeo(
      createCurvedRosePetalGeometry(0.11, 0.16, 0.025, 0.02, 5, 5)
    );
    const stamenGeo = this.trackGeo(new THREE.SphereGeometry(0.032, 8, 8));
    const rand = createSeededRandom(20260404);

    const anchors: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) anchors.push(branchA.getPointAt(0.35 + (i / 15) * 0.65));
    for (let i = 0; i < 10; i++) anchors.push(branchB.getPointAt(0.15 + (i / 9) * 0.85));

    anchors.forEach((pt, idx) => {
      const rosette = new THREE.Group();
      rosette.position.set(
        pt.x + (rand() - 0.5) * 0.32,
        pt.y + (rand() - 0.5) * 0.28,
        pt.z + (rand() - 0.5) * 0.28
      );
      rosette.rotation.set(rand() * 0.7 - 0.35, rand() * Math.PI * 2, rand() * 0.7 - 0.35);
      rosette.scale.setScalar(0.8 + rand() * 0.45);

      const useMat = idx % 3 === 0 ? deepBlossomMat : blossomMat;
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const wrap = new THREE.Group();
        wrap.rotation.y = pa;
        const pet = new THREE.Mesh(petalGeo, useMat);
        pet.rotation.x = 1.15;
        wrap.add(pet);
        rosette.add(wrap);
      }
      rosette.add(new THREE.Mesh(stamenGeo, goldMat));
      this.modelRoot.add(rosette);
    });

    // Two sleek aerodynamic Origami Silk Cranes gliding cleanly through the Moon-Gate
    const craneBodyMat = this.makeMaterial('#faf6f0', 'porcelain');
    const craneWingMat = this.makeMaterial('#f9a8d4', 'hero');
    const craneConfigs = [
      { pos: new THREE.Vector3(-0.32, -0.25, 0.56), yaw: 0.48, scale: 0.85, phase: 0 },
      { pos: new THREE.Vector3(0.58, 0.28, 0.44), yaw: -0.42, scale: 0.72, phase: 1.9 },
    ];
    craneConfigs.forEach((c) => {
      const crane = createRefinedOrigamiCrane(
        craneWingMat,
        craneBodyMat,
        goldMat,
        (g) => this.trackGeo(g),
        c.scale
      );
      crane.root.position.copy(c.pos);
      crane.root.rotation.y = c.yaw;
      this.flappingCranes.push({
        leftWing: crane.leftWing,
        rightWing: crane.rightWing,
        craneGroup: crane.root,
        basePos: c.pos.clone(),
        phase: c.phase,
        speed: 2.9,
      });
      this.modelRoot.add(crane.root);
    });
  }

  /**
   * 7. Music Box Mode: Swiss Horology Mechanical Orrery with Interlocking Gears & Pinned Cylinder.
   */
  private buildHorologyMusicBoxOrrery(visual: ThemeVisualConfig): void {
    const goldMat = this.makeMaterial('#e3c588', 'gold');
    const platinumMat = this.makeMaterial('#e2e8f0', 'platinum');
    const walnutMat = this.makeMaterial('#3a2521', 'walnut');
    const accentHeartMat = this.makeMaterial(visual.colors.core, 'hero');
    const ivoryMat = this.makeMaterial('#faf6f0', 'porcelain');

    this.addGalleryPlinth(-1.55, 1.62, walnutMat, goldMat);

    // Acoustic resonator brass collar & exposed pinned golden music-box cylinder
    const collar = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.18, 0.04, 12, 48)),
      goldMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -1.42;
    this.modelRoot.add(collar);

    const cylGroup = new THREE.Group();
    cylGroup.position.set(0, -1.2, 0.42);
    const cylinder = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.86, 20)),
      goldMat
    );
    cylinder.rotation.z = Math.PI / 2;
    cylGroup.add(cylinder);
    this.gearedParts.push({ mesh: cylGroup, axis: 'x', speed: 1.15 });
    this.modelRoot.add(cylGroup);

    // Comb teeth plate beside cylinder
    const combPlate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.88, 0.03, 0.24)),
      platinumMat
    );
    combPlate.position.set(0, -1.25, 0.72);
    this.modelRoot.add(combPlate);

    // Vertical main brass horology spindle
    const spindle = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.055, 0.085, 2.38, 16)),
      goldMat
    );
    spindle.position.y = -0.35;
    this.modelRoot.add(spindle);

    // Three visibly meshing precision spoked brass gears at exact gear-tooth speed ratios
    const gearMain = new THREE.Mesh(
      this.trackGeo(createPrecisionGearGeometry(0.82, 20, 0.05, 6)),
      goldMat
    );
    gearMain.position.set(0, -0.78, 0);
    this.gearedParts.push({ mesh: gearMain, axis: 'y', speed: 0.45 });

    const gearSecondary = new THREE.Mesh(
      this.trackGeo(createPrecisionGearGeometry(0.5, 12, 0.045, 5)),
      platinumMat
    );
    gearSecondary.position.set(1.26, -0.78, 0);
    this.gearedParts.push({ mesh: gearSecondary, axis: 'y', speed: -0.75 });

    const gearUpper = new THREE.Mesh(
      this.trackGeo(createPrecisionGearGeometry(0.58, 14, 0.045, 5)),
      goldMat
    );
    gearUpper.position.set(0, -0.15, 0);
    this.gearedParts.push({ mesh: gearUpper, axis: 'y', speed: -0.55 });

    this.modelRoot.add(gearMain, gearSecondary, gearUpper);

    // Side precision wind-up crank turning gracefully
    const crankPivot = new THREE.Group();
    crankPivot.position.set(1.66, -1.55, 0);
    const crankShaft = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 12)),
      goldMat
    );
    crankShaft.rotation.z = Math.PI / 2;
    const crankBow = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.16, 0.024, 10, 24)),
      goldMat
    );
    crankBow.position.x = 0.24;
    crankPivot.add(crankShaft, crankBow);
    this.gearedParts.push({ mesh: crankPivot, axis: 'x', speed: 0.95 });
    this.modelRoot.add(crankPivot);

    // Upper Celestial Armillary Orrery & Enameled Keepsake Medallions
    const orreryRingA = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.36, 0.02, 10, 64)),
      goldMat
    );
    orreryRingA.position.y = 0.58;
    orreryRingA.rotation.set(0.38, 0, 0.24);
    this.gearedParts.push({ mesh: orreryRingA, axis: 'y', speed: 0.28 });

    const orreryRingB = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.06, 0.016, 10, 56)),
      platinumMat
    );
    orreryRingB.position.y = 0.58;
    orreryRingB.rotation.set(-0.42, 0.3, -0.2);
    this.gearedParts.push({ mesh: orreryRingB, axis: 'y', speed: -0.36 });
    this.modelRoot.add(orreryRingA, orreryRingB);

    // Central sun-pearl + miniature true-3D heart medallion crowning the spire
    const apexHeart = new THREE.Mesh(
      this.trackGeo(createTrue3DHeartGeometry(0.48, 36, 16, 0.56)),
      accentHeartMat
    );
    apexHeart.position.y = 0.64;
    this.heroPulseNode = apexHeart;
    this.gearedParts.push({ mesh: apexHeart, axis: 'y', speed: 0.35 });
    this.modelRoot.add(apexHeart);

    // 4 orbiting celestial keepsake charms (pearls & diamond stars)
    const charmGeoStar = this.trackGeo(new THREE.OctahedronGeometry(0.12, 0));
    const charmGeoPearl = this.trackGeo(new THREE.SphereGeometry(0.11, 16, 16));
    for (let i = 0; i < 4; i++) {
      const charm = new THREE.Mesh(
        i % 2 === 0 ? charmGeoPearl : charmGeoStar,
        i % 2 === 0 ? ivoryMat : goldMat
      );
      this.orbiters.push({
        object: charm,
        radius: 1.24,
        speed: 0.42,
        phase: (i * Math.PI) / 2,
        baseY: 0.58,
        bobAmp: 0.16,
        spinSelf: true,
      });
      this.modelRoot.add(charm);
    }
  }

  public setDisperse(target: number): void {
    this.disperseTween?.kill();
    const clamped = THREE.MathUtils.clamp(target, 0, 1);
    this.disperseTween = gsap.to(this, {
      disperseValue: clamped,
      duration: 1.0,
      ease: 'power2.inOut',
      onUpdate: () => {
        const s = 0.84 * (1 - this.disperseValue * 0.4);
        this.modelRoot.scale.setScalar(s);
        this.modelRoot.position.y = 0.32 - this.disperseValue * 0.55;
      },
    });
  }

  public setVisible(visible: boolean): void {
    this.visibleState = visible;
    this.group.visible = visible;
    this.syncEnvironmentIntensity();
  }

  public triggerCelebrate(): void {
    this.celebrateBurst = 1.0;
  }

  public update(
    elapsedSeconds: number,
    dt: number,
    audioBass: number,
    audioMid: number,
    heartbeatStrength: number
  ): void {
    if (!this.visibleState) return;

    this.celebrateBurst = Math.max(0, this.celebrateBurst - dt * 1.4);
    const pulse = evaluateHeartbeatPulse(elapsedSeconds, 72);

    if (this.heroPulseNode) {
      const beatAmp = 0.08 * heartbeatStrength + audioBass * 0.04 + this.celebrateBurst * 0.11;
      this.heroPulseNode.scale.setScalar(1 + pulse * beatAmp);
    }

    for (const gp of this.gearedParts) {
      const boost = 1 + audioMid * 0.45;
      gp.mesh.rotation[gp.axis] += dt * gp.speed * boost;
    }

    for (const orb of this.orbiters) {
      const angle = elapsedSeconds * orb.speed + orb.phase;
      orb.object.position.set(
        Math.cos(angle) * orb.radius,
        orb.baseY + Math.sin(elapsedSeconds * 1.35 + orb.phase) * orb.bobAmp,
        Math.sin(angle) * orb.radius
      );
      if (orb.spinSelf) {
        orb.object.rotation.x += dt * 0.75;
        orb.object.rotation.y += dt * 1.1;
      } else {
        orb.object.rotation.y = angle + 0.5;
      }
    }

    for (const crane of this.flappingCranes) {
      const flap = Math.sin(elapsedSeconds * crane.speed + crane.phase) * 0.42;
      crane.leftWing.rotation.z = flap;
      crane.rightWing.rotation.z = -flap;
      crane.craneGroup.position.set(
        crane.basePos.x + Math.sin(elapsedSeconds * 0.7 + crane.phase) * 0.08,
        crane.basePos.y + Math.sin(elapsedSeconds * 1.3 + crane.phase) * 0.09,
        crane.basePos.z
      );
    }

    for (const flame of this.candleFlames) {
      const flicker =
        1 + Math.sin(elapsedSeconds * 10.5 + flame.phase) * 0.14 + audioMid * 0.22;
      flame.mesh.scale.set(1, flame.baseScaleY * flicker, 1);
      flame.mesh.rotation.z = Math.sin(elapsedSeconds * 5.2 + flame.phase) * 0.08;
    }

    for (const rw of this.rippleWaves) {
      const wave = (elapsedSeconds * 0.34 + rw.phase) % 1;
      rw.mesh.scale.setScalar(0.5 + wave * 3.8);
      rw.mat.opacity = (1 - wave) * 0.32;
    }
  }

  public dispose(): void {
    this.disperseTween?.kill();
    this.clearCurrentModel();
    this.shadowTexture?.dispose();
    this.shadowTexture = null;
    if (this.envSceneRef && this.envTarget && this.envSceneRef.environment === this.envTarget.texture) {
      this.envSceneRef.environment = null;
    }
    this.envTarget?.dispose();
    this.envTarget = null;
  }
}
