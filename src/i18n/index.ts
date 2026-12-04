import { en } from './en';
import { ko, type Messages } from './ko';

export const LOCALE_STORAGE_KEY = 'caffeine-pk/locale';

export type Locale = 'ko' | 'en';
export type { Messages };

const catalogs: Record<Locale, Messages> = { ko, en };

export function messagesFor(locale: Locale): Messages {
  return catalogs[locale];
}

export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = values[key];
    return value === undefined ? '' : String(value);
  });
}

export function readLocale(search: string, stored: string | null): Locale {
  const query = new URLSearchParams(search.replace(/^\?/, '')).get('lang')?.toLowerCase();
  if (query === 'en' || query === 'ko') return query;
  if (stored === 'en' || stored === 'ko') return stored;
  return 'ko';
}

export function localizeDrinkLabel(label: string, locale: Locale): string {
  const current = messagesFor(locale);
  const presetIds = Object.keys(ko.presets) as (keyof Messages['presets'])[];
  for (const id of presetIds) {
    if (label === ko.presets[id] || label === en.presets[id]) return current.presets[id];
  }
  if (label === ko.custom.fallback || label === en.custom.fallback) return current.custom.fallback;
  return label;
}

export function applyDocumentLocale(locale: Locale, messages: Messages) {
  document.documentElement.lang = locale;
  document.title = messages.meta.title;
  setMeta('name', 'description', messages.meta.description);
  setMeta('property', 'og:site_name', messages.meta.title);
  setMeta('property', 'og:title', messages.meta.title);
  setMeta('property', 'og:description', messages.meta.description);
  setMeta('property', 'og:locale', locale === 'ko' ? 'ko_KR' : 'en_US');
  setMeta('name', 'twitter:title', messages.meta.title);
  setMeta('name', 'twitter:description', messages.meta.description);
}

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  const selector = `meta[${attribute}="${key}"]`;
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}
