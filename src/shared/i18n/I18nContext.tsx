import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { enDictionary } from './en';
import { viDictionary } from './vi';
import type { I18nDictionary, LocaleCode } from './types';

const STORAGE_LOCALE_KEY = 'lhc_locale_v1';

export function resolveInitialLocale(options?: {
  queryLang?: string | null;
  storedLang?: string | null;
  profileDefault?: LocaleCode;
}): LocaleCode {
  const candidates = [options?.queryLang, options?.storedLang, options?.profileDefault];
  for (const raw of candidates) {
    if (!raw) continue;
    const norm = raw.trim().toLowerCase();
    if (norm === 'vi' || norm.startsWith('vi-')) return 'vi';
    if (norm === 'en' || norm.startsWith('en-')) return 'en';
  }
  return 'en';
}

interface I18nContextValue {
  locale: LocaleCode;
  setLocale: (locale: LocaleCode) => void;
  toggleLocale: () => void;
  t: I18nDictionary;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{
  defaultLocale?: LocaleCode;
  children: React.ReactNode;
}> = ({ defaultLocale = 'en', children }) => {
  const [locale, setLocaleState] = useState<LocaleCode>(() => {
    const queryLang =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('lang')
        : null;
    let storedLang: string | null = null;
    if (typeof window !== 'undefined') {
      try {
        storedLang = window.localStorage.getItem(STORAGE_LOCALE_KEY);
      } catch {
        storedLang = null;
      }
    }
    return resolveInitialLocale({
      queryLang,
      storedLang,
      profileDefault: defaultLocale,
    });
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
    try {
      window.localStorage.setItem(STORAGE_LOCALE_KEY, locale);
    } catch {
      // Ignore private browsing storage error
    }
  }, [locale]);

  const setLocale = useCallback((next: LocaleCode) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => (prev === 'en' ? 'vi' : 'en'));
  }, []);

  const t = locale === 'vi' ? viDictionary : enDictionary;

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      t,
    }),
    [locale, setLocale, toggleLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
