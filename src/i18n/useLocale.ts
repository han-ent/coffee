import { useEffect, useState } from 'react';
import { applyDocumentLocale, LOCALE_STORAGE_KEY, messagesFor, readLocale, type Locale } from './index';

export function useLocale() {
  const [locale, setLocale] = useState<Locale>(readStoredLocale);
  const messages = messagesFor(locale);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // The choice still applies for this visit when storage is blocked.
    }
    applyDocumentLocale(locale, messages);
  }, [locale, messages]);

  return { locale, setLocale, messages };
}

function readStoredLocale(): Locale {
  if (typeof window === 'undefined') return 'ko';
  try {
    return readLocale(window.location.search, window.localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return readLocale(typeof window.location?.search === 'string' ? window.location.search : '', null);
  }
}
