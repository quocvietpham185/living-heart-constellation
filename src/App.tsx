import React, { Suspense, lazy } from 'react';
import { Route, Router, Switch } from 'wouter';
import { I18nProvider, resolveInitialLocale } from './shared/i18n/I18nContext';
import { ExperienceProvider } from './state/experienceStore';
import { PersistentCanvas } from './components/PersistentCanvas';
import { EntryGate } from './components/EntryGate';
import { SeasonalBanner } from './components/SeasonalBanner';
import { NavigationDock } from './components/NavigationDock';
import { MiniMusicPlayer } from './components/MiniMusicPlayer';
import { PolaroidLightbox } from './components/PolaroidLightbox';
import { TetEnvelopeModal } from './components/TetEnvelopeModal';
import { EasterEggToast } from './components/EasterEggToast';
import { HomePage } from './pages/HomePage';
import { decodeGiftFromHash } from './content/shareCodec';

const TimelinePage = lazy(() => import('./pages/TimelinePage'));
const LettersPage = lazy(() => import('./pages/LettersPage'));
const GalleryPage = lazy(() => import('./pages/GalleryPage'));
const StudioPage = lazy(() => import('./pages/StudioPage'));

function detectBootstrapLocale(): 'en' | 'vi' {
  if (typeof window === 'undefined') return 'en';
  const queryLang = new URLSearchParams(window.location.search).get('lang');
  const sharedGift = decodeGiftFromHash(window.location.hash);
  let storedLang: string | null = null;
  try {
    storedLang = window.localStorage.getItem('lhc_locale_v1');
  } catch {
    storedLang = null;
  }
  return resolveInitialLocale({
    queryLang: queryLang ?? sharedGift?.lang ?? null,
    storedLang,
    profileDefault: 'en',
  });
}

export const App: React.FC = () => {
  const bootstrapLocale = detectBootstrapLocale();
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

  return (
    <I18nProvider defaultLocale={bootstrapLocale}>
      <ExperienceProvider>
        <Router base={base}>
          <div className="relative h-[100dvh] w-full overflow-hidden">
            <PersistentCanvas />
            <SeasonalBanner />

            <Suspense fallback={null}>
              <Switch>
                <Route path="/" component={HomePage} />
                <Route path="/timeline" component={TimelinePage} />
                <Route path="/letters" component={LettersPage} />
                <Route path="/gallery" component={GalleryPage} />
                <Route path="/studio" component={StudioPage} />
                <Route component={HomePage} />
              </Switch>
            </Suspense>

            <NavigationDock />
            <MiniMusicPlayer />
            <PolaroidLightbox />
            <TetEnvelopeModal />
            <EasterEggToast />
            <EntryGate />
          </div>
        </Router>
      </ExperienceProvider>
    </I18nProvider>
  );
};

export default App;
