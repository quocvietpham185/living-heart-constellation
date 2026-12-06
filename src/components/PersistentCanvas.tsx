import React, { useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { SceneEngine } from '../engine/SceneEngine';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';
import type { AppPageId } from '../content/types';

function routeToPageId(pathname: string): AppPageId {
  if (pathname.startsWith('/timeline')) return 'timeline';
  if (pathname.startsWith('/letters')) return 'letters';
  if (pathname.startsWith('/gallery')) return 'gallery';
  if (pathname.startsWith('/studio')) return 'studio';
  return 'home';
}

function pageIdToRoute(page: AppPageId): string {
  if (page === 'home') return '/';
  return `/${page}`;
}

/**
 * Mounts the single WebGL SceneEngine exactly once across all routes so
 * transitions feel like continuous camera fly-throughs without WebGL flicker
 * or interrupting background music.
 */
export const PersistentCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineInstanceRef = useRef<SceneEngine | null>(null);
  const [location, setLocation] = useLocation();
  const { t } = useI18n();

  const {
    content,
    colorMode,
    activeTheme,
    activeThemeVisual,
    visualStyle,
    foundEggIds,
    discoverEasterEgg,
    openMemoryById,
    selectedMemory,
    selectedTetEnvelope,
    openedTetEnvelopeIds,
    openTetEnvelopeById,
    letterModalOpen,
    entered,
    playSfx,
    sampleAudioEnergy,
    setTelemetry,
    registerEngine,
  } = useExperience();

  const callbacksRef = useRef({
    setLocation,
    openMemoryById,
    openTetEnvelopeById,
    discoverEasterEgg,
    playSfx,
    sampleAudioEnergy,
    setTelemetry,
  });
  callbacksRef.current = {
    setLocation,
    openMemoryById,
    openTetEnvelopeById,
    discoverEasterEgg,
    playSfx,
    sampleAudioEnergy,
    setTelemetry,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = new SceneEngine({
      container,
      initialTheme: activeTheme,
      initialStyle: visualStyle,
      themes: content.config.themes,
      christmasMemories: content.christmasMemories,
      tetEnvelopes: content.tetEnvelopes,
      openedTetEnvelopeIds,
      tetTextConfig: {
        coupletLeft: content.config.profile.tetCoupletLeft,
        coupletRight: content.config.profile.tetCoupletRight,
        envelopeBanner: content.config.profile.tetEnvelopeBanner,
      },
      easterEggs: content.easterEggs,
      foundEggIds,
      portalLabels: t.nav.portals3d,
      callbacks: {
        onPortalNavigate: (page) => {
          callbacksRef.current.playSfx('chime');
          callbacksRef.current.setLocation(pageIdToRoute(page));
        },
        onPolaroidSelect: (memoryId) => {
          callbacksRef.current.openMemoryById(memoryId, true);
        },
        onTetEnvelopeSelect: (envelopeId) => {
          callbacksRef.current.openTetEnvelopeById(envelopeId);
        },
        onEasterEggTrigger: (eggId) => {
          callbacksRef.current.discoverEasterEgg(eggId);
        },
        onHeartTap: () => {
          callbacksRef.current.playSfx('heartbeat');
        },
        sampleAudioEnergy: () => callbacksRef.current.sampleAudioEnergy(),
        onTelemetry: (stats) => {
          callbacksRef.current.setTelemetry(stats);
        },
      },
    });

    engineInstanceRef.current = engine;
    registerEngine(engine);

    return () => {
      registerEngine(null);
      engine.dispose();
      engineInstanceRef.current = null;
    };
    // Mount WebGL context strictly once per app session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineInstanceRef.current?.setTheme(activeTheme);
  }, [activeTheme]);

  useEffect(() => {
    engineInstanceRef.current?.setVisualStyle(visualStyle);
  }, [visualStyle]);

  useEffect(() => {
    engineInstanceRef.current?.setColorMode(colorMode);
  }, [colorMode]);

  useEffect(() => {
    engineInstanceRef.current?.setPage(routeToPageId(location));
  }, [location]);

  useEffect(() => {
    const anyOverlayBlocking =
      !entered || selectedMemory !== null || selectedTetEnvelope !== null || letterModalOpen;
    engineInstanceRef.current?.setModalOpen(anyOverlayBlocking);
  }, [entered, selectedMemory, selectedTetEnvelope, letterModalOpen]);

  const lightGradients: Record<string, string> = {
    default: 'radial-gradient(circle at 50% 42%, #fff5f8 0%, #fde4ee 55%, #f3d2e4 100%)',
    christmas: 'radial-gradient(circle at 50% 42%, #f0fdf8 0%, #dcfce7 52%, #dbeafe 100%)',
    tet: 'radial-gradient(circle at 50% 42%, #fffbf0 0%, #fef0cd 54%, #fbd7c4 100%)',
    birthday: 'radial-gradient(circle at 50% 42%, #fffbeb 0%, #ffe4e6 55%, #fde2f3 100%)',
    anniversary: 'radial-gradient(circle at 50% 42%, #faf5ff 0%, #fce7f3 55%, #ede9fe 100%)',
    rose: 'radial-gradient(circle at 50% 42%, #fff5f7 0%, #ffe4e9 54%, #fad1dc 100%)',
    sakura: 'radial-gradient(circle at 50% 42%, #fff7fb 0%, #fce7f3 52%, #e0f2fe 100%)',
    musicbox: 'radial-gradient(circle at 50% 42%, #fefcf3 0%, #e6f4f1 55%, #fde6d8 100%)',
  };

  const origamiLightBackdrop =
    'radial-gradient(circle at 50% 42%, #fdfaf3 0%, #f5ebd9 60%, #eadbc6 100%)';

  const backdropGradient =
    colorMode === 'light'
      ? visualStyle === 'origami'
        ? origamiLightBackdrop
        : (lightGradients[activeTheme] ?? lightGradients.default)
      : `radial-gradient(circle at 50% 42%, ${activeThemeVisual.colors.bgTop} 0%, ${activeThemeVisual.colors.bgBottom} 72%, #020106 100%)`;

  return (
    <div
      className="fixed inset-0 z-0 transition-[background] duration-700"
      style={{ background: backdropGradient }}
    >
      <div ref={containerRef} className="h-full w-full" aria-label="Interactive 3D Scene" />
    </div>
  );
};
