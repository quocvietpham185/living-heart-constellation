import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { EffectComposer } from 'postprocessing';
import { ParticleMorphSystem } from './ParticleMorphSystem';
import type { ChristmasOrnaments } from './ChristmasOrnaments';
import type { TetDiorama } from './TetDiorama';
import type { SculptedDioramas, SculptedStyleId } from './SculptedDioramas';
import { InteractiveNodes } from './InteractiveNodes';
import { CameraChoreographer } from './CameraChoreographer';
import {
  downgradeTier,
  getBrowserDeviceHints,
  resolveQualityProfile,
  type QualityProfile,
} from '../shared/device/qualityTier';
import { createSeededRandom } from '../shared/geometry/mathUtils';
import type { SeasonalThemeId, VisualStyleId } from '../shared/theme/themeResolver';
import type {
  AppPageId,
  EasterEggItem,
  MemoryItem,
  TetEnvelopeItem,
  ThemeVisualConfig,
} from '../content/types';

export interface SceneTelemetry {
  fps: number;
  tier: QualityProfile['tier'];
  particleCount: number;
  dpr: number;
  bloomEnabled: boolean;
}

export interface SceneEngineCallbacks {
  onPortalNavigate: (page: AppPageId) => void;
  onPolaroidSelect: (memoryId: string) => void;
  onTetEnvelopeSelect: (envelopeId: string) => void;
  onEasterEggTrigger: (eggId: string) => void;
  onHeartTap: (comboCount: number) => void;
  sampleAudioEnergy?: () => { bass: number; mid: number; overall: number };
  onTelemetry?: (telemetry: SceneTelemetry) => void;
}

export interface TetDioramaTextConfig {
  coupletLeft: string[];
  coupletRight: string[];
  envelopeBanner: string;
}

export interface SceneEngineInitOptions {
  container: HTMLElement;
  initialTheme: SeasonalThemeId;
  initialStyle?: VisualStyleId;
  themes: Record<SeasonalThemeId, ThemeVisualConfig>;
  christmasMemories: MemoryItem[];
  tetEnvelopes: TetEnvelopeItem[];
  openedTetEnvelopeIds: ReadonlySet<string>;
  tetTextConfig: TetDioramaTextConfig;
  easterEggs: EasterEggItem[];
  foundEggIds: ReadonlySet<string>;
  portalLabels: { timeline: string; letters: string; gallery: string };
  callbacks: SceneEngineCallbacks;
}

/**
 * Single Persistent WebGL SceneEngine mounted once for the entire app lifetime.
 * Lazy-loads `postprocessing`, `ChristmasOrnaments`, and `TetDiorama` on demand
 * so mobile initial bundles stay lean while preserving seamless camera choreography.
 */
export class SceneEngine {
  private readonly container: HTMLElement;
  private themes: Record<SeasonalThemeId, ThemeVisualConfig>;
  private christmasMemories: MemoryItem[];
  private tetEnvelopes: TetEnvelopeItem[];
  private openedTetEnvelopeIds: ReadonlySet<string>;
  private tetTextConfig: TetDioramaTextConfig;
  private readonly callbacks: SceneEngineCallbacks;

  private profile: QualityProfile;
  private bloomEnabled: boolean;
  private colorMode: 'dark' | 'light' = 'dark';
  private activeTheme: SeasonalThemeId;
  private visualStyle: VisualStyleId = 'sculpture';
  private activePage: AppPageId = 'home';
  private modalOpen = false;
  private contextLost = false;
  private disposed = false;

  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomLoading: Promise<void> | null = null;
  private readonly controls: OrbitControls;
  private readonly particles: ParticleMorphSystem;
  private christmasOrnaments: ChristmasOrnaments | null = null;
  private christmasLoading: Promise<void> | null = null;
  private tetDiorama: TetDiorama | null = null;
  private tetLoading: Promise<void> | null = null;
  private sculptedDioramas: SculptedDioramas | null = null;
  private sculptedLoading: Promise<void> | null = null;
  private readonly interactiveNodes: InteractiveNodes;
  private readonly choreographer: CameraChoreographer;
  private readonly ambientStars: THREE.Points;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly attractPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private readonly attractHit = new THREE.Vector3();

  private rafId = 0;
  private lastFrameTime = performance.now();
  private elapsedSeconds = 0;
  private modalThrottleAccum = 0;

  private fpsFrameCount = 0;
  private fpsWindowStart = performance.now();
  private lowFpsStrikes = 0;

  private pointerDownPos: { x: number; y: number; time: number } | null = null;
  private longPressTimer: number | null = null;
  private isAttracting = false;
  private heartTapCount = 0;
  private lastHeartTapTime = 0;

  constructor(options: SceneEngineInitOptions) {
    this.container = options.container;
    this.themes = options.themes;
    this.christmasMemories = options.christmasMemories;
    this.tetEnvelopes = options.tetEnvelopes;
    this.openedTetEnvelopeIds = options.openedTetEnvelopeIds;
    this.tetTextConfig = options.tetTextConfig;
    this.callbacks = options.callbacks;
    this.activeTheme = options.initialTheme;
    this.visualStyle = options.initialStyle ?? 'particles';
    this.profile = resolveQualityProfile(getBrowserDeviceHints());
    this.bloomEnabled = this.profile.enableBloom;

    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 90);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.profile.isMobile,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.profile.effectiveDpr);
    this.renderer.setSize(width, height);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    if (this.bloomEnabled) {
      void this.ensureBloomComposer();
    }

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 13.5;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.55;

    this.choreographer = new CameraChoreographer(this.camera, this.controls);
    const initialPreset = this.choreographer.getPreset(
      'home',
      this.activeTheme,
      width < height
    );
    this.camera.position.set(...initialPreset.position);
    this.controls.target.set(...initialPreset.target);

    const startParticlesVisible = this.visualStyle === 'particles';
    this.particles = new ParticleMorphSystem(
      this.profile,
      this.activeTheme,
      this.themes[this.activeTheme],
      startParticlesVisible
    );
    this.scene.add(this.particles.object);

    this.interactiveNodes = new InteractiveNodes(
      options.easterEggs,
      options.foundEggIds,
      options.portalLabels
    );
    this.scene.add(this.interactiveNodes.group);

    this.ambientStars = this.createBackgroundStarfield(this.profile.isMobile ? 450 : 950);
    this.scene.add(this.ambientStars);

    this.syncVisualModeVisibility();
    this.bindEvents();
    this.emitTelemetry(60);
    this.startLoop();
  }

  private async ensureBloomComposer(): Promise<void> {
    if (this.composer || this.disposed) return;
    if (this.bloomLoading) return this.bloomLoading;

    this.bloomLoading = (async () => {
      try {
        const { BloomEffect, EffectComposer, EffectPass, RenderPass } = await import(
          'postprocessing'
        );
        if (this.disposed) return;

        const comp = new EffectComposer(this.renderer, {
          frameBufferType: THREE.HalfFloatType,
        });
        comp.addPass(new RenderPass(this.scene, this.camera));
        const bloom = new BloomEffect({
          intensity: 0.9,
          luminanceThreshold: 0.28,
          luminanceSmoothing: 0.68,
          mipmapBlur: true,
          resolutionScale: this.profile.bloomResolutionScale,
        });
        comp.addPass(new EffectPass(this.camera, bloom));
        const width = Math.max(1, this.container.clientWidth || window.innerWidth);
        const height = Math.max(1, this.container.clientHeight || window.innerHeight);
        comp.setSize(width, height);
        this.composer = comp;
      } catch {
        this.bloomEnabled = false;
        this.particles.setFakeBloomBoost(0.9);
      }
    })();

    return this.bloomLoading;
  }

  private async ensureChristmasOrnaments(): Promise<void> {
    if (this.christmasOrnaments || this.disposed) return;
    if (this.christmasLoading) return this.christmasLoading;

    this.christmasLoading = (async () => {
      const { ChristmasOrnaments } = await import('./ChristmasOrnaments');
      if (this.disposed) return;
      const ornaments = new ChristmasOrnaments(this.christmasMemories, this.profile.snowCount);
      this.christmasOrnaments = ornaments;
      this.scene.add(ornaments.group);
      ornaments.setVisible(this.activeTheme === 'christmas' && this.activePage === 'home');
    })();

    return this.christmasLoading;
  }

  private async ensureTetDiorama(): Promise<void> {
    if (this.tetDiorama || this.disposed) return;
    if (this.tetLoading) return this.tetLoading;

    this.tetLoading = (async () => {
      const { TetDiorama } = await import('./TetDiorama');
      if (this.disposed) return;
      const diorama = new TetDiorama(
        this.tetEnvelopes,
        this.openedTetEnvelopeIds,
        this.profile.isMobile,
        this.tetTextConfig
      );
      diorama.setColorMode(this.colorMode);
      this.tetDiorama = diorama;
      this.scene.add(diorama.group);
      diorama.setVisible(this.activeTheme === 'tet' && this.visualStyle !== 'particles');
    })();

    return this.tetLoading;
  }

  private async ensureSculptedDioramas(): Promise<void> {
    if (this.sculptedDioramas || this.disposed) return;
    if (this.sculptedLoading) return this.sculptedLoading;

    this.sculptedLoading = (async () => {
      const { SculptedDioramas } = await import('./SculptedDioramas');
      if (this.disposed) return;
      const sculpted = new SculptedDioramas();
      this.sculptedDioramas = sculpted;
      this.scene.add(sculpted.group);
      sculpted.attachEnvironment(this.renderer, this.scene);

      const useSculpted = this.visualStyle !== 'particles' && this.activeTheme !== 'tet';
      sculpted.setColorMode(this.colorMode);
      if (useSculpted) {
        sculpted.setThemeAndStyle(
          this.activeTheme,
          this.visualStyle as SculptedStyleId,
          this.themes[this.activeTheme]
        );
        sculpted.setDisperse(this.activePage === 'home' ? 0 : 0.78);
      }
      sculpted.setVisible(useSculpted);
    })();

    return this.sculptedLoading;
  }

  private syncVisualModeVisibility(): void {
    const visual = this.themes[this.activeTheme];
    if (!visual) return;

    const isParticleStyle = this.visualStyle === 'particles';
    const useTetDiorama = this.activeTheme === 'tet' && !isParticleStyle;
    const useSculpted = !isParticleStyle && !useTetDiorama;
    const isHome = this.activePage === 'home';

    this.ambientStars.visible = !useTetDiorama;
    const starMat = this.ambientStars.material as THREE.PointsMaterial;
    if (this.colorMode === 'light') {
      starMat.color.setHex(0xbe185d);
      starMat.opacity = isParticleStyle ? 0.24 : 0.12;
      starMat.blending = THREE.NormalBlending;
    } else {
      starMat.color.setHex(0xfce7f3);
      starMat.opacity = isParticleStyle ? 0.45 : this.visualStyle === 'origami' ? 0.18 : 0.26;
      starMat.blending = THREE.AdditiveBlending;
    }
    starMat.needsUpdate = true;

    if (isParticleStyle) {
      this.particles.setVisibilityOpacity(1);
      this.particles.morphToTheme(this.activeTheme, visual);
    } else {
      this.particles.setVisibilityOpacity(0);
    }

    if (useTetDiorama) {
      if (this.tetDiorama) {
        this.tetDiorama.setVisible(true);
      } else {
        void this.ensureTetDiorama();
      }
    } else {
      this.tetDiorama?.setVisible(false);
    }

    if (useSculpted) {
      if (this.sculptedDioramas) {
        this.sculptedDioramas.setThemeAndStyle(
          this.activeTheme,
          this.visualStyle as SculptedStyleId,
          visual
        );
        this.sculptedDioramas.setColorMode(this.colorMode);
        this.sculptedDioramas.setDisperse(isHome ? 0 : 0.78);
        this.sculptedDioramas.setVisible(true);
      } else {
        void this.ensureSculptedDioramas();
      }
    } else {
      this.sculptedDioramas?.setVisible(false);
    }

    if (this.activeTheme === 'christmas') {
      if (this.christmasOrnaments) {
        this.christmasOrnaments.setVisible(isHome);
      } else {
        void this.ensureChristmasOrnaments();
      }
    } else {
      this.christmasOrnaments?.setVisible(false);
    }
  }

  private createBackgroundStarfield(count: number): THREE.Points {
    const rand = createSeededRandom(551199);
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const r = 12 + rand() * 24;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = r * Math.cos(phi);
      positions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfce7f3,
      size: 0.065,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  public setPortalLabels(labels: { timeline: string; letters: string; gallery: string }): void {
    this.interactiveNodes.setPortalLabels(labels);
  }

  public syncContentConfig(params: {
    themes: Record<SeasonalThemeId, ThemeVisualConfig>;
    christmasMemories: MemoryItem[];
    tetEnvelopes: TetEnvelopeItem[];
    openedTetEnvelopeIds: ReadonlySet<string>;
    tetTextConfig: TetDioramaTextConfig;
  }): void {
    this.themes = params.themes;
    this.christmasMemories = params.christmasMemories;
    this.tetEnvelopes = params.tetEnvelopes;
    this.openedTetEnvelopeIds = params.openedTetEnvelopeIds;
    this.tetTextConfig = params.tetTextConfig;

    // Rebuild Christmas or Tết diorama lazily when next displayed so live Studio edits reflect in 3D
    if (this.christmasOrnaments) {
      this.scene.remove(this.christmasOrnaments.group);
      this.christmasOrnaments.dispose();
      this.christmasOrnaments = null;
      this.christmasLoading = null;
      if (this.activeTheme === 'christmas') {
        void this.ensureChristmasOrnaments();
      }
    }

    if (this.tetDiorama) {
      this.scene.remove(this.tetDiorama.group);
      this.tetDiorama.dispose();
      this.tetDiorama = null;
      this.tetLoading = null;
      if (this.activeTheme === 'tet' && this.visualStyle !== 'particles') {
        void this.ensureTetDiorama();
      }
    }

    this.syncVisualModeVisibility();
  }

  public setColorMode(mode: 'dark' | 'light'): void {
    this.colorMode = mode;
    this.particles.setColorMode(mode);
    this.tetDiorama?.setColorMode(mode);
    this.sculptedDioramas?.setColorMode(mode);
    this.interactiveNodes.setColorMode(mode);
    this.syncVisualModeVisibility();
  }

  public setVisualStyle(style: VisualStyleId): void {
    if (this.visualStyle === style) return;
    this.visualStyle = style;
    this.syncVisualModeVisibility();
  }

  public setTheme(theme: SeasonalThemeId): void {
    const visual = this.themes[theme];
    if (!visual) return;
    this.activeTheme = theme;
    this.syncVisualModeVisibility();

    const isPortrait = this.renderer.domElement.clientWidth < this.renderer.domElement.clientHeight;
    if (this.activePage === 'home') {
      this.choreographer.flyTo('home', theme, isPortrait);
    }
  }

  public setPage(page: AppPageId): void {
    this.activePage = page;
    const isHome = page === 'home';
    const isPortrait = this.renderer.domElement.clientWidth < this.renderer.domElement.clientHeight;

    this.controls.enabled = isHome;
    this.controls.autoRotate = isHome;
    this.particles.setDisperse(isHome ? 0 : 0.78);
    this.sculptedDioramas?.setDisperse(isHome ? 0 : 0.78);
    this.interactiveNodes.setHomeActive(isHome);
    this.christmasOrnaments?.setVisible(isHome && this.activeTheme === 'christmas');
    this.tetDiorama?.setVisible(this.activeTheme === 'tet' && this.visualStyle !== 'particles');
    this.choreographer.flyTo(page, this.activeTheme, isPortrait);
  }

  public markTetEnvelopeOpened(envelopeId: string): void {
    this.tetDiorama?.markEnvelopeOpened(envelopeId);
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    this.controls.enabled = !open && this.activePage === 'home';
  }

  public markEasterEggFound(eggId: string): void {
    this.interactiveNodes.markEasterEggFound(eggId);
    this.particles.triggerTapBurst(0.95);
    this.sculptedDioramas?.triggerCelebrate();
  }

  public triggerCelebrationBurst(): void {
    this.particles.triggerTapBurst(1.1);
    this.sculptedDioramas?.triggerCelebrate();
  }

  public toggleBloom(): boolean {
    this.bloomEnabled = !this.bloomEnabled;
    if (this.bloomEnabled && !this.composer) {
      void this.ensureBloomComposer();
    }
    this.particles.setFakeBloomBoost(this.bloomEnabled ? 0.18 : 0.9);
    this.emitTelemetry(60);
    return this.bloomEnabled;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerCancel);
    dom.addEventListener('webglcontextlost', this.handleContextLost, false);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored, false);
  }

  private handleResize = (): void => {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
  };

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastFrameTime = performance.now();
  };

  private updateNdcFromPointer(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  private handlePointerDown = (event: PointerEvent): void => {
    if (this.activePage !== 'home' || this.modalOpen) return;
    this.pointerDownPos = { x: event.clientX, y: event.clientY, time: performance.now() };
    this.updateNdcFromPointer(event.clientX, event.clientY);

    this.clearLongPressTimer();
    this.longPressTimer = window.setTimeout(() => {
      if (!this.pointerDownPos || this.activePage !== 'home' || this.modalOpen) return;
      this.isAttracting = true;
      this.controls.enabled = false;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      this.attractPlane.normal.copy(this.camera.position).normalize();
      if (this.raycaster.ray.intersectPlane(this.attractPlane, this.attractHit)) {
        this.particles.setAttractTarget(this.attractHit);
      }
      this.callbacks.onEasterEggTrigger('egg-magnetic-hold');
    }, 650);
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (!this.pointerDownPos) return;
    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;

    if (Math.hypot(dx, dy) > 10 && !this.isAttracting) {
      this.clearLongPressTimer();
    }

    if (this.isAttracting) {
      this.updateNdcFromPointer(event.clientX, event.clientY);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      this.attractPlane.normal.copy(this.camera.position).normalize();
      if (this.raycaster.ray.intersectPlane(this.attractPlane, this.attractHit)) {
        this.particles.setAttractTarget(this.attractHit);
      }
    }
  };

  private handlePointerUp = (event: PointerEvent): void => {
    this.clearLongPressTimer();

    if (this.isAttracting) {
      this.isAttracting = false;
      this.particles.setAttractTarget(null);
      this.particles.triggerTapBurst(0.75);
      this.controls.enabled = this.activePage === 'home' && !this.modalOpen;
      this.pointerDownPos = null;
      return;
    }

    if (!this.pointerDownPos || this.activePage !== 'home' || this.modalOpen) {
      this.pointerDownPos = null;
      return;
    }

    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    const elapsedMs = performance.now() - this.pointerDownPos.time;
    this.pointerDownPos = null;

    if (Math.hypot(dx, dy) < 8 && elapsedMs < 280) {
      this.performTapRaycast(event.clientX, event.clientY);
    }
  };

  private handlePointerCancel = (): void => {
    this.clearLongPressTimer();
    if (this.isAttracting) {
      this.isAttracting = false;
      this.particles.setAttractTarget(null);
      this.controls.enabled = this.activePage === 'home' && !this.modalOpen;
    }
    this.pointerDownPos = null;
  };

  private clearLongPressTimer(): void {
    if (this.longPressTimer !== null) {
      window.clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private performTapRaycast(clientX: number, clientY: number): void {
    this.updateNdcFromPointer(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    if (this.activeTheme === 'tet' && this.visualStyle !== 'particles' && this.tetDiorama) {
      const envHits = this.raycaster.intersectObjects(this.tetDiorama.hitProxies, false);
      if (envHits.length > 0) {
        const envelopeId = envHits[0].object.userData.envelopeId as string | undefined;
        if (envelopeId) {
          const pos = this.tetDiorama.getEnvelopeWorldPosition(envelopeId);
          if (pos) this.choreographer.nudgeTowardPoint(pos);
          this.tetDiorama.markEnvelopeOpened(envelopeId);
          this.callbacks.onTetEnvelopeSelect(envelopeId);
          return;
        }
      }
    }

    if (this.activeTheme === 'christmas' && this.christmasOrnaments) {
      const polaroidHits = this.raycaster.intersectObjects(
        this.christmasOrnaments.hitProxies,
        false
      );
      if (polaroidHits.length > 0) {
        const memoryId = polaroidHits[0].object.userData.memoryId as string | undefined;
        if (memoryId) {
          const pos = this.christmasOrnaments.getPolaroidWorldPosition(memoryId);
          if (pos) this.choreographer.nudgeTowardPoint(pos);
          this.particles.triggerTapBurst(0.55);
          this.callbacks.onPolaroidSelect(memoryId);
          return;
        }
      }
    }

    const eggHits = this.raycaster.intersectObjects(this.interactiveNodes.eggProxies, false);
    if (eggHits.length > 0) {
      const eggId = eggHits[0].object.userData.eggId as string | undefined;
      if (eggId) {
        this.particles.triggerTapBurst(0.95);
        this.callbacks.onEasterEggTrigger(eggId);
        return;
      }
    }

    const portalHits = this.raycaster.intersectObjects(
      this.interactiveNodes.portalProxies,
      false
    );
    if (portalHits.length > 0) {
      const page = portalHits[0].object.userData.page as AppPageId | undefined;
      if (page) {
        this.callbacks.onPortalNavigate(page);
        return;
      }
    }

    const heartHits = this.raycaster.intersectObject(this.interactiveNodes.heartCoreProxy, false);
    if (heartHits.length > 0) {
      const now = performance.now();
      if (now - this.lastHeartTapTime <= 2400) {
        this.heartTapCount += 1;
      } else {
        this.heartTapCount = 1;
      }
      this.lastHeartTapTime = now;
      this.particles.triggerTapBurst(this.heartTapCount >= 5 ? 1.25 : 0.65);
      this.sculptedDioramas?.triggerCelebrate();
      this.callbacks.onHeartTap(this.heartTapCount);

      if (this.heartTapCount >= 5) {
        this.heartTapCount = 0;
        this.callbacks.onEasterEggTrigger('egg-heartbeat-5x');
      }
    }
  }

  private emitTelemetry(fps: number): void {
    this.callbacks.onTelemetry?.({
      fps,
      tier: this.profile.tier,
      particleCount: this.profile.particleCount,
      dpr: this.profile.effectiveDpr,
      bloomEnabled: this.bloomEnabled,
    });
  }

  private handleAdaptiveQuality(fps: number): void {
    if (this.modalOpen || document.hidden) return;
    if (fps < 32) {
      this.lowFpsStrikes += 1;
      if (this.lowFpsStrikes >= 3) {
        this.lowFpsStrikes = 0;
        const nextTier = downgradeTier(this.profile.tier);
        if (nextTier !== null) {
          this.profile = resolveQualityProfile(getBrowserDeviceHints(), nextTier);
          this.bloomEnabled = this.profile.enableBloom;
          this.renderer.setPixelRatio(this.profile.effectiveDpr);
          this.particles.setPixelRatio(this.profile.effectiveDpr);
          this.particles.setFakeBloomBoost(this.profile.fakeBloomBoost);
          this.handleResize();
        } else if (this.bloomEnabled) {
          this.bloomEnabled = false;
          this.particles.setFakeBloomBoost(0.92);
        }
      }
    } else {
      this.lowFpsStrikes = Math.max(0, this.lowFpsStrikes - 1);
    }
  }

  private startLoop(): void {
    const tick = (now: number) => {
      this.rafId = window.requestAnimationFrame(tick);

      if (document.hidden || this.contextLost) {
        this.lastFrameTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

      if (this.modalOpen) {
        this.modalThrottleAccum += dt;
        if (this.modalThrottleAccum < 0.05) {
          return;
        }
        this.modalThrottleAccum = 0;
      }

      this.elapsedSeconds += dt;
      let audioBass = 0;
      let audioMid = 0;
      if (this.callbacks.sampleAudioEnergy) {
        const energy = this.callbacks.sampleAudioEnergy();
        audioBass = energy.bass;
        audioMid = energy.mid;
        this.particles.setAudioEnergy(audioBass, audioMid);
      }
      this.particles.update(dt);
      const activeVisual = this.themes[this.activeTheme];
      this.sculptedDioramas?.update(
        this.elapsedSeconds,
        dt,
        audioBass,
        audioMid,
        activeVisual?.heartbeatStrength ?? 0.3
      );
      this.christmasOrnaments?.update(dt, this.elapsedSeconds);
      this.tetDiorama?.update(dt, this.elapsedSeconds);
      this.interactiveNodes.update(this.elapsedSeconds, this.camera);
      this.ambientStars.rotation.y += dt * 0.015;
      this.controls.update();

      if (
        this.bloomEnabled &&
        this.composer &&
        this.colorMode === 'dark' &&
        (this.visualStyle === 'particles' || this.visualStyle === 'hologram') &&
        !(this.activeTheme === 'tet' && this.visualStyle !== 'particles')
      ) {
        this.composer.render(dt);
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      this.fpsFrameCount += 1;
      if (now - this.fpsWindowStart >= 1000) {
        const fps = Math.round((this.fpsFrameCount * 1000) / (now - this.fpsWindowStart));
        this.fpsFrameCount = 0;
        this.fpsWindowStart = now;
        this.handleAdaptiveQuality(fps);
        this.emitTelemetry(fps);
      }
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    this.clearLongPressTimer();
    window.removeEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerCancel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.choreographer.dispose();
    this.controls.dispose();
    this.particles.dispose();
    this.christmasOrnaments?.dispose();
    this.tetDiorama?.dispose();
    this.sculptedDioramas?.dispose();
    this.interactiveNodes.dispose();
    this.ambientStars.geometry.dispose();
    (this.ambientStars.material as THREE.Material).dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    dom.remove();
  }
}
