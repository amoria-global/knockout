'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import type { Wish } from '@/lib/live/types';
import { nameColor } from '@/lib/live/nameColor';
import { useCalm } from '../landing/hooks';
import { sized } from '../user/photographers/crop';
import { useRoomCopy } from './roomCopy';
import './life.css';

export interface Said { id: string | number; sender: string; text: string; avatar?: string; createdAt?: string; gift?: unknown; videoUrl?: string }
export interface Reaction { id: number; emoji: string; fromMe?: boolean; who?: string }
export interface Seat { name: string; avatar?: string; last?: Said; me?: boolean }

const KEY = 'ck-live-effects';
/** Whether the room moves. Somebody may switch it off here, and whoever asked their device for less motion never sees it. */
export function useEffects() {
  const less = useCalm(), [on, setOn] = useState(true);
  useEffect(() => { try { setOn(localStorage.getItem(KEY) !== 'off'); } catch { /* it moves */ } }, []);
  const toggle = useCallback(() => setOn((was) => { try { localStorage.setItem(KEY, was ? 'off' : 'on'); } catch { /* for this visit */ } return !was; }), []);
  return { on: on && !less, chosen: on, toggle };
}

/** One touch or two: the first waits a moment to see whether a second one follows, so that sending love never stops the picture. */
export function useTap(one: () => void, two: (x: number, y: number) => void) {
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null), latest = useRef({ one, two });
  useEffect(() => { latest.current = { one, two }; });
  useEffect(() => () => { if (wait.current) clearTimeout(wait.current); }, []);
  return useCallback((e: MouseEvent<HTMLElement>) => {
    if (wait.current) { clearTimeout(wait.current); wait.current = null; latest.current.two(e.clientX, e.clientY); return; }
    wait.current = setTimeout(() => { wait.current = null; latest.current.one(); }, 260);
  }, []);
}

/**
 * The light of the room is the light of the picture: a few pixels of the video, taken eight times a second and drawn over the last ones, so
 * the colours glide. It is drawn tiny and made large by the style sheet, which costs almost nothing. Before there is a picture, the event's
 * own photograph gives the light.
 */
export function LivingLight({ photo, on }: { photo?: string; on: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), [alive, setAlive] = useState(false);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!on || !c) { setAlive(false); return; }
    const t = setInterval(() => {
      const v = document.querySelector<HTMLVideoElement>('#main-video-player video');
      if (document.hidden || !v || v.readyState < 2 || !v.videoWidth) return;
      try { c.globalAlpha = .28; c.drawImage(v, 0, 0, 32, 18); setAlive(true); } catch { clearInterval(t); /* a picture we may not read: the photograph stays */ }
    }, 125);
    return () => clearInterval(t);
  }, [on]);
  return <div className="rm-air" data-alive={alive || undefined} aria-hidden="true">{photo && <img src={sized(photo, 128)} alt="" />}<canvas ref={ref} width={32} height={18} /><i /><i /><i /><i /></div>;
}

/** The velvet opens once, when the picture comes after a time of waiting. */
export function Velvet({ shut, on }: { shut: boolean; on: boolean }) {
  const was = useRef(true), [open, setOpen] = useState(0);
  useEffect(() => { if (was.current && !shut && on) setOpen((n) => n + 1); was.current = shut; }, [shut, on]);
  useEffect(() => { if (!open) return; const t = setTimeout(() => setOpen(0), 2600); return () => clearTimeout(t); }, [open]);
  return open ? <div className="rm-velvet" key={open} aria-hidden="true"><i /><i /></div> : null;
}

/** Who sits in front: you in the middle, around you whoever spoke last, the latest nearest. Nobody is made up; free seats stay free. */
export function seatsFor(messages: Said[], me: string, n: number): (Seat | null)[] {
  const last = new Map<string, Said>();
  for (const m of [...messages].sort((a, b) => (Date.parse(a.createdAt ?? '') || 0) - (Date.parse(b.createdAt ?? '') || 0))) if (m.sender && m.sender !== 'Unknown') { last.delete(m.sender); last.set(m.sender, m); }
  const mine = last.get(me), others = [...last.values()].reverse().filter((m) => m.sender !== me && !/^(you|a viewer|viewer)$/i.test(m.sender)).slice(0, n - 1);
  const row: (Seat | null)[] = Array(n).fill(null), mid = Math.floor(n / 2);
  row[mid] = { name: me, avatar: mine?.avatar, last: mine, me: true };
  others.forEach((m, i) => { const by = Math.floor(i / 2) + 1, at = mid + (i % 2 ? by : -by); if (at >= 0 && at < n) row[at] = { name: m.sender, avatar: m.avatar, last: m }; });
  return row;
}
/** How warm the room is, from the reactions of the last seven seconds. */
export const heatOf = (times: number[], now: number) => { const n = times.filter((t) => now - t < 7000).length; return n >= 18 ? 3 : n >= 10 ? 2 : n >= 4 ? 1 : 0; };

/**
 * The front row. The people who write sit under the picture, their words rise above them, and what they feel flies from their seat to the
 * stage. The more there is of it, the warmer the light in the room. Everything here is what really happens: names, words and reactions come
 * from the chat of the event.
 */
export function FrontRow({ messages, reactions, me, on, onReply, onLove, wishes, quiet, kiss }: {
  messages: Said[]; reactions: Reaction[]; me: string; on: boolean; onReply: (m: Said) => void; onLove: () => void; wishes: Wish[]; /** A curtain hangs: nothing flies before it. */ quiet: boolean; /** Where on the window the picture was touched twice. */ kiss: { x: number; y: number; n: number } | null;
}) {
  const c = useRoomCopy(), root = useRef<HTMLDivElement>(null), sky = useRef<HTMLDivElement>(null), [n, setN] = useState(9), [words, setWords] = useState<Said[]>([]), [warm, setWarm] = useState(false), [wish, setWish] = useState<Wish | null>(null), [hint, setHint] = useState(false);
  const known = useRef(new Set<string>()), begun = useRef(0), flown = useRef(new Set<number>()), times = useRef<number[]>([]), told = useRef(0);
  const seats = useMemo(() => seatsFor(messages, me || c.you, n), [messages, me, n, c.you]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const o = new ResizeObserver(([x]) => setN(x.contentRect.width < 420 ? 5 : x.contentRect.width < 640 ? 7 : x.contentRect.width < 900 ? 9 : 11));
    o.observe(el);
    // The sky over the row is exactly the picture, however high the screen lets it be.
    const player = document.getElementById('main-video-player'), p = new ResizeObserver(() => el.style.setProperty('--ph', `${player!.clientHeight}px`));
    if (player) p.observe(player);
    return () => { o.disconnect(); p.disconnect(); };
  }, []);

  // Words rise when they are new. What was written before somebody came in is in the chat and stays there.
  useEffect(() => {
    if (!begun.current) begun.current = Date.now();
    const fresh = messages.filter((m) => !known.current.has(String(m.id)));
    fresh.forEach((m) => known.current.add(String(m.id)));
    if (Date.now() - begun.current < 4500) return;
    const say = fresh.filter((m) => m.text && !m.gift && !m.videoUrl).slice(-3);
    if (!say.length) return;
    setWords((w) => [...w.filter((x) => !say.some((s) => s.sender === x.sender)), ...say].slice(-3));
    const ids = say.map((m) => m.id), t = setTimeout(() => setWords((w) => w.filter((x) => !ids.includes(x.id))), 5200);
    timers.current.push(t);
  }, [messages]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /** One feeling on its way: up from a place, a little to the side, turning, larger and gone. Drawn outside React, up to forty at a time. */
  const fly = useCallback((what: string, x: number, y: number, o: { big?: boolean; far?: number; wide?: number; paper?: string } = {}) => {
    const s = sky.current;
    if (!s || s.childElementCount > 40) return;
    const e = document.createElement('span'), side = (Math.random() - .5) * (o.wide ?? 130), up = s.clientHeight * (o.far ?? .5 + Math.random() * .42), turn = (Math.random() - .5) * 50;
    e.textContent = what; if (o.big) e.dataset.big = ''; if (o.paper) { e.className = 'rm-paper'; e.style.background = o.paper; }
    e.style.left = `${x}px`; e.style.top = `${y}px`; s.append(e);
    e.animate([
      { transform: 'translate(-50%, -20%) scale(.3)', opacity: 0 }, { transform: `translate(calc(-50% + ${side * -.12}px), ${-up * .16}px) scale(1.25) rotate(${-turn * .4}deg)`, opacity: 1, offset: .14 },
      { transform: `translate(calc(-50% + ${side * .55}px), ${-up * .62}px) scale(1) rotate(${turn * .6}deg)`, opacity: 1, offset: .62 }, { transform: `translate(calc(-50% + ${side}px), ${-up}px) scale(${o.big ? 1.5 : .8}) rotate(${turn}deg)`, opacity: 0 },
    ], { duration: 2100 + Math.random() * 900, easing: 'cubic-bezier(.25, .6, .35, 1)' }).onfinish = () => e.remove();
  }, []);

  const from = useCallback((who?: string) => {
    const s = sky.current, r = root.current;
    if (!s || !r) return null;
    const at = who ? [...r.querySelectorAll<HTMLElement>('[data-seat]')].find((x) => x.dataset.seat === who) : null, all = r.querySelectorAll<HTMLElement>('.rm-seat'), el = at ?? all[Math.floor(Math.random() * all.length)], a = s.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (at) at.animate([{ transform: 'none' }, { transform: 'translateY(-11px) scale(1.06)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    return { x: b.left - a.left + b.width / 2, y: Math.min(a.height, b.top - a.top + 6) };
  }, []);
  useEffect(() => {
    for (const r of reactions) {
      if (flown.current.has(r.id)) continue;
      flown.current.add(r.id); times.current.push(Date.now());
      if (!on || quiet) continue;
      const p = from(r.fromMe ? me || c.you : r.who);
      if (p) { fly(r.emoji, p.x, p.y, { big: r.fromMe }); if (r.fromMe) for (let i = 0; i < 2; i++) timers.current.push(setTimeout(() => fly(r.emoji, p.x, p.y), 130 * (i + 1))); }
    }
  }, [reactions, on, quiet, me, c.you, fly, from]);

  // Two touches on the picture: a heart where the finger was, and one from your seat.
  useEffect(() => {
    const s = sky.current;
    if (!kiss || !s || !on) return;
    const box = s.getBoundingClientRect(), x = kiss.x - box.left, y = kiss.y - box.top;
    fly('❤️', x, y, { big: true, far: .2, wide: 20 });
    for (let i = 0; i < 6; i++) timers.current.push(setTimeout(() => fly('❤️', x, y, { far: .16 + Math.random() * .2, wide: 240 }), 40 * i));
  }, [kiss, on, fly]);

  // The warmth is written on the room itself, where the light reads it.
  useEffect(() => {
    const room = root.current?.closest<HTMLElement>('.main-container');
    if (!room) return;
    const t = setInterval(() => {
      const now = Date.now(), h = on && !quiet ? heatOf(times.current, now) : 0;
      times.current = times.current.filter((x) => now - x < 8000);
      if (room.dataset.heat !== String(h)) room.dataset.heat = String(h);
      if (h === 3 && now - told.current > 14000) {
        told.current = now; setWarm(true); timers.current.push(setTimeout(() => setWarm(false), 3400));
        const s = sky.current;
        if (s) for (let i = 0; i < 26; i++) timers.current.push(setTimeout(() => fly('', Math.random() * s.clientWidth, s.clientHeight, { far: .5 + Math.random() * .5, wide: 200, paper: ['#E00B84', '#ffd27a', '#9cc2ff', '#fff'][i % 4] }), i * 45));
      }
    }, 600);
    return () => { clearInterval(t); delete room.dataset.heat; };
  }, [on, quiet, fly]);

  // A wish the host has approved crosses the picture now and then, one after the other.
  const shown = useMemo(() => wishes.filter((w) => w.message && w.message.length < 130 && w.visibility === 'public' && w.status === 'approved'), [wishes]);
  useEffect(() => {
    if (!on || quiet || !shown.length) return;
    let i = 0, off: ReturnType<typeof setTimeout>;
    const show = () => { setWish(shown[i++ % shown.length]); off = setTimeout(() => setWish(null), 8500); };
    const first = setTimeout(show, 12000), t = setInterval(show, 45000);
    return () => { clearTimeout(first); clearTimeout(off); clearInterval(t); setWish(null); };
  }, [on, quiet, shown]);
  // Told once on each device, when the picture is there.
  useEffect(() => {
    if (quiet) return;
    try { if (localStorage.getItem('ck-live-love')) return; } catch { return; }
    const a = setTimeout(() => { setHint(true); try { localStorage.setItem('ck-live-love', '1'); } catch { /* told again next time */ } }, 5000), b = setTimeout(() => setHint(false), 11000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [quiet]);

  return (
    <div ref={root} className="rm-row" data-no-translate="">
      <div ref={sky} className="rm-sky" aria-hidden="true" />
      {wish && !warm && <p className="rm-wish" key={wish.id}><span>{wish.message}</span><b>{wish.authorName}</b></p>}
      {warm && <p className="rm-warm" role="status">{c.warm.split(/(\*[^*]+\*)/).map((x, i) => (x[0] === '*' ? <em key={i} data-pen="">{x.slice(1, -1)}</em> : x))}</p>}
      {hint && !warm && <p className="rm-warm" data-hint="" role="status">{c.love}</p>}
      <ul aria-label={c.row}>
        {seats.map((s, i) => {
          const k = s ? words.findIndex((w) => w.sender === s.name) : -1, say = words[k];
          return (
            <li key={s ? s.name : `free-${i}`} className="rm-seat" data-me={s?.me || undefined} data-free={!s || undefined} data-seat={s?.name} data-edge={i < 2 ? 'start' : i > n - 3 ? 'end' : undefined}>
              {say && <q key={say.id} data-up={words.length - 1 - k || undefined}>{say.text}</q>}
              {s && <button type="button" className="ck-keep-radius" aria-label={s.me ? c.mine : c.answer(s.name)} title={s.me ? c.mine : s.name} onClick={() => (s.me ? onLove() : s.last && onReply(s.last))}>
                {s.avatar && !s.avatar.startsWith('data:') ? <img src={s.avatar} alt="" /> : <span style={{ background: s.me ? '#E00B84' : nameColor(s.name).fill }}>{s.name.trim().charAt(0).toUpperCase()}</span>}
              </button>}
              <i aria-hidden="true" />
              <small>{s ? (s.me ? c.you : s.name.split(' ')[0]) : ''}</small>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
