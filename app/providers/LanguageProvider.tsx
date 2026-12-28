'use client';

import { createContext, startTransition, use, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { IntlProvider } from 'next-intl';
import { loadDictionary, loadMessages, messagesNow, type Dictionary } from '@/lib/i18n/loadLocale';
import { barePath, hasOwnAddress, localPath, pathLocale } from '@/lib/i18n/paths';
import { isServerPage } from '@/lib/seo/serverPages';
import { defaultLocale, locales, type Locale } from '../../i18n';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'NOSCRIPT', 'SVG']);

function readCookieLocale(): Locale | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)connekt_locale=([^;]+)/);
  const val = match?.[1]?.trim().toLowerCase() as Locale | undefined;
  return val && (locales as readonly string[]).includes(val) ? val : null;
}

function writeCookieLocale(locale: Locale) {
  if (typeof document === 'undefined') return;
  const maxAge = 60 * 60 * 24 * 365;
  document.cookie = `connekt_locale=${locale}; path=/; max-age=${maxAge}; SameSite=Lax`;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('connekyt.com')) {
    document.cookie = `connekt_locale=${locale}; domain=.connekyt.com; path=/; max-age=${maxAge}; SameSite=Lax`;
  }
}

type LanguageContextType = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
};

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  /** /fr and /es say the language themselves, on the server too. */
  const said = pathLocale(pathname);
  const [locale, setLocaleState] = useState<Locale>(said ?? defaultLocale);
  const [mounted, setMounted] = useState(false);
  const [dictionary, setDictionary] = useState<Dictionary | null>(null);
  /** The page changes language when the words have arrived. Whoever chose last wins. */
  const wanted = useRef<Locale>(locale);
  const show = (next: Locale) => {
    wanted.current = next;
    if (messagesNow(next)) { setLocaleState(next); return; }
    loadMessages(next).then(() => { if (wanted.current === next) startTransition(() => setLocaleState(next)); }).catch(() => {});
  };

  useEffect(() => {
    // 1. Check URL query param (?lang=es or ?locale=fr) for mobile/cross-app handoff
    let resolved: Locale | null = said;
    if (!resolved && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlLang = (params.get('lang') || params.get('locale'))?.trim().toLowerCase() as Locale | undefined;
      if (urlLang && (locales as readonly string[]).includes(urlLang)) {
        resolved = urlLang;
      }
    }
    // 2. Fall back to localStorage or shared cookie
    if (!resolved) {
      const savedLocale = localStorage.getItem('locale') as Locale;
      if (savedLocale && (locales as readonly string[]).includes(savedLocale)) {
        resolved = savedLocale;
      } else {
        resolved = readCookieLocale() || defaultLocale;
      }
    }
    show(resolved);
    localStorage.setItem('locale', resolved);
    writeCookieLocale(resolved);
    setMounted(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Going from one language's address to another's.
  const [lastSaid, setLastSaid] = useState(said);
  useEffect(() => {
    if (said === lastSaid) return;
    setLastSaid(said);
    if (said && said !== wanted.current) { show(said); localStorage.setItem('locale', said); writeCookieLocale(said); }
  }, [said, lastSaid]);

  // Screen readers choose their voice by this. It used to stay English until somebody changed the language on that very page.
  useEffect(() => { if (mounted) document.documentElement.lang = locale; }, [locale, mounted]);

  // Text still written in English in a component is looked up in the dictionary. English readers never need it, except to undo a change.
  useEffect(() => {
    if (locale === 'en' || dictionary) return;
    let gone = false;
    loadDictionary().then((d) => { if (!gone) setDictionary(d); }).catch(() => {});
    return () => { gone = true; };
  }, [locale, dictionary]);

  const setLocale = (newLocale: Locale) => {
    show(newLocale);
    localStorage.setItem('locale', newLocale);
    writeCookieLocale(newLocale);
    // The words have changed already. A page that has an address in each language changes address with it, so a copied link opens in the language it was read in.
    const bare = barePath(pathname ?? '/');
    if (hasOwnAddress(bare) && (said || newLocale !== 'en')) window.history.replaceState(null, '', localPath(bare, newLocale) + window.location.search + window.location.hash);
  };

  const origTextMapRef = useRef<WeakMap<Text, string>>(new WeakMap());
  const origPlaceholderMapRef = useRef<WeakMap<Element, string>>(new WeakMap());
  // What the translator itself last put in each node. Anything else there means the app changed the
  // text, so the remembered original is stale and must not be written back.
  const writtenTextMapRef = useRef<WeakMap<Text, string>>(new WeakMap());
  const writtenPlaceholderMapRef = useRef<WeakMap<Element, string>>(new WeakMap());
  const trackedTextNodesRef = useRef<Set<Text>>(new Set());
  const trackedElementsRef = useRef<Set<Element>>(new Set());

  // Non-destructive DOM translator ensuring every unmigrated component or text is translated
  useEffect(() => {
    if (typeof document === 'undefined' || !document.body || !mounted || !dictionary) return;
    const { getCanonical, translateText } = dictionary;

    const origTextMap = origTextMapRef.current;
    const origPlaceholderMap = origPlaceholderMapRef.current;
    const trackedNodes = trackedTextNodesRef.current;
    const trackedEls = trackedElementsRef.current;
    const writtenText = writtenTextMapRef.current;
    const writtenPh = writtenPlaceholderMapRef.current;

    const processTextNode = (node: Text) => {
      const parent = node.parentElement;
      if (!parent || SKIP_TAGS.has(parent.tagName) || parent.closest("[data-no-translate]")) return;
      const current = node.nodeValue ?? "";

      let orig = origTextMap.get(node);
      if (orig !== undefined && current !== writtenText.get(node)) {
        // The app re-rendered this text (a tier name, a count...): follow it, never restore the old one.
        origTextMap.delete(node);
        writtenText.delete(node);
        trackedNodes.delete(node);
        orig = undefined;
      }
      if (!current.trim()) return;
      if (orig === undefined) {
        if (!getCanonical(current)) return;
        orig = current;
        origTextMap.set(node, orig);
        trackedNodes.add(node);
      }

      const nextVal = translateText(orig, locale);
      writtenText.set(node, nextVal);
      if (node.nodeValue !== nextVal) {
        node.nodeValue = nextVal;
      }
    };

    const processElementAttrs = (el: Element) => {
      if (SKIP_TAGS.has(el.tagName) || el.closest("[data-no-translate]")) return;
      const ph = el.getAttribute("placeholder");
      let orig = origPlaceholderMap.get(el);
      if (orig !== undefined && ph !== writtenPh.get(el)) {
        origPlaceholderMap.delete(el);
        writtenPh.delete(el);
        trackedEls.delete(el);
        orig = undefined;
      }
      if (ph && ph.trim()) {
        if (orig === undefined && getCanonical(ph)) {
          orig = ph;
          origPlaceholderMap.set(el, orig);
          trackedEls.add(el);
        }
        if (orig !== undefined) {
          const nextPh = translateText(orig, locale);
          writtenPh.set(el, nextPh);
          if (el.getAttribute("placeholder") !== nextPh) {
            el.setAttribute("placeholder", nextPh);
          }
        }
      }
    };

    const walk = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      let curr: Node | null = walker.currentNode;
      while (curr) {
        if (curr.nodeType === Node.TEXT_NODE) {
          processTextNode(curr as Text);
        } else if (curr.nodeType === Node.ELEMENT_NODE) {
          processElementAttrs(curr as Element);
        }
        curr = walker.nextNode();
      }
    };

    // First re-translate all previously tracked nodes immediately
    trackedNodes.forEach((node) => {
      if (!node.isConnected) {
        trackedNodes.delete(node);
        return;
      }
      processTextNode(node);
    });

    trackedEls.forEach((el) => {
      if (!el.isConnected) {
        trackedEls.delete(el);
        return;
      }
      processElementAttrs(el);
    });

    walk(document.body);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((added) => walk(added));
        } else if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
          processTextNode(m.target as Text);
        } else if (m.type === 'attributes' && m.attributeName === 'placeholder' && m.target instanceof Element) {
          processElementAttrs(m.target);
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder'],
    });

    return () => observer.disconnect();
  }, [locale, mounted, dictionary]);

  // The first drawing is always English, on the server and in the browser alike, and the visitor's language follows at once. A page
  // that is not ready for that waits, as every page used to: this returned nothing for the whole site, so its HTML was empty.
  if (!mounted && !isServerPage(pathname)) {
    return null;
  }

  // Here already, except on the first drawing of a /fr or /es page: the server's HTML stays on screen until they are.
  const currentMessages = messagesNow(locale) ?? use(loadMessages(locale));

  return (
    <LanguageContext.Provider value={{ locale, setLocale }}>
      <IntlProvider key={locale} messages={currentMessages} locale={locale} timeZone={mounted ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Africa/Kigali'}>
        {children}
      </IntlProvider>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
}
