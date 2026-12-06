import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import QRCode from 'qrcode';
import { strToU8, zipSync } from 'fflate';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FolderArchive,
  Heart,
  ImagePlus,
  KeyRound,
  Link2,
  Plus,
  QrCode,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';
import {
  cloneContentBundle,
  computeSha256Token,
  isSha256Token,
  validateContentBundle,
  type LoadedContentBundle,
} from '../content/contentLoader';
import { encodeBundleToShareUrl, type ShareEncodeResult } from '../content/shareCodec';
import { optimizePhotoForGiftBundle, type ProcessedPhotoResult } from '../shared/media/imageOptimizer';
import type {
  ArtworkTheme,
  LetterItem,
  MemoryItem,
} from '../content/types';
import {
  ALL_THEME_IDS,
  ALL_VISUAL_STYLES,
  type SeasonalThemeId,
  type VisualStyleId,
} from '../shared/theme/themeResolver';

type StudioTabId = 'profile' | 'themes' | 'memories' | 'letters' | 'share';

const ARTWORK_OPTIONS: ArtworkTheme[] = [
  'starlight',
  'sunset',
  'winter',
  'lantern',
  'cafe',
  'beach',
  'rain',
  'fireworks',
  'cinema',
  'blossom',
];

const THEME_IDS = ALL_THEME_IDS;

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const StudioPage: React.FC = () => {
  const {
    content,
    colorMode,
    updateStudioContent,
    resetToDefaultContent,
    setActiveTheme,
    setVisualStyle,
    playSfx,
  } = useExperience();
  const { locale, setLocale, t } = useI18n();
  const [, setLocation] = useLocation();

  const isLight = colorMode === 'light';
  const [activeTab, setActiveTab] = useState<StudioTabId>('profile');
  const [selectedThemeId, setSelectedThemeId] = useState<SeasonalThemeId>('default');
  const [processedPhotos, setProcessedPhotos] = useState<Record<string, ProcessedPhotoResult>>({});
  const [shareInfo, setShareInfo] = useState<ShareEncodeResult | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const qrCardCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const commitDraft = (mutator: (draft: LoadedContentBundle) => void) => {
    const next = cloneContentBundle(content);
    mutator(next);
    updateStudioContent(next, true);
  };

  const validation = validateContentBundle(content);

  // Generate printable QR Gift Card whenever shareInfo updates
  useEffect(() => {
    if (!shareInfo) {
      setQrDataUrl(null);
      return;
    }

    let cancelled = false;
    const renderCard = async () => {
      try {
        const qrCanvas = document.createElement('canvas');
        await QRCode.toCanvas(qrCanvas, shareInfo.fullUrl, {
          width: 440,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: { dark: '#1c0b1e', light: '#fff9fb' },
        });

        const card = qrCardCanvasRef.current ?? document.createElement('canvas');
        card.width = 760;
        card.height = 980;
        const ctx = card.getContext('2d');
        if (!ctx) return;

        // Cosmic romantic gradient backdrop
        const bg = ctx.createLinearGradient(0, 0, 760, 980);
        bg.addColorStop(0, '#1f0b29');
        bg.addColorStop(0.55, '#0b0616');
        bg.addColorStop(1, '#180922');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 760, 980);

        // Decorative border
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
        ctx.lineWidth = 4;
        ctx.strokeRect(28, 28, 704, 924);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(40, 40, 680, 900);

        // Heart emblem
        ctx.fillStyle = '#fb7185';
        ctx.font = '46px serif';
        ctx.textAlign = 'center';
        ctx.fillText('♥', 380, 112);

        // Title & subtitle
        ctx.fillStyle = '#fff1f2';
        ctx.font = '700 42px "Cormorant Garamond", Georgia, serif';
        ctx.fillText(content.config.profile.coupleTitle.slice(0, 34), 380, 174);

        ctx.fillStyle = 'rgba(255, 228, 230, 0.78)';
        ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(`For ${content.config.profile.partnerNickname}`.slice(0, 44), 380, 214);

        // Crisp rounded white frame around QR code
        ctx.fillStyle = '#fff9fb';
        ctx.beginPath();
        ctx.roundRect(140, 260, 480, 480, 28);
        ctx.fill();
        ctx.drawImage(qrCanvas, 160, 280, 440, 440);

        ctx.fillStyle = '#fde68a';
        ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText('Scan to open your 3D gift universe', 380, 810);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.font = '400 15px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText('Built with Living Heart Constellation (Open Source)', 380, 895);

        if (!cancelled) {
          setQrDataUrl(card.toDataURL('image/png'));
        }
      } catch {
        if (!cancelled) setQrDataUrl(null);
      }
    };

    void renderCard();
    return () => {
      cancelled = true;
    };
  }, [shareInfo, content.config.profile.coupleTitle, content.config.profile.partnerNickname]);

  const handlePhotoUpload = async (memoryId: string, file: File | undefined) => {
    if (!file) return;
    try {
      const processed = await optimizePhotoForGiftBundle(file, memoryId);
      setProcessedPhotos((prev) => ({ ...prev, [memoryId]: processed }));
      commitDraft((draft) => {
        const mem = draft.memories.find((m) => m.id === memoryId);
        if (mem) {
          mem.imageUrl = processed.imageDataUrl;
          mem.thumbnailUrl = processed.thumbnailDataUrl;
        }
      });
      playSfx('sparkle');
    } catch {
      // Ignore undecodable non-image files
    }
  };

  const handleGenerateShareLink = () => {
    const res = encodeBundleToShareUrl(content, {
      lang: locale,
      colorMode,
    });
    setShareInfo(res);
    setCopiedUrl(false);
    playSfx('unlock');
  };

  const handleCopyShareLink = async () => {
    if (!shareInfo) return;
    try {
      await navigator.clipboard.writeText(shareInfo.fullUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2600);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadZip = () => {
    const exportBundle = cloneContentBundle(content);
    const files: Record<string, Uint8Array> = {};

    // Rewrite embedded data URLs to clean static paths and pack optimized WebP binaries
    exportBundle.memories = exportBundle.memories.map((mem) => {
      const photo = processedPhotos[mem.id];
      if (!photo) return mem;

      const fullRel = `media/photos/${photo.fileStem}.webp`;
      const thumbRel = `media/photos/${photo.fileStem}-thumb.webp`;
      files[`public/${fullRel}`] = photo.fullBytes;
      files[`public/${thumbRel}`] = photo.thumbBytes;

      return {
        ...mem,
        imageUrl: `./${fullRel}`,
        thumbnailUrl: `./${thumbRel}`,
      };
    });

    const pretty = (obj: unknown) => strToU8(`${JSON.stringify(obj, null, 2)}\n`);
    files['src/content/themes.json'] = pretty(exportBundle.config);
    files['src/content/memories.json'] = pretty(exportBundle.memories);
    files['src/content/letters.json'] = pretty(exportBundle.letters);
    files['src/content/easterEggs.json'] = pretty(exportBundle.easterEggs);
    files['src/content/tetWishes.json'] = pretty(exportBundle.tetEnvelopes);
    files['public/content/bundle.json'] = pretty(exportBundle);
    files['README-IMPORT.txt'] = strToU8(
      [
        'Living Heart Constellation — Exported Content Pack',
        '===================================================',
        '',
        'Option A (Source Template / GitHub / Vercel):',
        '  1. Copy `src/content/*.json` into your repository `src/content/` folder.',
        '  2. Copy `public/media/*` into your repository `public/media/` folder.',
        '  3. Commit and push — Vercel/Netlify/GitHub Pages rebuilds automatically!',
        '',
        'Option B (Zero-Rebuild Runtime Override on already-deployed static dist/):',
        '  1. Copy `public/content/bundle.json` and `public/media/*` into your deployed site root.',
        '',
      ].join('\n')
    );

    const zipped = zipSync(files, { level: 6 });
    const zipBuffer = zipped.buffer.slice(
      zipped.byteOffset,
      zipped.byteOffset + zipped.byteLength
    ) as ArrayBuffer;
    triggerBlobDownload(new Blob([zipBuffer], { type: 'application/zip' }), 'living-heart-content.zip');
    playSfx('unlock');
  };

  const handleDownloadJsonOnly = () => {
    const json = `${JSON.stringify(content, null, 2)}\n`;
    triggerBlobDownload(new Blob([json], { type: 'application/json' }), 'bundle.json');
  };

  const cardSurface = isLight
    ? 'border-rose-200/90 bg-white/86 text-rose-950 shadow-lg'
    : 'border-white/14 bg-[#110a20]/84 text-rose-50 shadow-2xl';
  const inputStyle = isLight
    ? 'border-rose-200 bg-rose-50/60 text-rose-950 placeholder-rose-400 focus:border-rose-500'
    : 'border-white/15 bg-white/6 text-rose-50 placeholder-rose-200/35 focus:border-rose-400';

  const currentThemeConfig = content.config.themes[selectedThemeId];

  return (
    <main className="scroll-elegant fixed inset-0 z-20 overflow-y-auto px-3 pt-[86px] pb-[106px] sm:px-6">
      <canvas ref={qrCardCanvasRef} className="hidden" />

      <div className="mx-auto max-w-5xl space-y-5">
        {/* Header */}
        <section className={`rounded-3xl border p-5 backdrop-blur-xl sm:p-6 ${cardSurface}`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.18em] text-rose-400 uppercase">
                <Sparkles className="h-3.5 w-3.5" />
                {t.studio.eyebrow}
              </p>
              <h1 className="font-serif-display mt-1 text-3xl font-semibold sm:text-4xl">
                {t.studio.heading}
              </h1>
              <p className={`mt-1.5 text-xs leading-relaxed sm:text-sm ${isLight ? 'text-rose-900/75' : 'text-rose-100/75'}`}>
                {t.studio.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setLocale('en');
                  resetToDefaultContent('en');
                }}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium ${
                  isLight
                    ? 'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100'
                    : 'border-white/15 bg-white/8 text-rose-100 hover:bg-white/15'
                }`}
              >
                {t.studio.loadEnPresetBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocale('vi');
                  resetToDefaultContent('vi');
                }}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium ${
                  isLight
                    ? 'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100'
                    : 'border-white/15 bg-white/8 text-rose-100 hover:bg-white/15'
                }`}
              >
                {t.studio.loadViPresetBtn}
              </button>
              <button
                type="button"
                onClick={() => resetToDefaultContent()}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium ${
                  isLight
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    : 'border-amber-300/30 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t.studio.resetDraftBtn}
              </button>
              <button
                type="button"
                onClick={() => setLocation('/')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:scale-[1.02]"
              >
                <Heart className="h-3.5 w-3.5 fill-white" />
                {t.studio.previewGiftBtn}
              </button>
            </div>
          </div>

          {/* Live validation status */}
          {(!validation.valid || validation.warnings.length > 0) && (
            <div className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-500/12 px-4 py-2.5 text-xs text-amber-200">
              {validation.errors.map((err, i) => (
                <p key={`e-${i}`} className="font-semibold text-rose-300">
                  • {err}
                </p>
              ))}
              {validation.warnings.map((w, i) => (
                <p key={`w-${i}`}>• {w}</p>
              ))}
            </div>
          )}

          {/* Tab selector */}
          <div className="mt-5 flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                ['profile', t.studio.tabs.profile],
                ['themes', t.studio.tabs.themes],
                ['memories', t.studio.tabs.memories],
                ['letters', t.studio.tabs.letters],
                ['share', t.studio.tabs.share],
              ] as Array<[StudioTabId, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                  activeTab === id
                    ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-md'
                    : isLight
                      ? 'bg-rose-100/75 text-rose-900 hover:bg-rose-200/80'
                      : 'bg-white/8 text-rose-100/75 hover:bg-white/15'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Tab 1: Profile & Security */}
        {activeTab === 'profile' && (
          <section className={`grid gap-4 rounded-3xl border p-5 backdrop-blur-xl sm:grid-cols-2 sm:p-6 ${cardSurface}`}>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.studio.profileFields.title}</label>
              <input
                type="text"
                value={content.config.profile.coupleTitle}
                onChange={(e) =>
                  commitDraft((d) => {
                    d.config.profile.coupleTitle = e.target.value;
                  })
                }
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t.studio.profileFields.nickname}</label>
              <input
                type="text"
                value={content.config.profile.partnerNickname}
                onChange={(e) =>
                  commitDraft((d) => {
                    d.config.profile.partnerNickname = e.target.value;
                  })
                }
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t.studio.profileFields.startDate}</label>
              <input
                type="date"
                value={content.config.profile.anniversaryStartDate}
                onChange={(e) =>
                  commitDraft((d) => {
                    d.config.profile.anniversaryStartDate = e.target.value;
                  })
                }
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t.studio.profileFields.defaultTheme}</label>
              <select
                value={content.config.profile.defaultTheme ?? 'auto'}
                onChange={(e) => {
                  const val = e.target.value as SeasonalThemeId | 'auto';
                  commitDraft((d) => {
                    d.config.profile.defaultTheme = val;
                  });
                  if (val !== 'auto') setActiveTheme(val);
                }}
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
              >
                <option value="auto">Auto by Calendar Date</option>
                {THEME_IDS.map((tid) => (
                  <option key={tid} value={tid}>
                    {t.nav.themes[tid]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t.studio.profileFields.defaultStyle}</label>
              <select
                value={content.config.profile.defaultStyle ?? 'particles'}
                onChange={(e) => {
                  const val = e.target.value as VisualStyleId;
                  commitDraft((d) => {
                    d.config.profile.defaultStyle = val;
                  });
                  setVisualStyle(val);
                }}
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
              >
                {ALL_VISUAL_STYLES.map((sid) => (
                  <option key={sid} value={sid}>
                    {t.nav.styles[sid]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">{t.studio.profileFields.greeting}</label>
              <input
                type="text"
                value={content.config.profile.entryGreeting}
                onChange={(e) =>
                  commitDraft((d) => {
                    d.config.profile.entryGreeting = e.target.value;
                  })
                }
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">{t.studio.profileFields.subtext}</label>
              <input
                type="text"
                value={content.config.profile.entrySubtext}
                onChange={(e) =>
                  commitDraft((d) => {
                    d.config.profile.entrySubtext = e.target.value;
                  })
                }
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">{t.studio.profileFields.whisper}</label>
              <input
                type="text"
                value={content.config.profile.entryWhisper}
                onChange={(e) =>
                  commitDraft((d) => {
                    d.config.profile.entryWhisper = e.target.value;
                  })
                }
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">{t.studio.profileFields.passcode}</label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={content.config.profile.passcode ?? ''}
                  onChange={(e) =>
                    commitDraft((d) => {
                      const val = e.target.value;
                      d.config.profile.passcode = val.trim() === '' ? null : val;
                    })
                  }
                  placeholder="Leave empty to open directly"
                  className={`flex-1 rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                />
                <button
                  type="button"
                  onClick={async () => {
                    const current = content.config.profile.passcode;
                    if (!current || isSha256Token(current)) return;
                    const hashed = await computeSha256Token(current);
                    commitDraft((d) => {
                      d.config.profile.passcode = hashed;
                    });
                    playSfx('sparkle');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {t.studio.profileFields.passcodeHashBtn}
                </button>
              </div>
            </div>

            <div className="sm:col-span-2 flex items-center gap-2.5 pt-1">
              <input
                id="chk-poweredby"
                type="checkbox"
                checked={content.config.profile.showPoweredBy ?? true}
                onChange={(e) =>
                  commitDraft((d) => {
                    d.config.profile.showPoweredBy = e.target.checked;
                  })
                }
                className="h-4 w-4 accent-rose-500"
              />
              <label htmlFor="chk-poweredby" className="text-xs font-medium">
                {t.studio.profileFields.showPoweredBy}
              </label>
            </div>
          </section>
        )}

        {/* Tab 2: Themes & Tết */}
        {activeTab === 'themes' && (
          <section className={`space-y-5 rounded-3xl border p-5 backdrop-blur-xl sm:p-6 ${cardSurface}`}>
            <div>
              <label className="mb-2 block text-xs font-semibold">{t.studio.themesFields.selectTheme}</label>
              <div className="flex flex-wrap gap-2">
                {THEME_IDS.map((tid) => (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => {
                      setSelectedThemeId(tid);
                      setActiveTheme(tid);
                    }}
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      selectedThemeId === tid
                        ? 'border-rose-400 bg-rose-500 text-white'
                        : isLight
                          ? 'border-rose-200 bg-rose-50 text-rose-900'
                          : 'border-white/15 bg-white/8 text-rose-100'
                    }`}
                  >
                    {t.nav.themes[tid]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.studio.themesFields.themeName}</label>
                <input
                  type="text"
                  value={currentThemeConfig.name}
                  onChange={(e) =>
                    commitDraft((d) => {
                      d.config.themes[selectedThemeId].name = e.target.value;
                    })
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">{t.studio.themesFields.tagline}</label>
                <input
                  type="text"
                  value={currentThemeConfig.tagline}
                  onChange={(e) =>
                    commitDraft((d) => {
                      d.config.themes[selectedThemeId].tagline = e.target.value;
                    })
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                />
              </div>

              <div className="sm:col-span-2 grid grid-cols-3 gap-3">
                {(
                  [
                    ['core', t.studio.themesFields.coreColor],
                    ['shell', t.studio.themesFields.shellColor],
                    ['accent', t.studio.themesFields.accentColor],
                  ] as const
                ).map(([colorKey, label]) => (
                  <div key={colorKey}>
                    <label className="mb-1 block text-xs font-semibold">{label}</label>
                    <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/15 p-1.5">
                      <input
                        type="color"
                        value={currentThemeConfig.colors[colorKey]}
                        onChange={(e) =>
                          commitDraft((d) => {
                            d.config.themes[selectedThemeId].colors[colorKey] = e.target.value;
                          })
                        }
                        className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
                      />
                      <span className="font-mono text-xs">{currentThemeConfig.colors[colorKey]}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">{t.studio.themesFields.whispersLabel}</label>
                <textarea
                  rows={3}
                  value={currentThemeConfig.whispers.join('\n')}
                  onChange={(e) =>
                    commitDraft((d) => {
                      d.config.themes[selectedThemeId].whispers = e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean);
                    })
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                />
              </div>

              {/* 3D Tết Couplets & Lì Xì Banner Config */}
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.studio.themesFields.coupletLeft}</label>
                <input
                  type="text"
                  value={content.config.profile.tetCoupletLeft.join(', ')}
                  onChange={(e) =>
                    commitDraft((d) => {
                      d.config.profile.tetCoupletLeft = e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                    })
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">{t.studio.themesFields.coupletRight}</label>
                <input
                  type="text"
                  value={content.config.profile.tetCoupletRight.join(', ')}
                  onChange={(e) =>
                    commitDraft((d) => {
                      d.config.profile.tetCoupletRight = e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                    })
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">{t.studio.themesFields.envelopeBanner}</label>
                <input
                  type="text"
                  value={content.config.profile.tetEnvelopeBanner}
                  onChange={(e) =>
                    commitDraft((d) => {
                      d.config.profile.tetEnvelopeBanner = e.target.value;
                    })
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                />
              </div>
            </div>
          </section>
        )}

        {/* Tab 3: Memories & Photos */}
        {activeTab === 'memories' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs opacity-80">{t.studio.memoriesFields.uploadHint}</p>
              <button
                type="button"
                onClick={() => {
                  const newItem: MemoryItem = {
                    id: `mem-${Date.now()}`,
                    title: 'New Special Moment',
                    date: new Date().toISOString().slice(0, 10),
                    location: 'Somewhere special',
                    caption: 'A little snapshot worth keeping forever.',
                    story: 'Write the story behind this photograph here.',
                    imageUrl: null,
                    thumbnailUrl: null,
                    videoUrl: null,
                    voiceNoteUrl: null,
                    voiceTranscript: null,
                    hangOnChristmasTree: true,
                    artworkTheme: 'starlight',
                  };
                  commitDraft((d) => {
                    d.memories.unshift(newItem);
                  });
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
              >
                <Plus className="h-3.5 w-3.5" />
                {t.studio.memoriesFields.addMemory}
              </button>
            </div>

            {content.memories.map((mem, idx) => (
              <div
                key={mem.id}
                className={`space-y-3 rounded-3xl border p-4 backdrop-blur-xl sm:p-5 ${cardSurface}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-rose-400">#{idx + 1} · {mem.id}</span>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{t.studio.memoriesFields.uploadPhoto}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handlePhotoUpload(mem.id, e.target.files?.[0])}
                      />
                    </label>
                    {content.memories.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          commitDraft((d) => {
                            d.memories = d.memories.filter((item) => item.id !== mem.id);
                          })
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t.studio.memoriesFields.deleteMemory}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={mem.title}
                    placeholder={t.studio.memoriesFields.title}
                    onChange={(e) =>
                      commitDraft((d) => {
                        const m = d.memories.find((x) => x.id === mem.id);
                        if (m) m.title = e.target.value;
                      })
                    }
                    className={`rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                  />
                  <input
                    type="text"
                    value={mem.date}
                    placeholder={t.studio.memoriesFields.date}
                    onChange={(e) =>
                      commitDraft((d) => {
                        const m = d.memories.find((x) => x.id === mem.id);
                        if (m) m.date = e.target.value;
                      })
                    }
                    className={`rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                  />
                  <input
                    type="text"
                    value={mem.location}
                    placeholder={t.studio.memoriesFields.location}
                    onChange={(e) =>
                      commitDraft((d) => {
                        const m = d.memories.find((x) => x.id === mem.id);
                        if (m) m.location = e.target.value;
                      })
                    }
                    className={`rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={mem.caption}
                    placeholder={t.studio.memoriesFields.caption}
                    onChange={(e) =>
                      commitDraft((d) => {
                        const m = d.memories.find((x) => x.id === mem.id);
                        if (m) m.caption = e.target.value;
                      })
                    }
                    className={`rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                  />
                  <div className="flex items-center gap-3">
                    <select
                      value={mem.artworkTheme}
                      onChange={(e) =>
                        commitDraft((d) => {
                          const m = d.memories.find((x) => x.id === mem.id);
                          if (m) m.artworkTheme = e.target.value as ArtworkTheme;
                        })
                      }
                      className={`flex-1 rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                    >
                      {ARTWORK_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {t.timeline.effects[opt]}
                        </option>
                      ))}
                    </select>

                    <label className="flex shrink-0 items-center gap-1.5 text-xs font-medium">
                      <input
                        type="checkbox"
                        checked={mem.hangOnChristmasTree}
                        onChange={(e) =>
                          commitDraft((d) => {
                            const m = d.memories.find((x) => x.id === mem.id);
                            if (m) m.hangOnChristmasTree = e.target.checked;
                          })
                        }
                        className="h-4 w-4 accent-emerald-500"
                      />
                      <span>{t.studio.memoriesFields.hangOnTree}</span>
                    </label>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={mem.story}
                  placeholder={t.studio.memoriesFields.story}
                  onChange={(e) =>
                    commitDraft((d) => {
                      const m = d.memories.find((x) => x.id === mem.id);
                      if (m) m.story = e.target.value;
                    })
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                />
              </div>
            ))}
          </section>
        )}

        {/* Tab 4: Letters & Tết Lì Xì */}
        {activeTab === 'letters' && (
          <section className="space-y-6">
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const nextLetter: LetterItem = {
                      id: `letter-${Date.now()}`,
                      title: 'A New Secret Note',
                      subtitle: 'Written inside Studio',
                      dateLabel: 'Special Note',
                      sealColor: '#f43f5e',
                      body: ['Write your heartfelt paragraphs here.'],
                      signature: 'With love',
                      voiceNoteUrl: null,
                      unlockCondition: { kind: 'open' },
                    };
                    commitDraft((d) => {
                      d.letters.unshift(nextLetter);
                    });
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.studio.lettersFields.addLetter}
                </button>
              </div>

              {content.letters.map((letter) => (
                <div
                  key={letter.id}
                  className={`space-y-3 rounded-3xl border p-4 backdrop-blur-xl sm:p-5 ${cardSurface}`}
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={letter.title}
                      placeholder={t.studio.lettersFields.title}
                      onChange={(e) =>
                        commitDraft((d) => {
                          const l = d.letters.find((x) => x.id === letter.id);
                          if (l) l.title = e.target.value;
                        })
                      }
                      className={`rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                    />
                    <input
                      type="text"
                      value={letter.dateLabel}
                      placeholder={t.studio.lettersFields.dateLabel}
                      onChange={(e) =>
                        commitDraft((d) => {
                          const l = d.letters.find((x) => x.id === letter.id);
                          if (l) l.dateLabel = e.target.value;
                        })
                      }
                      className={`rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <select
                      value={letter.unlockCondition.kind}
                      onChange={(e) => {
                        const kind = e.target.value as LetterItem['unlockCondition']['kind'];
                        commitDraft((d) => {
                          const l = d.letters.find((x) => x.id === letter.id);
                          if (!l) return;
                          if (kind === 'open') l.unlockCondition = { kind: 'open' };
                          else if (kind === 'date')
                            l.unlockCondition = {
                              kind: 'date',
                              unlockDate: '2027-02-14',
                              hint: 'Opens on special date',
                            };
                          else if (kind === 'keyword')
                            l.unlockCondition = {
                              kind: 'keyword',
                              keyword: 'forever',
                              hint: 'Enter our secret word',
                            };
                          else
                            l.unlockCondition = {
                              kind: 'easterEggs',
                              requiredCount: 4,
                              hint: 'Find 4 hidden secrets',
                            };
                        });
                      }}
                      className={`rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                    >
                      <option value="open">Open Immediately</option>
                      <option value="keyword">Secret Keyword</option>
                      <option value="date">Date Time Capsule</option>
                      <option value="easterEggs">Easter Egg Milestone</option>
                    </select>

                    {letter.unlockCondition.kind !== 'open' && (
                      <>
                        <input
                          type="text"
                          value={
                            letter.unlockCondition.kind === 'date'
                              ? letter.unlockCondition.unlockDate
                              : letter.unlockCondition.kind === 'keyword'
                                ? letter.unlockCondition.keyword
                                : String(letter.unlockCondition.requiredCount)
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            commitDraft((d) => {
                              const l = d.letters.find((x) => x.id === letter.id);
                              if (!l) return;
                              if (l.unlockCondition.kind === 'date') {
                                l.unlockCondition.unlockDate = val;
                              } else if (l.unlockCondition.kind === 'keyword') {
                                l.unlockCondition.keyword = val;
                              } else if (l.unlockCondition.kind === 'easterEggs') {
                                l.unlockCondition.requiredCount = Math.max(1, Number(val) || 1);
                              }
                            });
                          }}
                          placeholder={t.studio.lettersFields.unlockValue}
                          className={`rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                        />
                        <input
                          type="text"
                          value={letter.unlockCondition.hint}
                          onChange={(e) => {
                            const val = e.target.value;
                            commitDraft((d) => {
                              const l = d.letters.find((x) => x.id === letter.id);
                              if (l && l.unlockCondition.kind !== 'open') {
                                l.unlockCondition.hint = val;
                              }
                            });
                          }}
                          placeholder={t.studio.lettersFields.unlockHint}
                          className={`rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                        />
                      </>
                    )}
                  </div>

                  <textarea
                    rows={3}
                    value={letter.body.join('\n\n')}
                    placeholder={t.studio.lettersFields.bodyLabel}
                    onChange={(e) =>
                      commitDraft((d) => {
                        const l = d.letters.find((x) => x.id === letter.id);
                        if (l) {
                          l.body = e.target.value
                            .split(/\n\s*\n/)
                            .map((p) => p.trim())
                            .filter(Boolean);
                        }
                      })
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                  />

                  <input
                    type="text"
                    value={letter.signature}
                    placeholder={t.studio.lettersFields.signature}
                    onChange={(e) =>
                      commitDraft((d) => {
                        const l = d.letters.find((x) => x.id === letter.id);
                        if (l) l.signature = e.target.value;
                      })
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputStyle}`}
                  />
                </div>
              ))}
            </div>

            {/* 8 Red Tết Lì Xì Envelopes */}
            <div className={`space-y-3 rounded-3xl border p-5 backdrop-blur-xl ${cardSurface}`}>
              <h2 className="font-serif-display text-2xl font-semibold">
                {t.studio.lettersFields.tetSectionTitle}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {content.tetEnvelopes.map((env) => (
                  <div
                    key={env.id}
                    className="space-y-2 rounded-2xl border border-amber-400/30 bg-red-950/25 p-3.5"
                  >
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={env.calligraphy}
                        onChange={(e) =>
                          commitDraft((d) => {
                            const item = d.tetEnvelopes.find((x) => x.id === env.id);
                            if (item) item.calligraphy = e.target.value;
                          })
                        }
                        className={`w-24 rounded-lg border px-2.5 py-1.5 text-sm font-bold outline-none ${inputStyle}`}
                      />
                      <input
                        type="text"
                        value={env.title}
                        onChange={(e) =>
                          commitDraft((d) => {
                            const item = d.tetEnvelopes.find((x) => x.id === env.id);
                            if (item) item.title = e.target.value;
                          })
                        }
                        className={`flex-1 rounded-lg border px-2.5 py-1.5 text-sm outline-none ${inputStyle}`}
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={env.wish}
                      placeholder={t.studio.lettersFields.wishText}
                      onChange={(e) =>
                        commitDraft((d) => {
                          const item = d.tetEnvelopes.find((x) => x.id === env.id);
                          if (item) item.wish = e.target.value;
                        })
                      }
                      className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputStyle}`}
                    />
                    <input
                      type="text"
                      value={env.voucher}
                      placeholder={t.studio.lettersFields.voucherText}
                      onChange={(e) =>
                        commitDraft((d) => {
                          const item = d.tetEnvelopes.find((x) => x.id === env.id);
                          if (item) item.voucher = e.target.value;
                        })
                      }
                      className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputStyle}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Tab 5: Share & Export */}
        {activeTab === 'share' && (
          <section className="grid gap-5 lg:grid-cols-2">
            {/* Option A: Zero-Backend Share Link + QR Card */}
            <div className={`space-y-4 rounded-3xl border p-5 backdrop-blur-xl sm:p-6 ${cardSurface}`}>
              <div className="flex items-start gap-2.5">
                <Link2 className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                <div>
                  <h2 className="font-serif-display text-2xl font-semibold">
                    {t.studio.shareFields.linkHeading}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed opacity-80">
                    {t.studio.shareFields.linkDesc}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/12 px-3.5 py-2.5 text-[11px] leading-relaxed">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>{t.studio.shareFields.localMediaWarning}</span>
              </div>

              <button
                type="button"
                onClick={handleGenerateShareLink}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 px-4 py-3 text-xs font-semibold text-white shadow-lg hover:scale-[1.01]"
              >
                <QrCode className="h-4 w-4" />
                {t.studio.shareFields.generateLinkBtn}
              </button>

              {shareInfo && (
                <div className="space-y-3 rounded-2xl border border-white/15 bg-black/25 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span>URL length: {shareInfo.urlLength.toLocaleString()} chars</span>
                    {shareInfo.skippedEmbeddedMediaCount > 0 && (
                      <span className="text-amber-300">
                        {shareInfo.skippedEmbeddedMediaCount} local photo(s) kept for ZIP export
                      </span>
                    )}
                  </div>

                  <input
                    type="text"
                    readOnly
                    value={shareInfo.fullUrl}
                    className={`w-full rounded-xl border px-3 py-2 font-mono text-[11px] outline-none ${inputStyle}`}
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink()}
                      className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-300/35 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
                    >
                      {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedUrl ? t.common.copied : t.studio.shareFields.copyLinkBtn}
                    </button>
                    <a
                      href={shareInfo.fullUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold hover:bg-white/20"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {t.studio.shareFields.openLinkBtn}
                    </a>
                  </div>

                  {qrDataUrl && (
                    <div className="flex flex-col items-center gap-3 pt-2">
                      <p className="text-xs font-semibold">{t.studio.shareFields.qrHeading}</p>
                      <img
                        src={qrDataUrl}
                        alt="Printable QR Gift Card"
                        className="w-56 rounded-2xl border border-rose-200/30 shadow-xl"
                      />
                      <a
                        href={qrDataUrl}
                        download="living-heart-qr-gift-card.png"
                        className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/45 bg-amber-400/20 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {t.studio.shareFields.downloadQrBtn}
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Option B: Full Self-Hostable ZIP Pack */}
            <div className={`flex flex-col justify-between space-y-4 rounded-3xl border p-5 backdrop-blur-xl sm:p-6 ${cardSurface}`}>
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <FolderArchive className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <h2 className="font-serif-display text-2xl font-semibold">
                      {t.studio.shareFields.zipHeading}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed opacity-80">
                      {t.studio.shareFields.zipDesc}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-xs leading-relaxed">
                  <p className="font-semibold text-emerald-300">Included inside ZIP:</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 opacity-85">
                    <li><code>src/content/*.json</code> (ready for Vercel / GitHub Pages template)</li>
                    <li><code>public/content/bundle.json</code> (zero-rebuild static override)</li>
                    <li>
                      <code>public/media/photos/*.webp</code> ({Object.keys(processedPhotos).length}{' '}
                      optimized photo pair(s) with 512px Polaroid thumbnails)
                    </li>
                    <li><code>README-IMPORT.txt</code> step-by-step instructions</li>
                  </ul>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-3 text-xs font-semibold text-white shadow-lg hover:scale-[1.01]"
                >
                  <FolderArchive className="h-4 w-4" />
                  {t.studio.shareFields.downloadZipBtn}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJsonOnly}
                  className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
                    isLight
                      ? 'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100'
                      : 'border-white/15 bg-white/8 text-rose-100 hover:bg-white/15'
                  }`}
                >
                  <FileJson className="h-4 w-4" />
                  {t.studio.shareFields.downloadJsonBtn}
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
};

export default StudioPage;
