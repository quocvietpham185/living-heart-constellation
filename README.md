<p align="right">
  <strong>English</strong> | <a href="./README.vi.md">Tiếng Việt</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/hero-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./docs/assets/hero-light.svg">
    <img alt="Living Heart Constellation — Interactive 3D Gift Universe" src="./docs/assets/hero-dark.svg" width="880">
  </picture>
</p>

<h1 align="center">Living Heart Constellation</h1>

<p align="center">
  <strong>An open-source 3D WebGL gift universe built with Three.js, custom GLSL shaders, React, and a built-in No-Code Browser Studio.</strong><br>
  Beating 3D particle heart, Polaroid Christmas tree, sculptural Lunar Tết bonsai, choreographed memory chapters, sealed time-capsule letters, and mobile-first 60 FPS optimization.
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-f43f5e?style=flat-square" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/Three.js-0.187-10b981?style=flat-square" alt="Three.js">
  <img src="https://img.shields.io/badge/React-19-38bdf8?style=flat-square" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-Strict-6366f1?style=flat-square" alt="TypeScript">
  <img src="https://img.shields.io/badge/Mobile-60%20FPS%20Adaptive-fbbf24?style=flat-square" alt="Mobile Adaptive">
</p>

---

## Why This Project Exists

Viral 3D heart & holiday repositories on GitHub often share the same bottlenecks:
1. **Unoptimized mobile WebGL** (uncapped 3× retina `devicePixelRatio` + heavy bloom drains batteries and crashes iOS Safari).
2. **One-holiday lifespan** (dead after December 25 or February 14).
3. **Painful customization for non-coders** (editing nested JS files breaks syntax or forces personal secrets into public forks).

**Living Heart Constellation** solves all three:
- **No-Code Browser Studio (`/studio`)**: Customize names, themes, photos (auto-resized in-browser to WebP + `512px` Polaroid thumbnails), letters, and Tết wishes—then share instantly via **serverless compressed URL (`#gift=...`) + printable QR Gift Card**, or download a ready-to-deploy `.zip` pack.
- **Year-Round Multi-Occasion Engine**: Auto-switches by calendar date or URL override (`?theme=default`, `christmas`, `tet`, `birthday`, `anniversary`).
- **True Sculptural Tết Diorama**: Unlike glowing neon dots, Lunar Tết mode dissolves particles and unveils a tactile 3D Golden Mai bonsai with curved branches, 5-petal flowers, silk lanterns, Bánh Chưng, Câu Đối couplets, and 8 interactive Red Lì Xì envelopes.
- **Full Light & Dark Modes**: Both the DOM UI and 3D WebGL shaders/materials adapt seamlessly (`AdditiveBlending` on midnight skies, jewel-tone `NormalBlending` on pastel daylight skies).

---

## 1-Click Deploy (Own Your Gift Site in 60 Seconds)

> **Important for gift creators:** Click **"Use this template"** on GitHub (instead of **Fork**) so your personal repository starts with a clean history and never opens accidental Pull Requests upstream.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fquocvietpham185%2Fliving-heart-constellation)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/quocvietpham185/living-heart-constellation)
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/quocvietpham185/living-heart-constellation)

GitHub Pages is also pre-configured in [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) — enable **Settings → Pages → GitHub Actions** and push.

---

## Core Experiences

| Route / Mode | Experience Highlights |
| :--- | :--- |
| **`/` · Living Core (`?theme=default`)** | Parametric 3D heart with dual-phase *Lub-Dub* GLSL heartbeat, 5x rapid-tap pulse Easter Egg, long-press magnetic stardust gathering, and 3 sculpted 3D keepsake portals (`Astrolabe`, `Wax-Sealed Envelope`, `Mini Polaroids`). |
| **`/?theme=christmas`** | GPU vortex morph into a tiered Christmas pine tree with golden spiral lights, single-draw-call `InstancedMesh` snowfall, and **10 non-overlapping 3D Polaroid frames** you can tap to open. |
| **`/?theme=tet`** | Zero-neon sculptural Vietnamese Lunar New Year scene: tapered Bonsai Mai Vàng, real 5-petal blossoms, 4 ribbed silk lanterns, Câu Đối scrolls, Bánh Chưng Xanh, fruit tray, falling petals, and **8 clickable Red Lì Xì Envelopes** paired with pentatonic zither synthesis. |
| **`/?theme=birthday` / `anniversary`** | Floating concave porcelain wave tiers with wish ribbons, or dual intertwined brushed-gold & platinum Möbius calligraphy ribbons cradling a crystal heart. |
| **`/?theme=rose` / `sakura` / `musicbox`** | Three extra bespoke keepsake sculptures: 22-petal Botanical Rose Guilloché, Kintsugi Sakura Moon-Gate over water, and a Mechanical Music-Box Orrery with exposed gears. |
| **5 Switchable 3D Styles (`?style=...`)** | Switch live across **Neon Stardust** (default classic GPU particles), **Neon 3D** (luminous hologram wireframe), **Sculpture** (Porcelain & Gold IBL), **Crystal** (Faceted Dichroic Prism), and **Origami** (Matte Papercraft). |
| **`/timeline` · Choreographed Memories** | 2-phase GSAP story chapters (text sweeps horizontally/vertically first → living GIF-style Polaroid frame reveals second with weather/sparkle Canvas layers), swipe/keyboard navigation, and 5.5s slideshow autoplay. |
| **`/letters` · Love Letters & Time Capsules** | Wax-sealed letters supporting 4 unlock modes: open immediately, **future calendar date**, **secret keyword** (supports spoiler-free `sha256:` hashes), and **Easter Egg discovery count**. |
| **`/gallery` · Polaroid Wall & Journal** | Tilted washi-tape Polaroid archive, secret Easter Egg progress log, live WebGL FPS/DPR/Tier telemetry, and Studio/Lab shortcuts. |
| **`/studio` · No-Code Gift Studio** | Browser visual configurator with live 3D preview, Canvas photo resizer (`1400px` + `512px` WebP), `lz-string` URL share links, printable **QR Gift Card PNG**, and `.zip` content bundle export. |

---

## Architecture Overview

```mermaid
flowchart LR
    Content["src/content/*.json / #gift= URL / Studio Draft"] --> Store["ExperienceProvider (State + Audio)"]
    Store --> Canvas["PersistentCanvas (Single WebGL Context)"]
    Canvas --> Particles["ParticleMorphSystem (GLSL Dual-Buffer)"]
    Canvas --> Xmas["ChristmasOrnaments (Lazy Loaded)"]
    Canvas --> Tet["TetDiorama (Lazy Loaded)"]
    Store --> Routes["Wouter Lazy Pages (/timeline, /letters, /gallery, /studio)"]
    Audio["SoundEngine (Howler + WebAudio FFT + Auto-Ducking)"] --> Particles
```

### Why It Runs Smoothly on Phones
- **Clamped Pixel Ratio (`src/shared/device/qualityTier.ts`):** Caps `devicePixelRatio` at `<= 1.5` on mobile (`<= 1.25` low tier) so 3× Retina screens do not burn 9× fragment fill-rate.
- **Lazy 3D Sub-Systems (`src/engine/SceneEngine.ts`):** `postprocessing` Bloom, `ChristmasOrnaments`, and `TetDiorama` load via dynamic `import()` only when needed; low-tier phones skip `postprocessing` completely and rely on procedural fragment shader glow (`uFakeBloomBoost`).
- **Hit-Proxy Raycasting (`src/engine/InteractiveNodes.ts`):** Crisp taps (`< 8px` drag, `< 280ms`) intersect 10–20 invisible bounding spheres rather than 20,000+ point vertices.
- **Zero Broken Assets Out of the Box:** When `imageUrl` or audio track URLs are `null`, deterministic Canvas Polaroid artwork (`placeholderArtwork.ts`) and a Web Audio polyphonic synth (`soundEngine.ts`) power the full experience with zero 404s.

See [`docs/HUONG_A_LESSONS.md`](./docs/HUONG_A_LESSONS.md) for the engineering benchmark notes comparing the pure Three.js prototype (`/prototype-a.html?dev=1`) with the full constellation architecture.

---

## Customization Paths

### Option 1 — Zero-Coding Quick Start (In Browser)
1. Open `/studio` in the running site (or click **Customize** in the top banner).
2. Edit names, date, greeting, colors, memories, photos, letters, or Tết Lì Xì wishes.
3. Click **Generate Shareable Link & QR** to send immediately, **or** click **Download Content Pack (.zip)** and drop the extracted files into your template repository.

### Option 2 — Interactive CLI Wizard
```bash
git clone https://github.com/quocvietpham185/living-heart-constellation.git
cd living-heart-constellation
npm ci
npm run setup     # Interactive prompt for language, names, dates, default mode & SHA-256 passcode
npm run dev       # Start local dev server at http://localhost:5173
```

### Option 3 — Direct JSON Editing
All personalizable data lives inside `src/content/`:
- [`src/content/themes.json`](./src/content/themes.json) — Profile, language, seasonal schedule, colors, whispers, Tết Câu Đối lines
- [`src/content/memories.json`](./src/content/memories.json) — Timeline chapters & Christmas tree Polaroid flags
- [`src/content/letters.json`](./src/content/letters.json) — Love letters & unlock conditions (`open`, `date`, `keyword`, `easterEggs`)
- [`src/content/tetWishes.json`](./src/content/tetWishes.json) — 8 Red Lì Xì calligraphy wishes & gift vouchers
- [`src/content/easterEggs.json`](./src/content/easterEggs.json) — 3D starlight hotspots & hidden gesture rewards
- Place personal photos, short `.mp4` clips, or `.mp3` music under `public/media/` (see [`public/media/README.md`](./public/media/README.md)). Personal media files are `.gitignore`d by default.

---

## Scripts & Verification

```bash
npm run dev               # Vite dev server with LAN host
npm run validate-content  # Validate src/content/*.json schema
npm run typecheck         # Strict TypeScript check
npm test                  # Vitest unit suites (geometry, theme schedule, quality tiering, unlock rules, share codec)
npm run build             # Production bundle in dist/
```

---

## License & Credits

- **Code:** [MIT License](./LICENSE)
- **Procedural Artwork & Audio Synthesis:** CC0 1.0 Universal (details in [`ASSETS.md`](./ASSETS.md))
- **Contributions:** See [`CONTRIBUTING.md`](./CONTRIBUTING.md)

If this repository helped you craft a memorable gift or learn mobile-friendly Three.js shader patterns, consider leaving a **⭐ Star** on GitHub!
