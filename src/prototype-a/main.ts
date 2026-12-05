import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { EffectComposer } from 'postprocessing';
import gsap from 'gsap';
import vertexShader from '../shared/shaders/particleMorph.vert.glsl?raw';
import fragmentShader from '../shared/shaders/particleGlow.frag.glsl?raw';
import { sampleHeartParticles } from '../shared/geometry/heartSampler';
import { sampleChristmasTreeParticles } from '../shared/geometry/treeSampler';
import {
  sampleAnniversaryParticles,
  sampleBirthdayParticles,
} from '../shared/geometry/seasonalSamplers';
import { createSeededRandom, type ParticleCloudData } from '../shared/geometry/mathUtils';
import { getBrowserDeviceHints, resolveQualityProfile } from '../shared/device/qualityTier';

type PrototypeShapeId = 'heart' | 'tree' | 'cake' | 'anniversary';

interface ShapePalette {
  core: string;
  shell: string;
  accent: string;
  heartbeatStrength: number;
  label: string;
}

const PALETTES: Record<PrototypeShapeId, ShapePalette> = {
  heart: {
    core: '#ff3366',
    shell: '#ff7aa8',
    accent: '#ffd6e7',
    heartbeatStrength: 1.0,
    label: '3D Lub-Dub Beating Particle Heart (GLSL dual-buffer morph)',
  },
  tree: {
    core: '#10b981',
    shell: '#34d399',
    accent: '#fde047',
    heartbeatStrength: 0.16,
    label: 'Spiral Christmas Pine Tree with golden garland & apex star',
  },
  cake: {
    core: '#fb7185',
    shell: '#f9a8d4',
    accent: '#fde68a',
    heartbeatStrength: 0.24,
    label: '3-Tier Birthday Cake with candles & starburst fireworks',
  },
  anniversary: {
    core: '#e11d48',
    shell: '#c084fc',
    accent: '#fef08a',
    heartbeatStrength: 0.72,
    label: 'Twin Interlocking Hearts with infinity orbital stardust',
  },
};

function createGalaxyRing(count: number): THREE.Points {
  const rand = createSeededRandom(998877);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const innerColor = new THREE.Color('#f472b6');
  const outerColor = new THREE.Color('#60a5fa');
  const temp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const radius = 3.2 + Math.pow(rand(), 0.7) * 5.6;
    const branch = i % 3;
    const angle = (branch / 3) * Math.PI * 2 + radius * 0.65 + (rand() - 0.5) * 0.55;
    positions[i3] = Math.cos(angle) * radius;
    positions[i3 + 1] = -2.45 + (rand() - 0.5) * 0.42;
    positions[i3 + 2] = Math.sin(angle) * radius;

    temp.copy(innerColor).lerp(outerColor, (radius - 3.2) / 5.6);
    colors[i3] = temp.r;
    colors[i3 + 1] = temp.g;
    colors[i3 + 2] = temp.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.045,
    vertexColors: true,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  return new THREE.Points(geometry, material);
}

function bootstrapPrototypeA(): void {
  const root = document.getElementById('canvas-root');
  if (!root) return;

  const profile = resolveQualityProfile(getBrowserDeviceHints());
  const statusEl = document.getElementById('status-line');
  const fpsEl = document.getElementById('stat-fps');
  const particlesEl = document.getElementById('stat-particles');
  const dprEl = document.getElementById('stat-dpr');
  const tierEl = document.getElementById('stat-tier');
  const bloomBtn = document.getElementById('btn-bloom') as HTMLButtonElement | null;

  if (particlesEl) particlesEl.textContent = profile.particleCount.toLocaleString('en-US');
  if (dprEl) dprEl.textContent = `${profile.effectiveDpr.toFixed(2)}x`;
  if (tierEl) tierEl.textContent = profile.tier.toUpperCase();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 80);
  camera.position.set(0, 0.65, 7.6);

  const renderer = new THREE.WebGLRenderer({
    antialias: !profile.isMobile,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(profile.effectiveDpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  root.appendChild(renderer.domElement);

  let bloomEnabled = profile.enableBloom;
  let composer: EffectComposer | null = null;
  let composerPromise: Promise<void> | null = null;
  const initComposer = () => {
    if (composer || composerPromise) return;
    composerPromise = import('postprocessing')
      .then(({ BloomEffect, EffectComposer, EffectPass, RenderPass }) => {
        const comp = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
        comp.addPass(new RenderPass(scene, camera));
        const bloomEffect = new BloomEffect({
          intensity: 0.95,
          luminanceThreshold: 0.28,
          luminanceSmoothing: 0.65,
          mipmapBlur: true,
          resolutionScale: profile.bloomResolutionScale,
        });
        comp.addPass(new EffectPass(camera, bloomEffect));
        comp.setSize(window.innerWidth, window.innerHeight);
        composer = comp;
      })
      .catch(() => {
        bloomEnabled = false;
        composer = null;
      });
  };
  if (bloomEnabled) {
    initComposer();
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.minDistance = 4.2;
  controls.maxDistance = 13.5;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.75;

  // Pre-sample all 4 shapes once at startup so GPU morphing has zero runtime allocation
  const shapes: Record<PrototypeShapeId, ParticleCloudData> = {
    heart: sampleHeartParticles({ count: profile.particleCount }),
    tree: sampleChristmasTreeParticles({ count: profile.particleCount }),
    cake: sampleBirthdayParticles(profile.particleCount),
    anniversary: sampleAnniversaryParticles(profile.particleCount),
  };

  let currentShape: PrototypeShapeId = 'heart';

  const geometry = new THREE.BufferGeometry();
  const fromPositions = new Float32Array(shapes.heart.positions);
  const targetPositions = new Float32Array(shapes.heart.positions);
  const fromLayers = new Float32Array(shapes.heart.layerTypes);
  const targetLayers = new Float32Array(shapes.heart.layerTypes);

  const posAttr = new THREE.BufferAttribute(fromPositions, 3);
  const targetPosAttr = new THREE.BufferAttribute(targetPositions, 3);
  const layerFromAttr = new THREE.BufferAttribute(fromLayers, 1);
  const layerToAttr = new THREE.BufferAttribute(targetLayers, 1);

  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('aTargetPosition', targetPosAttr);
  geometry.setAttribute('aScale', new THREE.BufferAttribute(shapes.heart.scales, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(shapes.heart.phases, 1));
  geometry.setAttribute('aLayerFrom', layerFromAttr);
  geometry.setAttribute('aLayerTo', layerToAttr);

  const initialPalette = PALETTES.heart;
  const uniforms = {
    uTime: { value: 0 },
    uMorphProgress: { value: 0 },
    uHeartbeatStrength: { value: initialPalette.heartbeatStrength },
    uTapBurst: { value: 0 },
    uAudioBass: { value: 0 },
    uAudioMid: { value: 0 },
    uAttractPoint: { value: new THREE.Vector3(0, 0, 0) },
    uAttractStrength: { value: 0 },
    uDisperse: { value: 0 },
    uPixelRatio: { value: profile.effectiveDpr },
    uPointSizeScale: { value: profile.pointSizeScale },
    uColorCore: { value: new THREE.Color(initialPalette.core) },
    uColorShell: { value: new THREE.Color(initialPalette.shell) },
    uColorAccent: { value: new THREE.Color(initialPalette.accent) },
    uFakeBloomBoost: { value: bloomEnabled ? 0.15 : 0.9 },
    uGlobalOpacity: { value: 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const mainPoints = new THREE.Points(geometry, material);
  scene.add(mainPoints);

  const galaxyRing = createGalaxyRing(profile.isMobile ? 1600 : 3200);
  scene.add(galaxyRing);

  let morphTween: gsap.core.Timeline | null = null;

  const morphTo = (nextShape: PrototypeShapeId): void => {
    if (nextShape === currentShape) return;

    // Bake the previously active target into "from" so chained rapid clicks stay smooth
    fromPositions.set(targetPositions);
    fromLayers.set(targetLayers);
    posAttr.needsUpdate = true;
    layerFromAttr.needsUpdate = true;

    targetPositions.set(shapes[nextShape].positions);
    targetLayers.set(shapes[nextShape].layerTypes);
    targetPosAttr.needsUpdate = true;
    layerToAttr.needsUpdate = true;

    uniforms.uMorphProgress.value = 0;
    const nextPalette = PALETTES[nextShape];
    const nextCore = new THREE.Color(nextPalette.core);
    const nextShell = new THREE.Color(nextPalette.shell);
    const nextAccent = new THREE.Color(nextPalette.accent);

    if (morphTween) morphTween.kill();
    morphTween = gsap.timeline();
    morphTween.to(uniforms.uMorphProgress, {
      value: 1,
      duration: 2.1,
      ease: 'power2.inOut',
    });
    morphTween.to(
      uniforms.uHeartbeatStrength,
      { value: nextPalette.heartbeatStrength, duration: 1.4, ease: 'power2.out' },
      0
    );
    morphTween.to(
      uniforms.uColorCore.value,
      { r: nextCore.r, g: nextCore.g, b: nextCore.b, duration: 1.6 },
      0
    );
    morphTween.to(
      uniforms.uColorShell.value,
      { r: nextShell.r, g: nextShell.g, b: nextShell.b, duration: 1.6 },
      0
    );
    morphTween.to(
      uniforms.uColorAccent.value,
      { r: nextAccent.r, g: nextAccent.g, b: nextAccent.b, duration: 1.6 },
      0
    );

    currentShape = nextShape;
    if (statusEl) statusEl.textContent = nextPalette.label;
  };

  if (statusEl) statusEl.textContent = initialPalette.label;

  const shapeButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.hud-controls button[data-shape]')
  );
  shapeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.shape as PrototypeShapeId | undefined;
      if (!target) return;
      shapeButtons.forEach((b) => b.classList.toggle('active', b === btn));
      morphTo(target);
    });
  });

  const updateBloomLabel = () => {
    if (!bloomBtn) return;
    bloomBtn.textContent = bloomEnabled ? 'Bloom: On' : 'Bloom: Off (Shader Glow)';
    uniforms.uFakeBloomBoost.value = bloomEnabled ? 0.15 : 0.9;
  };
  updateBloomLabel();

  bloomBtn?.addEventListener('click', () => {
    bloomEnabled = !bloomEnabled;
    if (bloomEnabled && !composer) {
      initComposer();
    }
    updateBloomLabel();
  });

  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer?.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  let rafId = 0;
  let lastTime = performance.now();
  let frameCounter = 0;
  let fpsWindowStart = lastTime;

  const renderLoop = (now: number) => {
    rafId = window.requestAnimationFrame(renderLoop);
    if (document.hidden) {
      lastTime = now;
      return;
    }

    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    uniforms.uTime.value += dt;

    galaxyRing.rotation.y += dt * 0.08;
    controls.update();

    if (bloomEnabled && composer) {
      composer.render(dt);
    } else {
      renderer.render(scene, camera);
    }

    frameCounter += 1;
    if (now - fpsWindowStart >= 500) {
      const fps = Math.round((frameCounter * 1000) / (now - fpsWindowStart));
      if (fpsEl) fpsEl.textContent = `${fps}`;
      frameCounter = 0;
      fpsWindowStart = now;
    }
  };

  rafId = window.requestAnimationFrame(renderLoop);

  window.addEventListener('beforeunload', () => {
    window.cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    controls.dispose();
    geometry.dispose();
    material.dispose();
    galaxyRing.geometry.dispose();
    (galaxyRing.material as THREE.Material).dispose();
    composer?.dispose();
    renderer.dispose();
  });
}

bootstrapPrototypeA();
