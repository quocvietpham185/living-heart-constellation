import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import gsap from 'gsap';
import type { AppPageId } from '../content/types';
import type { SeasonalThemeId } from '../shared/theme/themeResolver';

interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export class CameraChoreographer {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private activeTimeline: gsap.core.Timeline | null = null;

  constructor(camera: THREE.PerspectiveCamera, controls: OrbitControls) {
    this.camera = camera;
    this.controls = controls;
  }

  public getPreset(page: AppPageId, theme: SeasonalThemeId, isPortraitMobile: boolean): CameraPreset {
    const mobilePullback = isPortraitMobile ? 1.75 : 0;

    if (page === 'home') {
      if (theme === 'tet') {
        return {
          position: [0, 0.52, 8.15 + mobilePullback * 1.15],
          target: [0, -0.08, 0],
        };
      }
      if (theme === 'christmas') {
        return {
          position: [0, 0.92, 9.25 + mobilePullback],
          target: [0, 0.04, 0],
        };
      }
      return {
        position: [0, 1.05, 8.95 + mobilePullback],
        target: [0, 0.05, 0],
      };
    }

    if (page === 'timeline') {
      return {
        position: [-2.4, 1.0, 6.4 + mobilePullback * 0.5],
        target: [0.3, 0.1, 0],
      };
    }

    if (page === 'letters') {
      return {
        position: [1.9, 1.85, 6.9 + mobilePullback * 0.5],
        target: [-0.2, 0.25, 0],
      };
    }

    // gallery
    return {
      position: [0, -0.35, 8.9 + mobilePullback * 0.5],
      target: [0, 0, 0],
    };
  }

  public flyTo(page: AppPageId, theme: SeasonalThemeId, isPortraitMobile: boolean): void {
    const preset = this.getPreset(page, theme, isPortraitMobile);
    this.activeTimeline?.kill();
    this.activeTimeline = gsap.timeline();

    this.activeTimeline.to(
      this.camera.position,
      {
        x: preset.position[0],
        y: preset.position[1],
        z: preset.position[2],
        duration: 1.35,
        ease: 'power3.inOut',
      },
      0
    );

    this.activeTimeline.to(
      this.controls.target,
      {
        x: preset.target[0],
        y: preset.target[1],
        z: preset.target[2],
        duration: 1.35,
        ease: 'power3.inOut',
      },
      0
    );
  }

  public nudgeTowardPoint(point: THREE.Vector3): void {
    const dir = point.clone().normalize();
    const targetCam = dir.multiplyScalar(6.4);
    targetCam.y = THREE.MathUtils.clamp(point.y + 0.35, -1.2, 2.8);

    this.activeTimeline?.kill();
    this.activeTimeline = gsap.timeline();
    this.activeTimeline.to(
      this.camera.position,
      {
        x: targetCam.x,
        y: targetCam.y,
        z: targetCam.z,
        duration: 0.9,
        ease: 'power2.out',
      },
      0
    );
  }

  public dispose(): void {
    this.activeTimeline?.kill();
  }
}
