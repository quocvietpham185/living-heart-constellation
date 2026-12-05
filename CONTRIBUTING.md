# Contributing to Living Heart Constellation

Thank you for helping make this open-source 3D gift universe smoother, prettier, and easier for everyone to customize!

## Important Privacy & Template Rule
If you are customizing this project as a **personal gift for your partner or friend**, please click **"Use this template"** on GitHub instead of opening a Pull Request with your personal names, photos, voice notes, or love letters.

## Local Development

```bash
npm ci
npm run dev       # Starts Vite at http://localhost:5173
npm test          # Runs Vitest unit suites
npm run build     # Runs tsc --noEmit + Vite production build
npm run validate-content
```

## Great Areas for Contributions
- **New 3D Seasonal Shapes:** Write a pure particle sampler matching `ParticleCloudData` (`src/shared/geometry/`) or a handcrafted 3D diorama like `TetDiorama.ts`.
- **Additional Languages:** Add a locale file in `src/shared/i18n/` and register it in `I18nContext.tsx`.
- **Shader & Mobile FPS Improvements:** Optimize fill-rate or add quality presets in `src/shared/device/qualityTier.ts` with accompanying unit tests.
- **Interactive Celebration Features:** e.g., Birthday candle tap/blowout detection, snow-shake interactions, or additional Canvas GIF overlays in `AnimatedMemoryFrame.tsx`.

## Pull Request Checklist
1. Keep UI strings inside `src/shared/i18n/` (avoid hardcoding text in components or 3D meshes).
2. Ensure `npm run validate-content`, `npm test`, and `npm run build` all pass with exit code `0`.
3. Never commit files inside `public/media/` or real private keys/secrets.
