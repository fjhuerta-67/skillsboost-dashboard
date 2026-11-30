import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  AppLanguage,
  getCurrentLanguage,
  setCurrentClientLanguage,
  getLocaleCode,
  translateLabel,
  translateBackendText,
} from '../lib/i18n';

export interface LanguageContextValue {
  lang: AppLanguage;
  isEn: boolean;
  locale: string;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  tr: (es: string, en: string) => string;
  tLabel: (val?: string | null) => string;
  tData: (val?: string | null) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => getCurrentLanguage());

  useEffect(() => {
    setCurrentClientLanguage(lang);
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setCurrentClientLanguage(next);
    setLangState(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('lang')) {
        url.searchParams.set('lang', next);
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'en' ? 'es' : 'en');
  }, [lang, setLang]);

  const tr = useCallback(
    (es: string, en: string): string => (lang === 'en' ? en : es),
    [lang]
  );

  const tLabel = useCallback(
    (val?: string | null): string => translateLabel(val, lang),
    [lang]
  );

  const tData = useCallback(
    (val?: string | null): string => translateBackendText(val, lang),
    [lang]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      isEn: lang === 'en',
      locale: getLocaleCode(lang),
      setLang,
      toggleLang,
      tr,
      tLabel,
      tData,
    }),
    [lang, setLang, toggleLang, tr, tLabel, tData]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    const fallbackLang = getCurrentLanguage();
    return {
      lang: fallbackLang,
      isEn: fallbackLang === 'en',
      locale: getLocaleCode(fallbackLang),
      setLang: setCurrentClientLanguage,
      toggleLang: () => setCurrentClientLanguage(fallbackLang === 'en' ? 'es' : 'en'),
      tr: (es, en) => (fallbackLang === 'en' ? en : es),
      tLabel: (val) => translateLabel(val, fallbackLang),
      tData: (val) => translateBackendText(val, fallbackLang),
    };
  }
  return ctx;
}
