import type { Locale } from '../../i18n';
import domTranslationsData from '../domTranslations.json';

/**
 * The dictionary for text that is still written in English in the components, and the reader that finds a phrase in it. It is 456 KB and
 * takes a phone a while to sort, so only lib/i18n/loadLocale.ts may import it, and only for a visitor who reads another language.
 */
const domTranslations: Record<string, [string, string, string, string]> = domTranslationsData as unknown as Record<string, [string, string, string, string]>;
const LANG_IDX: Record<string, 0 | 1 | 2 | 3> = {
  fr: 0,
  es: 1,
  rw: 2,
  sw: 3,
};

// Build normalized and reverse dictionaries for resilient multi-way translation
// The dictionary's own spelling of a phrase, found by its lower case form. Reading the whole dictionary once for every piece of text
// on the page cost a phone a third of a second on every page.
const keyByLower = new Map<string, string>();
const normalizedDict = new Map<string, [string, string, string, string]>();
const reverseDict = new Map<string, string>(); // any FR, ES, RW, SW string (lowercase trimmed) -> canonical EN

for (const [enKey, trans] of Object.entries(domTranslations)) {
  const lowerKey = enKey.toLowerCase();
  if (!keyByLower.has(lowerKey)) keyByLower.set(lowerKey, enKey);
  const normEn = enKey.trim().toLowerCase();
  normalizedDict.set(normEn, trans);

  // Map each translation back to canonical EN
  for (const t of trans) {
    if (t && typeof t === 'string') {
      const normTrans = t.trim().toLowerCase();
      // Lone letters (the French and Spanish "s" for seconds) must never be read back as English,
      // or a plural "s" node turns into "sec" ("83 Photographersec found").
      if (normTrans && normTrans.length > 2 && normTrans !== normEn) {
        reverseDict.set(normTrans, enKey);
      }
    }
  }
}

export function getCanonical(raw: string): { canonical: string; leading: string; suffix: string; trailing: string; fromOtherLanguage?: boolean } | null {
  if (!raw) return null;
  const leading = raw.match(/^\s*/)?.[0] ?? "";
  const trailing = raw.match(/\s*$/)?.[0] ?? "";
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const punctMatch = trimmed.match(/^([^:!?.]+)([:!?.]+)$/);
  const baseTrimmed = punctMatch ? punctMatch[1].trim() : trimmed;
  const suffix = punctMatch ? punctMatch[2] : "";

  if (domTranslations[baseTrimmed]) {
    return { canonical: baseTrimmed, leading, suffix, trailing };
  }
  const lower = baseTrimmed.toLowerCase();
  const anyCase = keyByLower.get(lower);
  if (anyCase !== undefined) return { canonical: anyCase, leading, suffix, trailing };
  const rev = reverseDict.get(lower);
  if (rev) {
    return { canonical: rev, leading, suffix, trailing, fromOtherLanguage: true };
  }
  return null;
}

export function translateText(raw: string, targetLang: Locale): string {
  const info = getCanonical(raw);
  if (!info) return raw;
  const { canonical, leading, suffix, trailing, fromOtherLanguage } = info;
  if (targetLang === "en") {
    // English text stays exactly as the app wrote it ("DIAMOND" is not re-cased to the dictionary's
    // "Diamond"); only text in another language is turned back into English.
    return fromOtherLanguage ? `${leading}${canonical}${suffix}${trailing}` : raw;
  }
  const match = domTranslations[canonical] || normalizedDict.get(canonical.toLowerCase());
  if (!match) return raw;
  const translated = match[LANG_IDX[targetLang]];
  return `${leading}${translated}${suffix}${trailing}`;
}
