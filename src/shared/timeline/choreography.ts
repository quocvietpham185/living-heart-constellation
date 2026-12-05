import type { ArtworkTheme } from '../../content/types';

export type SlideAxisDirection = 'from-left' | 'from-right' | 'from-bottom' | 'from-top';

export interface ChapterMotionSpec {
  textDirection: SlideAxisDirection;
  photoDirection: SlideAxisDirection;
  textOffset: { x: number; y: number };
  photoOffset: { x: number; y: number };
  /** Delay in seconds after text starts sliding before the living photo reveals */
  photoDelaySeconds: number;
  gifEffectLabel: string;
}

const DIRECTION_CYCLE: Array<{
  text: SlideAxisDirection;
  photo: SlideAxisDirection;
}> = [
  { text: 'from-left', photo: 'from-right' },
  { text: 'from-bottom', photo: 'from-top' },
  { text: 'from-right', photo: 'from-left' },
  { text: 'from-top', photo: 'from-bottom' },
];

const DEFAULT_GIF_EFFECT_LABELS: Record<ArtworkTheme, string> = {
  cafe: 'Warm rising coffee steam',
  rain: 'Gentle rain & window shimmer',
  sunset: 'Golden-hour bokeh drift',
  cinema: 'Vintage cinema projector glow',
  lantern: 'Floating warm sky lanterns',
  starlight: 'Shooting stars & stardust',
  winter: 'Soft falling winter snow',
  fireworks: 'Celebration firework bursts',
  blossom: 'Drifting spring petals',
  beach: 'Sunlit ocean sparkle',
};

function directionToOffset(dir: SlideAxisDirection, distance = 68): { x: number; y: number } {
  switch (dir) {
    case 'from-left':
      return { x: -distance, y: 0 };
    case 'from-right':
      return { x: distance, y: 0 };
    case 'from-bottom':
      return { x: 0, y: distance };
    case 'from-top':
      return { x: 0, y: -distance };
  }
}

export function getChapterMotionSpec(
  chapterIndex: number,
  artworkTheme: ArtworkTheme,
  localizedEffects?: Record<ArtworkTheme, string>
): ChapterMotionSpec {
  const safeIdx =
    ((chapterIndex % DIRECTION_CYCLE.length) + DIRECTION_CYCLE.length) % DIRECTION_CYCLE.length;
  const pair = DIRECTION_CYCLE[safeIdx];
  const effectMap = localizedEffects ?? DEFAULT_GIF_EFFECT_LABELS;

  return {
    textDirection: pair.text,
    photoDirection: pair.photo,
    textOffset: directionToOffset(pair.text, 64),
    photoOffset: directionToOffset(pair.photo, 78),
    photoDelaySeconds: 0.46,
    gifEffectLabel: effectMap[artworkTheme] ?? DEFAULT_GIF_EFFECT_LABELS.starlight,
  };
}
