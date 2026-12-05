import * as THREE from 'three';
import gsap from 'gsap';
import { computePolaroidAnchors } from '../shared/geometry/treeSampler';
import { createSeededRandom } from '../shared/geometry/mathUtils';
import { drawMemoryArtworkToCanvas } from '../content/placeholderArtwork';
import type { MemoryItem } from '../content/types';

interface HangingPolaroid {
  memory: MemoryItem;
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  baseRotationZ: number;
  swayPhase: number;
  texture: THREE.Texture;
  materials: THREE.Material[];
}

interface SnowFlakeState {
  x: number;
  y: number;
  z: number;
  speed: number;
  swayFreq: number;
  swayAmp: number;
  scale: number;
  phase: number;
}

/**
 * Manages Christmas-mode 3D enhancements:
 * 1. Hanging Polaroid memory frames distributed cleanly around the Christmas tree cone
 *    with invisible hit-proxy spheres for effortless mobile tapping.
 * 2. InstancedMesh snowfall (single draw call).
 * 3. Warm golden star beacon perched at the apex.
 */
export class ChristmasOrnaments {
  public readonly group = new THREE.Group();
  public readonly hitProxies: THREE.Object3D[] = [];

  private readonly polaroids: HangingPolaroid[] = [];
  private readonly sharedGeometries: THREE.BufferGeometry[] = [];
  private readonly sharedMaterials: THREE.Material[] = [];
  private readonly snowMesh: THREE.InstancedMesh;
  private readonly snowStates: SnowFlakeState[] = [];
  private readonly snowDummy = new THREE.Object3D();
  private readonly topperMesh: THREE.Mesh;
  private readonly textureLoader = new THREE.TextureLoader();

  private visibleState = false;
  private showTimeline: gsap.core.Timeline | null = null;

  constructor(memories: MemoryItem[], snowCount: number) {
    this.group.visible = false;

    const cardGeo = new THREE.PlaneGeometry(0.56, 0.68);
    const backGeo = new THREE.PlaneGeometry(0.59, 0.71);
    const stringGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.18, 6);
    const hitGeo = new THREE.SphereGeometry(0.42, 8, 8);
    this.sharedGeometries.push(cardGeo, backGeo, stringGeo, hitGeo);

    const backMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const stringMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.sharedMaterials.push(backMat, stringMat, hitMat);

    const anchors = computePolaroidAnchors(memories.length);

    memories.forEach((memory, idx) => {
      const anchor = anchors[idx];
      if (!anchor) return;

      const holder = new THREE.Group();
      holder.position.set(anchor.position[0], anchor.position[1], anchor.position[2]);
      holder.rotation.y = anchor.rotationY;
      holder.rotation.z = anchor.tiltZ;
      holder.scale.setScalar(0.001);

      // Build lightweight Canvas Polaroid texture immediately (zero layout flash / zero 404)
      const canvas = document.createElement('canvas');
      canvas.width = 384;
      canvas.height = 468;
      drawMemoryArtworkToCanvas(canvas, memory, true);
      const canvasTexture = new THREE.CanvasTexture(canvas);
      canvasTexture.colorSpace = THREE.SRGBColorSpace;
      canvasTexture.needsUpdate = true;

      const cardMat = new THREE.MeshBasicMaterial({
        map: canvasTexture,
        side: THREE.FrontSide,
      });

      // If user supplied a real thumbnail or image URL, swap it onto the Polaroid photo area cleanly
      const customImageUrl = memory.thumbnailUrl ?? memory.imageUrl;
      if (customImageUrl) {
        this.loadCustomPolaroidTexture(customImageUrl, canvas, canvasTexture);
      }

      const cardMesh = new THREE.Mesh(cardGeo, cardMat);
      cardMesh.position.z = 0.008;
      holder.add(cardMesh);

      const backMesh = new THREE.Mesh(backGeo, backMat);
      backMesh.position.z = -0.004;
      holder.add(backMesh);

      const stringMesh = new THREE.Mesh(stringGeo, stringMat);
      stringMesh.position.y = 0.42;
      holder.add(stringMesh);

      const hitProxy = new THREE.Mesh(hitGeo, hitMat);
      hitProxy.userData = {
        hitKind: 'polaroid',
        memoryId: memory.id,
        worldTitle: memory.title,
      };
      holder.add(hitProxy);

      this.group.add(holder);
      this.hitProxies.push(hitProxy);
      this.polaroids.push({
        memory,
        group: holder,
        hitProxy,
        baseRotationZ: anchor.tiltZ,
        swayPhase: idx * 0.9,
        texture: canvasTexture,
        materials: [cardMat],
      });
    });

    // Warm star topper halo above tree peak
    const topperGeo = new THREE.OctahedronGeometry(0.18, 0);
    const topperMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.9,
    });
    this.sharedGeometries.push(topperGeo);
    this.sharedMaterials.push(topperMat);
    this.topperMesh = new THREE.Mesh(topperGeo, topperMat);
    this.topperMesh.position.set(0, 2.53, 0);
    this.topperMesh.scale.setScalar(0.001);
    this.group.add(this.topperMesh);

    // InstancedMesh Snowfall — 1 draw call for hundreds of snowflakes
    const snowGeo = new THREE.IcosahedronGeometry(0.028, 0);
    const snowMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sharedGeometries.push(snowGeo);
    this.sharedMaterials.push(snowMat);

    this.snowMesh = new THREE.InstancedMesh(snowGeo, snowMat, Math.max(1, snowCount));
    const rand = createSeededRandom(12252025);
    for (let i = 0; i < snowCount; i++) {
      this.snowStates.push({
        x: (rand() - 0.5) * 11.5,
        y: (rand() - 0.5) * 9.0,
        z: (rand() - 0.5) * 11.5,
        speed: 0.45 + rand() * 0.75,
        swayFreq: 0.7 + rand() * 1.2,
        swayAmp: 0.18 + rand() * 0.35,
        scale: 0.55 + rand() * 1.15,
        phase: rand() * Math.PI * 2,
      });
    }
    this.group.add(this.snowMesh);
  }

  private loadCustomPolaroidTexture(
    url: string,
    canvas: HTMLCanvasElement,
    texture: THREE.CanvasTexture
  ): void {
    this.textureLoader.load(
      url,
      (loaded) => {
        const img = loaded.image as CanvasImageSource | undefined;
        const ctx = canvas.getContext('2d');
        if (img && ctx) {
          const photoX = Math.round(canvas.width * 0.075);
          const photoY = Math.round(canvas.height * 0.07);
          const photoW = Math.round(canvas.width * 0.85);
          const photoH = Math.round(canvas.height * 0.69);
          ctx.drawImage(img, photoX, photoY, photoW, photoH);
          texture.needsUpdate = true;
        }
        loaded.dispose();
      },
      undefined,
      () => {
        // Keep stylized placeholder artwork intact if image path isn't present yet
      }
    );
  }

  public setVisible(show: boolean): void {
    if (show === this.visibleState) return;
    this.visibleState = show;

    if (this.showTimeline) this.showTimeline.kill();

    if (show) {
      this.group.visible = true;
      this.showTimeline = gsap.timeline();
      this.showTimeline.to(
        this.topperMesh.scale,
        { x: 1, y: 1, z: 1, duration: 0.9, ease: 'back.out(1.8)' },
        0.55
      );
      this.polaroids.forEach((p, idx) => {
        this.showTimeline!.to(
          p.group.scale,
          { x: 1, y: 1, z: 1, duration: 0.72, ease: 'back.out(1.6)' },
          0.75 + idx * 0.065
        );
      });
    } else {
      this.showTimeline = gsap.timeline({
        onComplete: () => {
          if (!this.visibleState) {
            this.group.visible = false;
          }
        },
      });
      this.showTimeline.to(
        this.topperMesh.scale,
        { x: 0.001, y: 0.001, z: 0.001, duration: 0.35, ease: 'power2.in' },
        0
      );
      this.polaroids.forEach((p) => {
        this.showTimeline!.to(
          p.group.scale,
          { x: 0.001, y: 0.001, z: 0.001, duration: 0.4, ease: 'power2.in' },
          0
        );
      });
    }
  }

  public getPolaroidWorldPosition(memoryId: string): THREE.Vector3 | null {
    const found = this.polaroids.find((p) => p.memory.id === memoryId);
    if (!found) return null;
    const out = new THREE.Vector3();
    found.group.getWorldPosition(out);
    return out;
  }

  public update(dt: number, elapsed: number): void {
    if (!this.group.visible) return;

    // Gentle organic hanging sway for Polaroid ornaments
    for (const p of this.polaroids) {
      p.group.rotation.z = p.baseRotationZ + Math.sin(elapsed * 1.45 + p.swayPhase) * 0.055;
    }

    this.topperMesh.rotation.y += dt * 1.25;
    this.topperMesh.rotation.x = Math.sin(elapsed * 1.8) * 0.2;

    // Update instanced snowfall positions
    for (let i = 0; i < this.snowStates.length; i++) {
      const flake = this.snowStates[i];
      flake.y -= flake.speed * dt;
      if (flake.y < -4.2) {
        flake.y = 4.6;
      }
      const x = flake.x + Math.sin(elapsed * flake.swayFreq + flake.phase) * flake.swayAmp;
      const z = flake.z + Math.cos(elapsed * flake.swayFreq * 0.8 + flake.phase) * flake.swayAmp;

      this.snowDummy.position.set(x, flake.y, z);
      this.snowDummy.scale.setScalar(flake.scale);
      this.snowDummy.updateMatrix();
      this.snowMesh.setMatrixAt(i, this.snowDummy.matrix);
    }
    this.snowMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.showTimeline?.kill();
    for (const p of this.polaroids) {
      p.texture.dispose();
      p.materials.forEach((m) => m.dispose());
    }
    this.sharedGeometries.forEach((g) => g.dispose());
    this.sharedMaterials.forEach((m) => m.dispose());
    this.snowMesh.dispose();
  }
}
