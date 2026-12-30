'use client';
import { useEffect, useState } from 'react';
import Studio from './Studio';

interface Given { lang?: string; title?: string; day?: string; photo?: string; name?: string; words?: string; max?: number }
type Bridge = { ReactNativeWebView?: { postMessage: (s: string) => void }; __studio?: Given };
const PIECE = 384 * 1024;
const tell = (m: object) => (window as unknown as Bridge).ReactNativeWebView?.postMessage(JSON.stringify(m));
const text = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = () => no(r.error); r.readAsDataURL(b); });

/**
 * Hands the finished video to the app in pieces, because a window of the app can only pass on text. The app says "next" after each piece it has
 * written down, so a small phone never holds the whole video twice. What the app gives (names, the message) comes in window.__studio, never in the address.
 */
export default function ForApp() {
  const [given, setGiven] = useState<Given | null>(null), [part, setPart] = useState<number | null>(null);
  useEffect(() => { const w = window as unknown as Bridge & { __give?: (g: Given) => void }; w.__give = (g) => setGiven(g); setGiven(w.__studio ?? {}); tell({ t: 'here' }); }, []);
  const hand = async (video: Blob) => {
    const all = Math.max(1, Math.ceil(video.size / PIECE)); setPart(0); tell({ t: 'start', type: video.type || 'video/mp4', size: video.size, all });
    try {
      for (let i = 0; i < all; i++) {
        const data = await text(video.slice(i * PIECE, (i + 1) * PIECE));
        await new Promise<void>((ok, no) => { const w = window as unknown as { __next?: (n: number) => void }, t = setTimeout(() => no(new Error('no answer')), 15000); w.__next = (n) => { if (n === i) { clearTimeout(t); ok(); } }; tell({ t: 'piece', i, data }); });
        setPart((i + 1) / all);
      }
      tell({ t: 'end' });
    } catch { tell({ t: 'failed' }); }
  };
  if (!given) return null;
  if (part !== null) return <div className="st" role="status"><p style={{ fontSize: 22 }}>{Math.round(part * 100)} %</p></div>;
  return <Studio inApp onBroken={() => tell({ t: 'failed' })} onClose={() => tell({ t: 'close' })} onSend={(v) => void hand(v)} maxSeconds={given.max ?? 90} locale={given.lang} name={given.name} words={given.words} event={{ title: given.title, day: given.day, photo: given.photo }} />;
}
