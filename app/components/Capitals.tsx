'use client';
import { useEffect } from 'react';
import { capitals, capitalStart } from '@/lib/text/capitals';

const NAMES = new Set(['name', 'given-name', 'family-name', 'additional-name', 'nickname', 'organization', 'organization-title', 'street-address', 'address-line1', 'address-line2', 'address-level1', 'address-level2', 'address-level3', 'country-name']);
const NOT = /e-?mail|password|pass|code|otp|token|search|link|url|web|insta|handle|phone|tel|card|iban|tin|number|user\s?name.*(?:email|phone)/i;
const NAMELIKE = /\bname\b|full ?name|first ?name|last ?name|city|town|location|venue|address|\bnom\b|prénom|ville|\blieu\b|nombre|apellido|ciudad|lugar/i;

/** How a field is written: as a name, as a text, or left alone. A field can say it itself with data-cap="words", "sentence" or "off". */
export function capOf(el: HTMLInputElement | HTMLTextAreaElement): 'words' | 'sentence' | 'off' {
  const own = el.dataset.cap;
  if (own === 'words' || own === 'sentence' || own === 'off') return own;
  if (el.readOnly || el.disabled || el.autocapitalize === 'none' || el.autocapitalize === 'off') return 'off';
  if (el instanceof HTMLTextAreaElement) return 'sentence';
  if (el.type !== 'text' || (el.inputMode && el.inputMode !== 'text')) return 'off';
  if (NAMES.has(el.autocomplete)) return 'words';
  const said = [el.id, el.name, el.placeholder, el.getAttribute('aria-label'), el.labels?.[0]?.textContent].filter(Boolean).join(' ').replace(/([a-z])([A-Z])/g, '$1 $2');
  return !NOT.test(said) && NAMELIKE.test(said) ? 'words' : 'off';
}

/**
 * The capital letter rule for every field of the site, in one place: when somebody leaves a name, a place or a text, or sends the form with
 * Enter, its first letters become capitals. The page hears it like typing, so whatever it keeps is right as well.
 */
export default function Capitals() {
  useEffect(() => {
    const put = (t: EventTarget | null) => {
      if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) || !t.value) return;
      const how = capOf(t), next = how === 'words' ? capitals(t.value) : how === 'sentence' ? capitalStart(t.value) : t.value;
      if (next === t.value) return;
      Object.getOwnPropertyDescriptor(t instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')!.set!.call(t, next);
      t.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const leave = (e: FocusEvent) => put(e.target), enter = (e: KeyboardEvent) => { if (e.key === 'Enter' && !(e.target instanceof HTMLTextAreaElement)) put(e.target); };
    document.addEventListener('focusout', leave, true);
    document.addEventListener('keydown', enter, true);
    return () => { document.removeEventListener('focusout', leave, true); document.removeEventListener('keydown', enter, true); };
  }, []);
  return null;
}
