import { en } from './en';
import type { SupportedLanguage } from '../types';

// Only English is bundled eagerly. Other locales (~1.6 MB of source) are split
// into their own chunks and loaded on demand via loadLocale().
export type Translations = Record<string, any>;

const loaded: Partial<Record<SupportedLanguage, Translations>> = { en };
const pending: Partial<Record<SupportedLanguage, Promise<Translations>>> = {};

const loaders: Record<Exclude<SupportedLanguage, 'en'>, () => Promise<Translations>> = {
  ta: () => import('./ta').then((m) => m.ta),
  te: () => import('./te').then((m) => m.te),
  kn: () => import('./kn').then((m) => m.kn),
  hi: () => import('./hi').then((m) => m.hi),
};

/** Loads (and caches) a locale. Resolves to English if the language is unknown or fails to load. */
export function loadLocale(lang: SupportedLanguage): Promise<Translations> {
  const cached = loaded[lang];
  if (cached) return Promise.resolve(cached);
  const loader = (loaders as Record<string, (() => Promise<Translations>) | undefined>)[lang];
  if (!loader) return Promise.resolve(en);
  if (!pending[lang]) {
    pending[lang] = loader()
      .then((dict) => {
        loaded[lang] = dict;
        return dict;
      })
      .catch((err) => {
        console.error(`[i18n] Failed to load locale "${lang}"`, err);
        delete pending[lang];
        return en as Translations;
      });
  }
  return pending[lang]!;
}

/** Synchronous accessor: the loaded locale, or English if it isn't loaded yet. */
export function getLoadedLocale(lang: SupportedLanguage): Translations {
  return loaded[lang] || en;
}

export function isLocaleLoaded(lang: SupportedLanguage): boolean {
  return !!loaded[lang];
}

export type TranslationKey = string;

/**
 * Resolves a nested key (e.g. 'nav.home', 'dashboard.greeting') for the given language.
 * Automatically falls back to English, then to provided fallback string or key if missing.
 */
export function getTranslation(
  lang: SupportedLanguage,
  key: string,
  paramsOrFallback?: Record<string, string | number> | string,
  fallback?: string
): string {
  const keys = key.split('.');
  const params = typeof paramsOrFallback === 'object' && paramsOrFallback !== null ? paramsOrFallback : undefined;
  const defaultFallback = typeof paramsOrFallback === 'string' ? paramsOrFallback : fallback;

  // 1. Direct flat key lookup in chosen language
  let value: any = (getLoadedLocale(lang) as any)?.[key];

  // 2. Nested key lookup in chosen language
  if (value === undefined || typeof value !== 'string') {
    let nested: any = getLoadedLocale(lang);
    for (const k of keys) {
      if (nested && typeof nested === 'object' && k in nested) {
        nested = nested[k];
      } else {
        nested = undefined;
        break;
      }
    }
    if (typeof nested === 'string') {
      value = nested;
    }
  }

  // 3. Fallback to English (flat then nested)
  if (value === undefined || typeof value !== 'string') {
    let fallbackValue: any = (en as any)?.[key];
    if (fallbackValue === undefined || typeof fallbackValue !== 'string') {
      let nestedEn: any = en;
      for (const k of keys) {
        if (nestedEn && typeof nestedEn === 'object' && k in nestedEn) {
          nestedEn = nestedEn[k];
        } else {
          nestedEn = undefined;
          break;
        }
      }
      if (typeof nestedEn === 'string') {
        fallbackValue = nestedEn;
      }
    }
    value = fallbackValue;
  }

  if (typeof value !== 'string') {
    value = defaultFallback || key;
  }

  // Interpolate dynamic parameters like {{name}} or {{count}} or {name}
  if (params) {
    return Object.entries(params).reduce((acc, [pKey, pVal]) => {
      const regexDouble = new RegExp(`{{\\s*${pKey}\\s*}}`, 'g');
      const regexSingle = new RegExp(`{\\s*${pKey}\\s*}`, 'g');
      return acc.replace(regexDouble, String(pVal)).replace(regexSingle, String(pVal));
    }, value);
  }

  return value;
}
