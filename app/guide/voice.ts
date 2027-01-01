'use client';
import { useCallback, useEffect, useState } from 'react';

const TAG: Record<string, string> = { en: 'en-GB', fr: 'fr-FR', es: 'es-ES' };
const voices = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : []);
export const voiceFor = (list: Pick<SpeechSynthesisVoice, 'lang' | 'localService'>[], l: string) => { const mine = list.filter((v) => v.lang.toLowerCase().startsWith(l)); return mine.find((v) => v.localService) ?? mine[0]; };

/** Reads a step aloud, for people who would rather listen, if possible with a voice that lives on the device itself. {@code can} is false where there is no voice for the language. */
export function useVoice(l: string) {
  const [can, setCan] = useState(false);
  useEffect(() => {
    const look = () => setCan(Boolean(voiceFor(voices(), l))); look();
    const s = 'speechSynthesis' in window ? window.speechSynthesis : null; s?.addEventListener?.('voiceschanged', look);
    return () => { s?.removeEventListener?.('voiceschanged', look); s?.cancel(); };
  }, [l]);
  const hush = useCallback(() => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);
  const say = useCallback((text: string, done: () => void) => {
    const s = window.speechSynthesis, u = new SpeechSynthesisUtterance(text), v = voiceFor(voices(), l) as SpeechSynthesisVoice | undefined;
    u.lang = v?.lang ?? TAG[l] ?? l; if (v) u.voice = v; u.rate = 0.95; u.onend = done; u.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') done(); };
    s.cancel(); s.speak(u);
  }, [l]);
  return { can, say, hush };
}
