import React, { useEffect, useRef } from 'react';
import { Expand, Sparkles } from 'lucide-react';
import type { ArtworkTheme, MemoryItem } from '../content/types';
import { getMemoryPreviewSrc } from '../content/placeholderArtwork';

interface AnimatedMemoryFrameProps {
  memory: MemoryItem;
  effectLabel: string;
  onExpand: () => void;
}

interface OverlaySprite {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  angle: number;
  spin: number;
  life: number;
}

function createInitialSprites(theme: ArtworkTheme, w: number, h: number): OverlaySprite[] {
  const count = theme === 'rain' ? 38 : theme === 'fireworks' ? 32 : 26;
  const list: OverlaySprite[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.4,
      vy: 0.4 + Math.random() * 1.1,
      size: 2 + Math.random() * 4.5,
      alpha: 0.35 + Math.random() * 0.55,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.04,
      life: Math.random(),
    });
  }
  return list;
}

/**
 * Living Polaroid / GIF-Style Memory Frame:
 * - Plays real looping muted video/GIF natively when `memory.videoUrl` or an animated `.gif`/`.webp` is provided.
 * - Layers a lightweight 2D Canvas atmospheric motion effect tailored to each memory theme
 *   (falling rain, sakura petals, drifting lanterns, snow, coffee steam, shooting stars, fireworks, film flicker)
 *   plus slow Ken Burns breathing zoom so even static photos feel alive like a GIF.
 */
export const AnimatedMemoryFrame: React.FC<AnimatedMemoryFrameProps> = ({
  memory,
  effectLabel,
  onExpand,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewSrc = getMemoryPreviewSrc(memory);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 480;
    const h = 360;
    canvas.width = w;
    canvas.height = h;

    const sprites = createInitialSprites(memory.artworkTheme, w, h);
    let rafId = 0;
    let t = 0;

    const draw = () => {
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) return;
      t += 0.016;
      ctx.clearRect(0, 0, w, h);

      const theme = memory.artworkTheme;

      if (theme === 'cinema') {
        // Warm vintage film vignette flicker & floating dust motes
        const flicker = 0.03 + 0.025 * Math.sin(t * 17.0);
        ctx.fillStyle = `rgba(255, 224, 178, ${flicker})`;
        ctx.fillRect(0, 0, w, h);
      }

      for (const s of sprites) {
        if (theme === 'rain') {
          s.x -= 1.35;
          s.y += 5.4 + s.vy * 2.2;
          if (s.y > h + 20) {
            s.y = -20;
            s.x = Math.random() * (w + 80);
          }
          ctx.strokeStyle = `rgba(219, 234, 254, ${s.alpha * 0.7})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - 5, s.y + 18);
          ctx.stroke();
        } else if (theme === 'lantern') {
          s.y -= 0.45 + s.vy * 0.45;
          s.x += Math.sin(t * 1.4 + s.angle) * 0.35;
          if (s.y < -20) {
            s.y = h + 16;
            s.x = Math.random() * w;
          }
          const glow = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.size * 3.2);
          glow.addColorStop(0, `rgba(254, 240, 138, ${s.alpha})`);
          glow.addColorStop(0.5, `rgba(251, 146, 60, ${s.alpha * 0.45})`);
          glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme === 'cafe') {
          // Soft curling warm coffee steam wisps rising from the lower center
          s.y -= 0.65 + s.vy * 0.35;
          s.x += Math.sin(t * 1.8 + s.angle) * 0.65;
          s.life += 0.006;
          if (s.y < h * 0.12 || s.life > 1) {
            s.y = h * (0.72 + Math.random() * 0.25);
            s.x = w * (0.28 + Math.random() * 0.44);
            s.life = 0;
          }
          const steamAlpha = Math.sin(s.life * Math.PI) * 0.26;
          ctx.fillStyle = `rgba(255, 247, 237, ${steamAlpha})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 3.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme === 'blossom') {
          s.y += 0.75 + s.vy * 0.55;
          s.x += Math.sin(t * 1.6 + s.angle) * 0.9 + 0.35;
          s.angle += s.spin;
          if (s.y > h + 14) {
            s.y = -12;
            s.x = Math.random() * w;
          }
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.angle);
          ctx.fillStyle = `rgba(251, 207, 232, ${s.alpha})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, s.size * 1.35, s.size * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (theme === 'fireworks') {
          s.life += 0.012;
          if (s.life > 1) {
            s.life = 0;
            s.angle = Math.random() * Math.PI * 2;
            s.x = w * (0.24 + (Math.floor(Math.random() * 3) * 0.26));
            s.y = h * (0.22 + Math.random() * 0.28);
          }
          const radius = s.life * 68;
          const px = s.x + Math.cos(s.angle) * radius;
          const py = s.y + Math.sin(s.angle) * radius + s.life * s.life * 18;
          const a = Math.max(0, 1 - s.life);
          ctx.fillStyle = s.size > 4 ? `rgba(253, 224, 71, ${a})` : `rgba(244, 114, 182, ${a})`;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme === 'winter') {
          s.y += 0.55 + s.vy * 0.65;
          s.x += Math.sin(t * 1.5 + s.angle) * 0.6;
          if (s.y > h + 10) {
            s.y = -10;
            s.x = Math.random() * w;
          }
          ctx.fillStyle = `rgba(240, 249, 255, ${s.alpha})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // starlight / sunset / beach / cinema drifting golden bokeh & sparkles
          s.y -= 0.22 + s.vy * 0.18;
          s.x += Math.sin(t * 1.1 + s.angle) * 0.3;
          if (s.y < -12) {
            s.y = h + 12;
            s.x = Math.random() * w;
          }
          const pulse = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.2 + s.angle));
          ctx.fillStyle =
            theme === 'sunset' || theme === 'beach'
              ? `rgba(254, 243, 199, ${s.alpha * pulse})`
              : `rgba(255, 241, 242, ${s.alpha * pulse})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 0.68, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Shooting star streak periodically for starlight memories
      if (theme === 'starlight') {
        const cycle = (t * 0.45) % 1;
        if (cycle < 0.28) {
          const p = cycle / 0.28;
          const sx = w * 0.82 - p * 220;
          const sy = h * 0.14 + p * 95;
          const grad = ctx.createLinearGradient(sx, sy, sx + 48, sy - 20);
          grad.addColorStop(0, 'rgba(255,255,255,0.92)');
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 48, sy - 20);
          ctx.stroke();
        }
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [memory.artworkTheme, memory.id]);

  return (
    <div className="animate-gentle-float relative mx-auto w-full max-w-[390px]">
      <div className="overflow-hidden rounded-[26px] border border-amber-100/25 bg-[#faf6f0] p-2.5 pb-4 text-[#2d242c] shadow-[0_24px_70px_rgba(0,0,0,0.6)] sm:p-3.5 sm:pb-5">
        <div
          onClick={onExpand}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onExpand();
            }
          }}
          className="group relative aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-2xl bg-[#090512]"
          aria-label={`Phóng to kỷ niệm ${memory.title}`}
        >
          {memory.videoUrl ? (
            <video
              src={memory.videoUrl}
              poster={previewSrc}
              autoPlay
              loop
              muted
              playsInline
              className="h-full w-full object-cover"
            />
          ) : (
            <img
              src={previewSrc}
              alt={memory.title}
              className="animate-ken-burns h-full w-full object-cover"
            />
          )}

          {/* Living GIF-style particle / atmosphere overlay */}
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />

          {/* Floating effect pill & expand icon */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/50 px-2.5 py-1 text-[10px] font-medium text-amber-100 backdrop-blur-md">
            <Sparkles className="h-3 w-3 text-amber-300" />
            <span>{effectLabel}</span>
          </div>

          <span className="absolute right-2.5 bottom-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white opacity-85 backdrop-blur-md transition-transform group-hover:scale-110">
            <Expand className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-2 px-1">
          <p className="font-serif-display truncate text-xl font-bold text-[#2b1f2a]">
            {memory.title}
          </p>
          <span className="shrink-0 text-[11px] font-semibold text-[#7d5e6c]">
            {memory.date}
          </span>
        </div>
      </div>
    </div>
  );
};
