import { createSeededRandom } from '../shared/geometry/mathUtils';
import type { ArtworkTheme, MemoryItem } from './types';

interface PalettePreset {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  glow: string;
  accent: string;
  silhouette: string;
}

const ARTWORK_PALETTES: Record<ArtworkTheme, PalettePreset> = {
  starlight: {
    skyTop: '#070b24',
    skyMid: '#1b1749',
    skyBottom: '#3c255e',
    glow: '#f9a8d4',
    accent: '#fef08a',
    silhouette: '#09091a',
  },
  sunset: {
    skyTop: '#24143c',
    skyMid: '#be4b6d',
    skyBottom: '#f7a072',
    glow: '#ffe6a7',
    accent: '#ffd1dc',
    silhouette: '#1c1026',
  },
  winter: {
    skyTop: '#061a26',
    skyMid: '#133e4c',
    skyBottom: '#2d6a6c',
    glow: '#fde047',
    accent: '#e0f2fe',
    silhouette: '#071820',
  },
  lantern: {
    skyTop: '#16091e',
    skyMid: '#4c1632',
    skyBottom: '#9a3412',
    glow: '#fbbf24',
    accent: '#fed7aa',
    silhouette: '#120713',
  },
  cafe: {
    skyTop: '#1c1210',
    skyMid: '#4a2b20',
    skyBottom: '#8c5334',
    glow: '#fcd34d',
    accent: '#fde68a',
    silhouette: '#160d0a',
  },
  beach: {
    skyTop: '#0d2542',
    skyMid: '#246a8e',
    skyBottom: '#65b7c8',
    glow: '#fef3c7',
    accent: '#bae6fd',
    silhouette: '#0a1e30',
  },
  rain: {
    skyTop: '#0b132b',
    skyMid: '#1c2541',
    skyBottom: '#3a506b',
    glow: '#93c5fd',
    accent: '#e2e8f0',
    silhouette: '#080e1d',
  },
  fireworks: {
    skyTop: '#070417',
    skyMid: '#1f0d3b',
    skyBottom: '#4c1d59',
    glow: '#f472b6',
    accent: '#fde047',
    silhouette: '#090414',
  },
  cinema: {
    skyTop: '#120612',
    skyMid: '#3a112c',
    skyBottom: '#7a2048',
    glow: '#fda4af',
    accent: '#fef08a',
    silhouette: '#0e050d',
  },
  blossom: {
    skyTop: '#2b1530',
    skyMid: '#8a3764',
    skyBottom: '#f2a2b8',
    glow: '#fff1f2',
    accent: '#fbcfe8',
    silhouette: '#271226',
  },
};

const dataUrlCache = new Map<string, string>();

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Generates an atmospheric illustrated artwork canvas for demo memories when
 * `memory.imageUrl` is null. Also used to texture 3D Christmas Polaroid frames
 * with zero broken images and tiny memory footprint.
 */
export function drawMemoryArtworkToCanvas(
  canvas: HTMLCanvasElement,
  memory: MemoryItem,
  includePolaroidFrame: boolean
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const palette = ARTWORK_PALETTES[memory.artworkTheme] ?? ARTWORK_PALETTES.starlight;
  const rand = createSeededRandom(hashString(memory.id));

  ctx.clearRect(0, 0, w, h);

  let photoX = 0;
  let photoY = 0;
  let photoW = w;
  let photoH = h;

  if (includePolaroidFrame) {
    // Classic warm cream Polaroid paper card
    ctx.fillStyle = '#faf6f0';
    ctx.fillRect(0, 0, w, h);

    // Subtle paper grain border
    ctx.strokeStyle = 'rgba(180, 155, 130, 0.35)';
    ctx.lineWidth = Math.max(2, w * 0.008);
    ctx.strokeRect(2, 2, w - 4, h - 4);

    photoX = Math.round(w * 0.075);
    photoY = Math.round(h * 0.07);
    photoW = Math.round(w * 0.85);
    photoH = Math.round(h * 0.69);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(photoX, photoY, photoW, photoH);
  ctx.clip();

  // Rich atmospheric gradient backdrop
  const grad = ctx.createLinearGradient(photoX, photoY, photoX, photoY + photoH);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.55, palette.skyMid);
  grad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(photoX, photoY, photoW, photoH);

  // Soft celestial moon / sun / warm bokeh orb
  const orbX = photoX + photoW * (0.28 + rand() * 0.44);
  const orbY = photoY + photoH * (0.24 + rand() * 0.24);
  const orbR = photoW * 0.14;
  const orbGlow = ctx.createRadialGradient(orbX, orbY, orbR * 0.1, orbX, orbY, orbR * 2.5);
  orbGlow.addColorStop(0, palette.glow);
  orbGlow.addColorStop(0.4, `${palette.glow}66`);
  orbGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orbGlow;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbR * 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbR * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Twinkling stardust / lanterns / snow / petals depending on theme
  const particleCount = memory.artworkTheme === 'rain' ? 42 : 55;
  for (let i = 0; i < particleCount; i++) {
    const px = photoX + rand() * photoW;
    const py = photoY + rand() * photoH * 0.85;
    const pr = 1 + rand() * (memory.artworkTheme === 'lantern' ? 4.5 : 2.6);

    if (memory.artworkTheme === 'rain') {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 6, py + 18);
      ctx.stroke();
    } else if (memory.artworkTheme === 'fireworks' && i < 18) {
      const angle = (i / 18) * Math.PI * 2;
      const len = photoW * (0.08 + rand() * 0.1);
      ctx.strokeStyle = i % 2 === 0 ? palette.accent : palette.glow;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(orbX, orbY);
      ctx.lineTo(orbX + Math.cos(angle) * len, orbY + Math.sin(angle) * len);
      ctx.stroke();
    } else {
      ctx.fillStyle = i % 3 === 0 ? palette.accent : 'rgba(255,255,255,0.82)';
      ctx.globalAlpha = 0.35 + rand() * 0.65;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Rolling dreamy hills / horizon silhouette
  ctx.fillStyle = palette.silhouette;
  ctx.beginPath();
  ctx.moveTo(photoX, photoY + photoH);
  ctx.lineTo(photoX, photoY + photoH * 0.78);
  ctx.quadraticCurveTo(
    photoX + photoW * 0.3,
    photoY + photoH * 0.68,
    photoX + photoW * 0.56,
    photoY + photoH * 0.79
  );
  ctx.quadraticCurveTo(
    photoX + photoW * 0.82,
    photoY + photoH * 0.88,
    photoX + photoW,
    photoY + photoH * 0.74
  );
  ctx.lineTo(photoX + photoW, photoY + photoH);
  ctx.closePath();
  ctx.fill();

  // Tiny glowing couple heart emblem on the horizon
  const heartX = photoX + photoW * 0.5;
  const heartY = photoY + photoH * 0.66;
  ctx.fillStyle = palette.glow;
  ctx.font = `${Math.round(photoW * 0.08)}px serif`;
  ctx.textAlign = 'center';
  ctx.fillText('♥', heartX, heartY);

  ctx.restore();

  if (includePolaroidFrame) {
    // Handwritten-style Polaroid footer caption & date
    ctx.fillStyle = '#2d242c';
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(w * 0.052)}px "Cormorant Garamond", Georgia, serif`;
    const clippedTitle =
      memory.title.length > 26 ? `${memory.title.slice(0, 25)}…` : memory.title;
    ctx.fillText(clippedTitle, w / 2, h * 0.855);

    ctx.fillStyle = '#8b6f7b';
    ctx.font = `500 ${Math.round(w * 0.036)}px system-ui, sans-serif`;
    ctx.fillText(memory.date, w / 2, h * 0.93);
  }
}

export function getMemoryPreviewSrc(memory: MemoryItem): string {
  if (memory.imageUrl) return memory.imageUrl;
  const key = `preview:${memory.id}`;
  const cached = dataUrlCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  drawMemoryArtworkToCanvas(canvas, memory, false);
  const url = canvas.toDataURL('image/webp', 0.86);
  dataUrlCache.set(key, url);
  return url;
}
