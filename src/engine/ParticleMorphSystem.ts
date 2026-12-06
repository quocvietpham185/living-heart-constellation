import * as THREE from 'three';
import gsap from 'gsap';
import vertexShader from '../shared/shaders/particleMorph.vert.glsl?raw';
import fragmentShader from '../shared/shaders/particleGlow.frag.glsl?raw';
import { sampleHeartParticles } from '../shared/geometry/heartSampler';
import { sampleChristmasTreeParticles } from '../shared/geometry/treeSampler';
import {
  sampleAnniversaryParticles,
  sampleBirthdayParticles,
  sampleMusicBoxParticles,
  sampleRoseParticles,
  sampleSakuraParticles,
  sampleTetParticles,
} from '../shared/geometry/seasonalSamplers';
import type { ParticleCloudData } from '../shared/geometry/mathUtils';
import type { SeasonalThemeId } from '../shared/theme/themeResolver';
import type { ThemeVisualConfig } from '../content/types';
import type { QualityProfile } from '../shared/device/qualityTier';

export class ParticleMorphSystem {
  public readonly object: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly shapes: Record<SeasonalThemeId, ParticleCloudData>;
  private readonly fromPositions: Float32Array;
  private readonly targetPositions: Float32Array;
  private readonly fromLayers: Float32Array;
  private readonly targetLayers: Float32Array;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly targetPosAttr: THREE.BufferAttribute;
  private readonly layerFromAttr: THREE.BufferAttribute;
  private readonly layerToAttr: THREE.BufferAttribute;

  private activeTheme: SeasonalThemeId;
  private activeVisual: ThemeVisualConfig;
  private colorMode: 'dark' | 'light' = 'dark';
  private morphTimeline: gsap.core.Timeline | null = null;
  private disperseTween: gsap.core.Tween | null = null;
  private burstTween: gsap.core.Tween | null = null;
  private attractTween: gsap.core.Tween | null = null;
  private opacityTween: gsap.core.Tween | null = null;

  public readonly uniforms: {
    uTime: { value: number };
    uMorphProgress: { value: number };
    uHeartbeatStrength: { value: number };
    uTapBurst: { value: number };
    uAudioBass: { value: number };
    uAudioMid: { value: number };
    uAttractPoint: { value: THREE.Vector3 };
    uAttractStrength: { value: number };
    uDisperse: { value: number };
    uPixelRatio: { value: number };
    uPointSizeScale: { value: number };
    uColorCore: { value: THREE.Color };
    uColorShell: { value: THREE.Color };
    uColorAccent: { value: THREE.Color };
    uFakeBloomBoost: { value: number };
    uGlobalOpacity: { value: number };
  };

  constructor(
    profile: QualityProfile,
    initialTheme: SeasonalThemeId,
    initialVisual: ThemeVisualConfig,
    initialVisible = true
  ) {
    this.activeTheme = initialTheme;
    this.activeVisual = initialVisual;
    const count = profile.particleCount;

    const heartCloud = sampleHeartParticles({ count });
    this.shapes = {
      default: heartCloud,
      christmas: sampleChristmasTreeParticles({ count }),
      tet: sampleTetParticles(count),
      birthday: sampleBirthdayParticles(count),
      anniversary: sampleAnniversaryParticles(count),
      rose: sampleRoseParticles(count),
      sakura: sampleSakuraParticles(count),
      musicbox: sampleMusicBoxParticles(count),
    };

    const startCloud = this.shapes[initialTheme];
    this.fromPositions = new Float32Array(startCloud.positions);
    this.targetPositions = new Float32Array(startCloud.positions);
    this.fromLayers = new Float32Array(startCloud.layerTypes);
    this.targetLayers = new Float32Array(startCloud.layerTypes);

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.fromPositions, 3);
    this.targetPosAttr = new THREE.BufferAttribute(this.targetPositions, 3);
    this.layerFromAttr = new THREE.BufferAttribute(this.fromLayers, 1);
    this.layerToAttr = new THREE.BufferAttribute(this.targetLayers, 1);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('aTargetPosition', this.targetPosAttr);
    this.geometry.setAttribute('aScale', new THREE.BufferAttribute(startCloud.scales, 1));
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(startCloud.phases, 1));
    this.geometry.setAttribute('aLayerFrom', this.layerFromAttr);
    this.geometry.setAttribute('aLayerTo', this.layerToAttr);

    this.uniforms = {
      uTime: { value: 0 },
      uMorphProgress: { value: 0 },
      uHeartbeatStrength: { value: initialVisual.heartbeatStrength },
      uTapBurst: { value: 0 },
      uAudioBass: { value: 0 },
      uAudioMid: { value: 0 },
      uAttractPoint: { value: new THREE.Vector3(0, 0, 0) },
      uAttractStrength: { value: 0 },
      uDisperse: { value: 0 },
      uPixelRatio: { value: profile.effectiveDpr },
      uPointSizeScale: { value: profile.pointSizeScale },
      uColorCore: { value: new THREE.Color(initialVisual.colors.core) },
      uColorShell: { value: new THREE.Color(initialVisual.colors.shell) },
      uColorAccent: { value: new THREE.Color(initialVisual.colors.accent) },
      uFakeBloomBoost: { value: profile.fakeBloomBoost },
      uGlobalOpacity: { value: initialVisible ? 1 : 0 },
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.object = new THREE.Points(this.geometry, this.material);
    this.object.visible = initialVisible;
    this.object.frustumCulled = false;
  }

  private resolvePaletteForMode(
    theme: SeasonalThemeId,
    visual: ThemeVisualConfig
  ): { core: string; shell: string; accent: string } {
    if (this.colorMode === 'dark') {
      return visual.colors;
    }
    // Rich jewel-tone pigments so particles pop crisply against pastel daylight backgrounds
    const lightPalettes: Record<SeasonalThemeId, { core: string; shell: string; accent: string }> = {
      default: { core: '#9f1239', shell: '#e11d48', accent: '#d97706' },
      christmas: { core: '#065f46', shell: '#059669', accent: '#ca8a04' },
      tet: { core: '#b91c1c', shell: '#d97706', accent: '#ca8a04' },
      birthday: { core: '#be185d', shell: '#ea580c', accent: '#b45309' },
      anniversary: { core: '#be123c', shell: '#7e22ce', accent: '#b45309' },
      rose: { core: '#9f1239', shell: '#e11d48', accent: '#b45309' },
      sakura: { core: '#be185d', shell: '#db2777', accent: '#d97706' },
      musicbox: { core: '#0f766e', shell: '#b45309', accent: '#9333ea' },
    };
    return lightPalettes[theme];
  }

  public setColorMode(mode: 'dark' | 'light'): void {
    this.colorMode = mode;
    this.material.blending = mode === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.material.needsUpdate = true;

    const palette = this.resolvePaletteForMode(this.activeTheme, this.activeVisual);
    const nextCore = new THREE.Color(palette.core);
    const nextShell = new THREE.Color(palette.shell);
    const nextAccent = new THREE.Color(palette.accent);

    gsap.to(this.uniforms.uColorCore.value, { r: nextCore.r, g: nextCore.g, b: nextCore.b, duration: 0.7 });
    gsap.to(this.uniforms.uColorShell.value, { r: nextShell.r, g: nextShell.g, b: nextShell.b, duration: 0.7 });
    gsap.to(this.uniforms.uColorAccent.value, { r: nextAccent.r, g: nextAccent.g, b: nextAccent.b, duration: 0.7 });
  }

  public morphToTheme(
    nextTheme: SeasonalThemeId,
    visual: ThemeVisualConfig,
    onComplete?: () => void
  ): void {
    this.activeVisual = visual;
    const nextCloud = this.shapes[nextTheme];

    if (nextTheme !== this.activeTheme) {
      // Snap previously targeted state into "from" so rapid switches stay coherent
      this.fromPositions.set(this.targetPositions);
      this.fromLayers.set(this.targetLayers);
      this.posAttr.needsUpdate = true;
      this.layerFromAttr.needsUpdate = true;

      this.targetPositions.set(nextCloud.positions);
      this.targetLayers.set(nextCloud.layerTypes);
      this.targetPosAttr.needsUpdate = true;
      this.layerToAttr.needsUpdate = true;
      this.uniforms.uMorphProgress.value = 0;
    }

    const palette = this.resolvePaletteForMode(nextTheme, visual);
    const nextCore = new THREE.Color(palette.core);
    const nextShell = new THREE.Color(palette.shell);
    const nextAccent = new THREE.Color(palette.accent);

    if (this.morphTimeline) this.morphTimeline.kill();
    this.morphTimeline = gsap.timeline({ onComplete });

    if (nextTheme !== this.activeTheme) {
      this.morphTimeline.to(
        this.uniforms.uMorphProgress,
        { value: 1, duration: 2.05, ease: 'power2.inOut' },
        0
      );
    }

    this.morphTimeline.to(
      this.uniforms.uHeartbeatStrength,
      { value: visual.heartbeatStrength, duration: 1.4, ease: 'power2.out' },
      0
    );
    this.morphTimeline.to(
      this.uniforms.uColorCore.value,
      { r: nextCore.r, g: nextCore.g, b: nextCore.b, duration: 1.5 },
      0
    );
    this.morphTimeline.to(
      this.uniforms.uColorShell.value,
      { r: nextShell.r, g: nextShell.g, b: nextShell.b, duration: 1.5 },
      0
    );
    this.morphTimeline.to(
      this.uniforms.uColorAccent.value,
      { r: nextAccent.r, g: nextAccent.g, b: nextAccent.b, duration: 1.5 },
      0
    );

    this.activeTheme = nextTheme;
  }

  public triggerTapBurst(intensity = 0.85): void {
    if (this.burstTween) this.burstTween.kill();
    this.uniforms.uTapBurst.value = intensity;
    this.burstTween = gsap.to(this.uniforms.uTapBurst, {
      value: 0,
      duration: 0.95,
      ease: 'elastic.out(1, 0.45)',
    });
  }

  public setDisperse(targetAmount: number): void {
    if (this.disperseTween) this.disperseTween.kill();
    this.disperseTween = gsap.to(this.uniforms.uDisperse, {
      value: targetAmount,
      duration: 1.25,
      ease: 'power2.inOut',
    });
  }

  public setAttractTarget(point: THREE.Vector3 | null): void {
    if (point) {
      this.uniforms.uAttractPoint.value.copy(point);
    }
    if (this.attractTween) this.attractTween.kill();
    this.attractTween = gsap.to(this.uniforms.uAttractStrength, {
      value: point ? 1.0 : 0.0,
      duration: point ? 0.55 : 0.85,
      ease: point ? 'power2.out' : 'elastic.out(1, 0.55)',
    });
  }

  public setPixelRatio(dpr: number): void {
    this.uniforms.uPixelRatio.value = dpr;
  }

  public setFakeBloomBoost(boost: number): void {
    this.uniforms.uFakeBloomBoost.value = boost;
  }

  public setVisibilityOpacity(targetOpacity: number): void {
    this.opacityTween?.kill();
    if (targetOpacity > 0.01) {
      this.object.visible = true;
    }
    this.opacityTween = gsap.to(this.uniforms.uGlobalOpacity, {
      value: targetOpacity,
      duration: 0.75,
      ease: 'power2.inOut',
      onComplete: () => {
        if (targetOpacity <= 0.01) {
          this.object.visible = false;
        }
      },
    });
  }

  public setAudioEnergy(bass: number, mid: number): void {
    this.uniforms.uAudioBass.value = bass;
    this.uniforms.uAudioMid.value = mid;
  }

  public update(dt: number): void {
    this.uniforms.uTime.value += dt;
  }

  public dispose(): void {
    this.morphTimeline?.kill();
    this.disperseTween?.kill();
    this.burstTween?.kill();
    this.attractTween?.kill();
    this.opacityTween?.kill();
    this.geometry.dispose();
    this.material.dispose();
  }
}
