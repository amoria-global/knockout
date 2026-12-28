'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { LOOKS, artOf, codeOf, giftName, sizeOf, type LiveGiftEvent } from './gifts';
import { play, showLength } from './stage';
import { useGiftWords } from './words';
import './gifts.css';

export const tint = (code: string | null | undefined) => ({ '--ga': LOOKS[codeOf(code)].a, '--gb': LOOKS[codeOf(code)].b }) as CSSProperties;
const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** One gift, played once, in whatever box it is put in. Whoever asked for less movement sees the picture for a moment. */
export function Act({ code, share = 0.5, most = 300, low = 0, onEnd }: { code: string | null; /** Its size, as a part of the free height. */ share?: number; most?: number; /** Height from below that something covers. */ low?: number; onEnd?: () => void }) {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), hero = useRef<HTMLImageElement>(null), now = useRef({ share, most, low, onEnd });
  useEffect(() => { now.current = { share, most, low, onEnd }; });
  useEffect(() => {
    const r = root.current, c = canvas.current, h = hero.current, n = now.current, end = () => now.current.onEnd?.();
    if (!r || !c || !h) return;
    const size = Math.max(64, Math.min(n.most, r.clientWidth * 0.62, (r.clientHeight - n.low) * n.share));
    h.style.width = h.style.height = `${size}px`;
    if (!calm()) return play({ canvas: c, hero: h, root: r, code, size, low: n.low, onEnd: end });
    h.style.opacity = '1'; h.style.transform = `translate(${(r.clientWidth - size) / 2}px, ${(r.clientHeight - n.low) * 0.47 - size / 2}px)`;
    const t = window.setTimeout(end, 2200);
    return () => window.clearTimeout(t);
  }, [code]);
  // eslint-disable-next-line @next/next/no-img-element
  return <div ref={root} className="lg-act" aria-hidden="true"><canvas ref={canvas} /><img ref={hero} src={artOf(code)} alt="" /></div>;
}

interface Banner { key: string; gift: LiveGiftEvent; count: number; hit: number; leaving?: boolean }
const STAY = 5200;

/**
 * What everybody sees when a gift arrives: a banner in the picture, which counts up when the same person sends the same gift again, and the
 * show of the gift, small ones in the picture, big ones over the whole page. Shows wait for each other. Nothing here can be pressed.
 */
export default function GiftShow({ events }: { events: LiveGiftEvent[] }) {
  const { w, locale } = useGiftWords(), [banners, setBanners] = useState<Banner[]>([]), [line, setLine] = useState<LiveGiftEvent[]>([]), seen = useRef(new Set<string>()), clocks = useRef(new Map<string, number>());
  useEffect(() => {
    const fresh = events.filter((e) => !seen.current.has(e.id));
    if (!fresh.length) return;
    for (const g of fresh) {
      seen.current.add(g.id);
      const key = `${g.sender}:${codeOf(g.code)}`;
      setBanners((all) => (all.some((b) => b.key === key && !b.leaving) ? all.map((b) => (b.key === key ? { ...b, gift: g, count: b.count + 1, hit: b.hit + 1 } : b)) : [{ key, gift: g, count: 1, hit: 0 }, ...all.filter((b) => b.key !== key)].slice(0, 3)));
      window.clearTimeout(clocks.current.get(key));
      clocks.current.set(key, window.setTimeout(() => {
        setBanners((all) => all.map((b) => (b.key === key ? { ...b, leaving: true } : b)));
        clocks.current.set(key, window.setTimeout(() => setBanners((all) => all.filter((b) => b.key !== key || !b.leaving)), 380));
      }, STAY));
    }
    // When many arrive at once the big ones are played and the small ones only have their banner.
    setLine((l) => { const all = [...l, ...fresh]; return all.length <= 6 ? all : [all[0], ...all.slice(1).sort((a, b) => (b.amountUsd ?? 0) - (a.amountUsd ?? 0)).slice(0, 5)]; });
  }, [events]);
  // The hand the names are written in, fetched before the first big gift needs it.
  useEffect(() => { document.fonts?.load?.("40px 'Alex Brush'").catch(() => {}); }, []);
  useEffect(() => { const c = clocks.current; return () => c.forEach((t) => window.clearTimeout(t)); }, []);
  const now = line[0], size = now && sizeOf(now), next = () => setLine((l) => l.slice(1));
  return (
    <div className="lg" data-no-translate="">
      <ul className="lg-banners" aria-live="polite">
        {banners.map((b) => (
          <li key={b.key} className="lg-banner" data-leaving={b.leaving || undefined} data-size={sizeOf(b.gift)} style={tint(b.gift.code)}>
            <Face name={b.gift.mine ? w.you : b.gift.sender} src={b.gift.avatar} /><span><b>{b.gift.mine ? w.you : b.gift.sender}</b><small>{w.sent(giftName(b.gift.code, b.gift.name, locale))}</small>{b.gift.message && <em>{b.gift.message}</em>}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={artOf(b.gift.code)} alt="" />{b.count > 1 && <strong key={b.hit}>×{b.count}</strong>}
          </li>
        ))}
      </ul>
      {now && size !== 'big' && <Act key={now.id} code={now.code} share={size === 'middle' ? 0.62 : 0.46} most={size === 'middle' ? 230 : 150} onEnd={next} />}
      {now && size === 'big' && createPortal(
        <div className="lg-over" key={now.id} style={{ ...tint(now.code), '--len': `${showLength(now.code)}s` } as CSSProperties} data-no-translate="" aria-hidden="true">
          <Act code={now.code} share={0.44} most={340} onEnd={next} />
          <p className="lg-from"><b>{now.mine ? w.you : now.sender}</b><span>{w.sent(giftName(now.code, now.name, locale))}</span>{now.message && <em>{now.message}</em>}</p>
        </div>, document.fullscreenElement ?? document.body)}
    </div>
  );
}

const HUES = ['#c2316f', '#5a3fd1', '#0b7a8a', '#b3560b', '#1f7a3f', '#3f5bd8'];
export function Face({ name, src }: { name: string; src?: string }) {
  const [lost, setLost] = useState(false), hue = HUES[[...name].reduce((a, x) => a + x.charCodeAt(0), 0) % HUES.length];
  // eslint-disable-next-line @next/next/no-img-element
  return <i className="lg-face" style={{ background: hue }} aria-hidden="true">{src && !lost ? <img src={src} alt="" onError={() => setLost(true)} /> : name.trim().charAt(0).toUpperCase()}</i>;
}

/** A gift among the messages of the chat. */
export function GiftLine({ gift }: { gift: LiveGiftEvent }) {
  const { w, locale } = useGiftWords();
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="lg-line" style={tint(gift.code)} data-no-translate=""><span><b>{w.sent(giftName(gift.code, gift.name, locale))}</b>{gift.message && <em>{gift.message}</em>}</span><img src={artOf(gift.code)} alt="" /></span>;
}
