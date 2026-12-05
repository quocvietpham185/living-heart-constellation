import React, { useRef, useState } from 'react';
import { useLocation } from 'wouter';
import gsap from 'gsap';
import { Globe, Heart, Lock, Moon, Sparkles, Sun, Wand2 } from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';

/**
 * Ritual Entry Gate:
 * Unlocks Web Audio / Howler.js cleanly inside a real mobile touch/click gesture
 * before revealing the living 3D heart constellation.
 */
export const EntryGate: React.FC = () => {
  const {
    content,
    contentSource,
    entered,
    enterExperience,
    verifyEntryPasscode,
    colorMode,
    toggleColorMode,
    activeThemeVisual,
    showDevLab,
  } = useExperience();
  const { locale, toggleLocale, t } = useI18n();
  const [, setLocation] = useLocation();
  const isLight = colorMode === 'light';

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  if (entered) return null;

  const requiredPasscode = content.config.profile.passcode;
  const baseUrl = import.meta.env.BASE_URL || '/';
  const labHref = `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}prototype-a.html`;

  const handleOpen = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (leaving) return;

    if (requiredPasscode !== null && requiredPasscode.trim() !== '') {
      const ok = await verifyEntryPasscode(passcodeInput);
      if (!ok) {
        setErrorText(t.entry.passcodeError);
        return;
      }
    }

    setErrorText(null);
    setLeaving(true);

    if (overlayRef.current) {
      gsap.to(overlayRef.current, {
        opacity: 0,
        scale: 1.04,
        duration: 0.72,
        ease: 'power2.inOut',
        onComplete: () => {
          enterExperience();
        },
      });
    } else {
      enterExperience();
    }
  };

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-50 flex items-center justify-center px-5 backdrop-blur-md transition-colors ${
        isLight ? 'bg-[#fff3f7]/86' : 'bg-[#06040d]/88'
      }`}
    >
      {/* Top-right quick language & Light/Dark switchers */}
      <div className="fixed top-4 right-4 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleLocale}
          className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md ${
            isLight
              ? 'border-rose-200 bg-white/90 text-rose-900 shadow-sm hover:bg-rose-50'
              : 'border-white/15 bg-white/8 text-rose-100 hover:bg-white/15'
          }`}
          aria-label="Switch language"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{locale === 'en' ? 'EN' : 'VI'}</span>
        </button>

        <button
          type="button"
          onClick={toggleColorMode}
          className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md ${
            isLight
              ? 'border-amber-300 bg-white/90 text-amber-800 shadow-sm'
              : 'border-white/15 bg-white/8 text-rose-100 hover:bg-white/15'
          }`}
        >
          {isLight ? (
            <Sun className="h-3.5 w-3.5 text-amber-500" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-amber-200" />
          )}
          <span>{isLight ? t.common.light : t.common.dark}</span>
        </button>
      </div>

      <form
        onSubmit={handleOpen}
        className={`relative flex w-full max-w-md flex-col items-center rounded-3xl border p-8 text-center ${
          isLight
            ? 'border-rose-200 bg-white/90 text-rose-950 shadow-[0_24px_80px_rgba(244,63,94,0.16)]'
            : 'border-rose-200/15 bg-[#0e0819]/85 text-rose-50 shadow-[0_24px_80px_rgba(244,63,94,0.22)]'
        }`}
      >
        <div
          className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium tracking-[0.18em] uppercase ${
            isLight
              ? 'border-rose-300 bg-rose-50 text-rose-700'
              : 'border-rose-300/25 bg-rose-500/10 text-rose-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {contentSource === 'shared-url'
            ? `${content.config.profile.coupleTitle} · ${t.entry.sharedGiftBadge}`
            : content.config.profile.coupleTitle}
        </div>

        <h1 className="font-serif-display text-3xl leading-tight font-semibold sm:text-4xl">
          {content.config.profile.entryGreeting}
        </h1>
        <p
          className={`mt-3 max-w-xs text-sm leading-relaxed ${
            isLight ? 'text-rose-900/75' : 'text-rose-100/75'
          }`}
        >
          {content.config.profile.entrySubtext}
        </p>

        {requiredPasscode !== null && requiredPasscode.trim() !== '' && (
          <div className="mt-5 w-full">
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-rose-300/60" />
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={t.entry.passcodePlaceholder}
                className={`w-full rounded-2xl border py-3 pr-4 pl-10 text-sm outline-none ${
                  isLight
                    ? 'border-rose-200 bg-rose-50/70 text-rose-950 placeholder-rose-400 focus:border-rose-400'
                    : 'border-rose-200/20 bg-white/5 text-rose-50 placeholder-rose-200/40 focus:border-rose-400/60'
                }`}
              />
            </div>
            {content.config.profile.passcodeHint && (
              <p
                className={`mt-1.5 text-xs ${
                  isLight ? 'text-rose-700/65' : 'text-rose-200/55'
                }`}
              >
                {content.config.profile.passcodeHint}
              </p>
            )}
            {errorText && <p className="mt-1.5 text-xs text-amber-500">{errorText}</p>}
          </div>
        )}

        <button
          type="submit"
          disabled={leaving}
          className="group relative mt-7 flex h-24 w-24 cursor-pointer items-center justify-center rounded-full border border-rose-200/40 shadow-[0_0_45px_rgba(244,63,94,0.45)] transition-transform duration-300 hover:scale-105 active:scale-95"
          style={{
            background: `radial-gradient(circle at 35% 30%, ${activeThemeVisual.colors.shell}, ${activeThemeVisual.colors.core})`,
          }}
          aria-label={t.entry.tapToBegin}
        >
          <span
            className="animate-heart-ring pointer-events-none absolute inset-0 rounded-full border-2 border-rose-300/60"
            aria-hidden="true"
          />
          <Heart className="h-10 w-10 fill-rose-50 text-rose-50 transition-transform duration-300 group-hover:scale-110" />
        </button>

        <span
          className={`mt-4 text-xs font-medium tracking-wider uppercase ${
            isLight ? 'text-rose-700' : 'text-rose-200/80'
          }`}
        >
          {t.entry.tapToBegin}
        </span>

        {content.config.profile.showStudioLink && contentSource !== 'shared-url' && (
          <button
            type="button"
            onClick={() => {
              enterExperience();
              setLocation('/studio');
            }}
            className={`mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-medium transition-colors ${
              isLight
                ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                : 'border-white/15 bg-white/5 text-rose-200/80 hover:bg-white/12'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>{t.entry.openStudioLink}</span>
          </button>
        )}

        {showDevLab && (
          <a
            href={labHref}
            className={`mt-3 text-[11px] underline-offset-4 transition-colors hover:underline ${
              isLight
                ? 'text-rose-700/60 hover:text-rose-900'
                : 'text-rose-200/45 hover:text-rose-200/80'
            }`}
          >
            {t.entry.openLabLink}
          </a>
        )}
      </form>
    </div>
  );
};
