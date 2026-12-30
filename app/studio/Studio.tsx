'use client';
import { useSay } from '@/lib/wishes/Say';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as Touch } from 'react';
import { createPortal } from 'react-dom';
import { VideoConsentStep } from '../components/live/VideoConsentStep';
import { sized } from '../user/photographers/crop';
import { canThink } from './ai';
import { ENDING } from './cards';
import { START, Studio as Engine, troubleOf, writesWell, type Choice, type Shape, type Trouble } from './engine';
import { AIRS, CARDS, FACES, LOOKS, needsCut, needsFace, PLACES } from './looks';
import { studioWords } from './words';
import './studio.css';

export interface StudioEvent { title?: string; day?: string; photo?: string | null }
export interface StudioProps {
  onClose: () => void; onSend: (video: Blob) => void; maxSeconds?: number;
  /** Ask for the social media agreement after Send, and hand the video over only once it is given. */ askConsent?: boolean;
  event?: StudioEvent; name?: string; /** The message they wrote: subtitles, and something to read from. */ words?: string; locale?: string;
  /** Inside the phone app there is no saving through the browser. */ inApp?: boolean; /** This device cannot record here; the app then opens its own camera. */ onBroken?: () => void;
}
type Tab = 'looks' | 'face' | 'place' | 'air' | 'card';
type Step = 'opening' | 'ready' | 'count' | 'rolling' | 'done' | 'trouble';

const ICON = {
  x: 'M5 5l14 14M19 5 5 19', turn: 'M20 11a8 8 0 0 0-14.3-4M4 4v4h4M4 13a8 8 0 0 0 14.3 4M20 20v-4h-4', timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4l2.5 2M9.5 2.5h5',
  music: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z', lamp: 'M12 3v2M4.6 6.6 6 8M19.4 6.6 18 8M3 14h2M19 14h2M9 17a5 5 0 1 1 6 0v2.5H9Z', ideas: 'M4 5h16v11H11l-4 4v-4H4Z',
  shape: 'M8 3h8v18H8zM3 8h2M3 16h2M19 8h2M19 16h2', pause: 'M8.5 6v12M15.5 6v12', go: 'M8 5.5v13l10.5-6.5Z', save: 'M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14',
};
const Sign = ({ d, size = 22 }: { d: keyof typeof ICON; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[d]} /></svg>;
const Penned = ({ text }: { text: string }) => <>{text.split(/(\*[^*]+\*)/).map((p, i) => (p[0] === '*' ? <em key={i}>{p.slice(1, -1)}</em> : p))}</>;
const slowLine = () => { const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection; return !!c?.saveData || /(^|-)(2g|3g)$/.test(c?.effectiveType ?? ''); };
const FLY = ['heart', 'petal', 'butterfly'];
const thing = (n: string, k = 4) => { const all = FLY.includes(n) ? 9 : 17, at = all === 9 ? k : 8 + (k - 4) * 2; return <b className="st-prop" style={{ backgroundImage: `url(/studio/props/${n}.webp)`, backgroundSize: `${all * 100}% 100%`, backgroundPosition: `${(at / (all - 1)) * 100}% 0` }} />; };

/** Records a video wish. What is drawn on the screen is what is recorded (engine.ts), and after the last word the sender's name signs it. */
export default function Studio({ onClose, onSend, maxSeconds = 90, askConsent, event, name = '', words = '', locale, inApp, onBroken }: StudioProps) {
  const say = useSay();
  const w = studioWords(locale);
  const eng = useRef<Engine | null>(null), hall = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), film = useRef<HTMLVideoElement>(null), file = useRef<HTMLInputElement>(null);
  const clock = useRef<HTMLSpanElement>(null), ring = useRef<SVGCircleElement>(null), voice = useRef<HTMLElement>(null), rail = useRef<HTMLDivElement>(null), wish = useRef<Partial<Choice>>({}), sent = useRef(false), form = useRef<Shape>('tall');
  const [step, setStep] = useState<Step>('opening'), [bad, setBad] = useState<Trouble>('none'), [tab, setTab] = useState<Tab>('looks'), [c, setC] = useState<Choice>(START), [shape, setShape] = useState<Shape>('tall'), [rich, setRich] = useState(true);
  const [timer, setTimer] = useState(3), [count, setCount] = useState(0), [music, setMusic] = useState(false), [lamp, setLamp] = useState(false), [ideas, setIdeas] = useState(false), [idea, setIdea] = useState(0);
  const [paused, setPaused] = useState(false), [ending, setEnding] = useState(false), [back, setBack] = useState(false), [asking, setAsking] = useState(false), [leaving, setLeaving] = useState(false);
  const [got, setGot] = useState<number | null>(null), [note, setNote] = useState(''), [flash, setFlash] = useState(''), [video, setVideo] = useState<{ blob: Blob; url: string } | null>(null);
  const blind = useRef(0);
  const rolling = step === 'rolling', on = step === 'ready' || step === 'count' || rolling;

  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), Math.max(4200, note.length * 110)); return () => clearTimeout(t); }, [note]);
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(''), 1100); return () => clearTimeout(t); }, [flash]);

  const open = useCallback(async (side?: 'user' | 'environment') => {
    const e = eng.current;
    if (!e) return;
    setBad('none');
    try { await e.open(side); if (eng.current !== e) return; setBack(e.side === 'environment'); setRich(e.rich); setStep((s) => (s === 'opening' || s === 'trouble' ? 'ready' : s)); } catch (x) { if (eng.current !== e) return; setBad(troubleOf(x)); setStep('trouble'); }
  }, []);

  /** Sets up one engine. "Record again" makes a new one, so nothing of the first try is left in it. */
  const begin = () => {
    const e = new Engine();
    eng.current = e;
    e.thin = slowLine(); e.size(form.current, e.thin ? 'light' : 'full');
    e.out.className = 'st-pic'; e.out.setAttribute('aria-hidden', 'true'); box.current?.prepend(e.out);
    e.onDone = (blob) => { setVideo({ blob, url: URL.createObjectURL(blob) }); setEnding(false); setStep('done'); e.sleep(); };
    e.onTick = (s) => {
      if (clock.current) clock.current.textContent = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
      ring.current?.setAttribute('stroke-dashoffset', String(100 - Math.min(100, (s / maxSeconds) * 100)));
      hall.current?.toggleAttribute('data-near', maxSeconds - ENDING - s <= 10);
    };
    e.onLevel = (v) => voice.current?.style.setProperty('--v', v.toFixed(2));
    e.onSlow = () => e.size(e.shape, 'light'); void writesWell().then((ok) => { if (!ok && eng.current === e) e.size(e.shape, 'light'); });
    // Once it is asked for again; a device that does it twice cannot record here.
    e.onBlind = () => { setEnding(false); setPaused(false); setStep('ready'); setNote(w.blind); if (++blind.current > 1) onBroken?.(); };
    e.onFail = () => { setStep('ready'); setNote(w.notNow); onBroken?.(); };
    return e;
  };

  useLayoutEffect(() => {
    begin();
    const was = document.body.style.overflow, opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden'; hall.current?.focus(); void open();
    // A picture that nobody sees is not drawn, so a hidden page rests and goes on when they come back.
    const hid = () => { const e = eng.current; if (document.hidden && e && !e.paused) { e.pause(); if (e.paused) setPaused(true); } };
    document.addEventListener('visibilitychange', hid);
    return () => { document.removeEventListener('visibilitychange', hid); document.body.style.overflow = was; const e = eng.current; eng.current = null; e?.out.remove(); e?.end(); opener?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);
  useEffect(() => { const e = eng.current; if (e) { e.choice = c; e.music = music; } }, [c, music, step]);
  useEffect(() => { const e = eng.current; if (e) e.tell = { title: event?.title ?? '', day: event?.day ?? '', name, words, love: w.love }; }, [event?.title, event?.day, name, words, w.love, step]);
  useEffect(() => { if (event?.photo) eng.current?.setPhoto(sized(event.photo, 1200)); }, [event?.photo, step]);
  // The letters of the cards must be there before they are drawn.
  useEffect(() => { for (const f of ['400 40px "Alex Brush"', '700 20px "Pragati Narrow"', '400 20px "Pragati Narrow"']) void document.fonts?.load(f).catch(() => {}); }, []);
  useEffect(() => { if (!rolling || !ideas) return; const t = setInterval(() => setIdea((i) => (i + 1) % w.ideas.length), 9000); return () => clearInterval(t); }, [rolling, ideas, w.ideas.length]);
  useEffect(() => { const r = rail.current, x = r?.querySelector<HTMLElement>('[aria-checked="true"]'); if (r && x) r.scrollTo?.({ left: x.offsetLeft - (r.clientWidth - x.offsetWidth) / 2, behavior: 'smooth' }); }, [tab, c.look, c.face, c.place, c.air, c.card, step]);

  const choose = async (n: Partial<Choice>, label?: string) => {
    const heavy = (n.face && needsFace(n.face)) || (n.place && needsCut(n.place));
    if (heavy && (!canThink() || !rich)) { setNote(w.notHere); return; }
    wish.current = { ...wish.current, ...n }; setC((o) => ({ ...o, ...n })); if (label) setFlash(label);
    try { await eng.current?.need(n, (s) => setGot(s < 1 ? s : null)); } catch {
      // Only what they still want is taken back: they may have chosen something else in the meantime.
      const off = { ...(n.face && wish.current.face === n.face ? { face: 'none' as const } : {}), ...(n.place && wish.current.place === n.place ? { place: 'none' as const } : {}) };
      setC((o) => ({ ...o, ...off })); setNote(w.notNow);
    } finally { if (heavy) setGot(null); }
  };

  const roll = async (still: () => boolean) => {
    const e = eng.current; if (!e) return; hall.current?.removeAttribute('data-near');
    await e.ready(); if (!still()) return; // they may have stopped the countdown meanwhile
    try { await e.record(maxSeconds); setPaused(false); setEnding(false); setIdea(0); setStep('rolling'); } catch { setStep('ready'); setNote(w.notNow); onBroken?.(); }
  };
  useEffect(() => { if (step !== 'count') return; if (!count) { let still = true; void roll(() => still); return () => { still = false; }; } const t = setTimeout(() => setCount(count - 1), 1000); return () => clearTimeout(t); }, [step, count]); // eslint-disable-line react-hooks/exhaustive-deps
  const press = () => {
    if (step === 'count') setStep('ready');
    else if (rolling) { if (ending) return; setPaused(false); setEnding(true); eng.current?.finish(); } else if (step === 'ready') { setCount(timer); setStep('count'); }
  };
  const hold = () => { const e = eng.current; if (!e || !rolling || ending) return; if (e.paused) { e.resume(); setPaused(false); } else { e.pause(); setPaused(true); } };
  const again = () => { const e = eng.current; e?.out.remove(); e?.end(); setVideo(null); setStep('opening'); begin(); void open(back ? 'environment' : 'user'); };
  const leave = () => { if (rolling || step === 'done') setLeaving(true); else onClose(); };
  const deliver = () => { if (!video || sent.current) return; sent.current = true; onSend(video.blob); onClose(); };
  const send = () => { film.current?.pause(); if (askConsent) setAsking(true); else deliver(); };
  const picked = (f?: File) => {
    if (!f) return;
    const url = URL.createObjectURL(f), v = document.createElement('video'); v.preload = 'metadata';
    v.onloadedmetadata = () => { if (Number.isFinite(v.duration) && v.duration > maxSeconds + .9) { URL.revokeObjectURL(url); setNote(w.long(maxSeconds)); return; } eng.current?.sleep(); setVideo({ blob: f, url }); setStep('done'); };
    v.onerror = () => { URL.revokeObjectURL(url); setNote(w.badFile); }; v.src = url;
  };
  const reshape = () => { const n: Shape = shape === 'tall' ? 'wide' : 'tall', e = eng.current; form.current = n; setShape(n); e?.size(n, e.quality); setFlash(n === 'wide' ? w.wide : w.tall); };

  // A swipe wipes to the next colour, two fingers come closer, two taps turn the camera.
  const at = useRef<{ x: number; y: number; id: number; on: boolean } | null>(null), pair = useRef(new Map<number, { x: number; y: number }>()), far = useRef(0), tap = useRef(0);
  const apart = () => { const [a, b] = [...pair.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const down = (e: Touch) => {
    pair.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pair.current.size === 2) { far.current = apart() / (eng.current?.zoom ?? 1); at.current = null; if (eng.current) eng.current.wipe = null; } else at.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false };
  };
  const move = (e: Touch) => {
    const g = eng.current; if (!g || !pair.current.has(e.pointerId)) return;
    pair.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pair.current.size === 2) { g.zoom = Math.max(1, Math.min(3, apart() / far.current)); return; }
    const s = at.current; if (!s || s.id !== e.pointerId || !rich || step === 'done') return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y, wide = g.out.clientWidth || 1, n = LOOKS.length;
    if (!s.on && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.4) { s.on = true; e.currentTarget.setPointerCapture(e.pointerId); }
    if (s.on) g.wipe = dx > 0 ? { at: Math.min(1, dx / wide), to: (c.look + n - 1) % n, right: false } : { at: Math.max(0, 1 + dx / wide), to: (c.look + 1) % n, right: true };
  };
  const up = (e: Touch) => {
    pair.current.delete(e.pointerId);
    const s = at.current, g = eng.current; at.current = null; if (!g || !s || s.id !== e.pointerId) return;
    if (!s.on) { const now = performance.now(), twice = now - tap.current < 320; tap.current = twice ? 0 : now; if (twice && on) void open(back ? 'user' : 'environment'); return; }
    const z = g.wipe; if (!z) return;
    const take = Math.abs(e.clientX - s.x) > (g.out.clientWidth || 1) * .22, goal = take === z.right ? 0 : 1, t0 = performance.now();
    const run = (t: number) => {
      const k = Math.min(1, (t - t0) / 190);
      if (k < 1) { g.wipe = { ...z, at: z.at + (goal - z.at) * (1 - (1 - k) ** 2) }; requestAnimationFrame(run); return; }
      if (take) { g.choice = { ...g.choice, look: z.to }; setC((o) => ({ ...o, look: z.to })); setFlash(w.look[LOOKS[z.to].id]); }
      g.wipe = null;
    };
    requestAnimationFrame(run);
  };
  const stopTouch = (e: Touch) => { pair.current.delete(e.pointerId); at.current = null; if (eng.current) eng.current.wipe = null; };

  const keys = (e: React.KeyboardEvent) => {
    if (asking) return;
    if (e.key === 'Escape') { e.stopPropagation(); if (leaving) setLeaving(false); else leave(); }
    if (e.key !== 'Tab' || !hall.current) return;
    const all = [...hall.current.querySelectorAll<HTMLElement>('button:not(:disabled), input, video, a[href]')].filter((x) => x.offsetParent !== null), a = document.activeElement;
    if (!all.length) return;
    if (e.shiftKey && (a === all[0] || a === hall.current)) { e.preventDefault(); all[all.length - 1].focus(); } else if (!e.shiftKey && a === all[all.length - 1]) { e.preventDefault(); all[0].focus(); }
  };

  const pick = <T extends string>(all: readonly T[], now: T, names: Record<T, string>, set: (v: T, label?: string) => void, pic: (v: T) => React.ReactNode) => all.map((v) => (
    <button key={v} type="button" role="radio" aria-checked={now === v} className="st-it" onClick={() => set(v, v === 'none' ? undefined : names[v])}><i data-none={v === 'none' || undefined}>{v === 'none' ? null : pic(v)}</i><span>{names[v]}</span></button>
  ));
  const room = (v: string) => <b className={`st-room st-${v}`} />;
  const items = {
    looks: () => LOOKS.map((l, i) => <button key={l.id} type="button" role="radio" aria-checked={c.look === i} className="st-it" onClick={() => void choose({ look: i }, w.look[l.id])}><i><canvas width={104} height={104} ref={(el) => { if (eng.current) eng.current.thumbs[i] = el; }} /></i><span>{w.look[l.id]}</span></button>),
    face: () => pick(FACES, c.face, w.face, (v, l) => void choose({ face: v }, w.hint[v] ?? l), (v) => (v === 'glow' ? <b className="st-lips" /> : v === 'smile' ? <>{thing('heart', 3)}<b className="st-gold" /></> : v === 'kiss' ? thing('heart', 5) : v === 'eyes' ? <b className="st-eye" /> : thing(v, v === 'butterfly' ? 6 : 5))),
    place: () => pick(PLACES.filter((p) => p !== 'event' || !!event?.photo), c.place, w.place, (v, l) => void choose({ place: v }, l), (v) => (v === 'event' ? <img src={sized(event!.photo!, 128)} alt="" /> : room(v))),
    air: () => pick(AIRS, c.air, w.air, (v, l) => void choose({ air: v }, l), (v) => (v === 'petals' ? thing('petal') : v === 'love' ? thing('heart') : room(v))),
    card: () => pick(CARDS, c.card, w.card, (v, l) => void choose({ card: v }, l), (v) => (v === 'garden' ? thing('roses') : room(v))),
  };
  const used = { looks: false, face: c.face !== 'none', place: c.place !== 'none', air: c.air !== 'none', card: c.card !== 'none' };
  const tool = (d: keyof typeof ICON, label: string, pressed: boolean | undefined, act: () => void, extra?: string) => <button type="button" className="st-tool" aria-pressed={pressed} aria-label={extra ? `${label}: ${extra}` : label} onClick={act}><Sign d={d} /><span>{label}{d === 'timer' && timer ? ` ${timer}` : ''}</span></button>;

  return createPortal(
    <div ref={hall} className="st ck-keep-radius" role="dialog" aria-modal="true" aria-label={say(w.title)} tabIndex={-1} data-step={step} data-shape={shape} data-tab={tab} data-lamp={(lamp && !back && on) || undefined} data-no-translate="" onKeyDown={keys}>
      {event?.photo && <img className="st-far" src={sized(event.photo, 128)} alt="" aria-hidden="true" />}
      <div className="st-box" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={stopTouch}>
        {step === 'opening' && <p className="st-wait" role="status">{w.opening}</p>}
        {step === 'count' && <b key={count} className="st-count" role="status" aria-label={count ? undefined : w.opening}>{count || '…'}</b>}
        {flash && step !== 'count' && <em key={flash} className="st-name" aria-hidden="true">{flash}</em>}
        {ideas && on && <p key={rolling ? idea : 'w'} className="st-idea">{words.trim() || w.ideas[rolling ? idea : 0]}</p>}
        {got !== null && <p className="st-got" role="status">{w.fetching(Math.round(got * 100))}</p>}
        {step === 'done' && video && <video ref={film} className="st-pic" src={video.url} autoPlay loop playsInline controls aria-label={w.play} />}
      </div>

      {step === 'trouble' && (
        <div className="st-bad" role="alert">
          <h2><Penned text={w.bad[bad][0]} /></h2><p>{w.bad[bad][1]}</p>
          <div><button type="button" className="st-btn st-pink" onClick={() => { setStep('opening'); void open(); }}>{w.retry}</button><button type="button" className="st-btn" onClick={() => file.current?.click()}>{w.pick}</button></div>
        </div>
      )}

      <header className="st-top">
        <button type="button" className="st-round" aria-label={w.close} onClick={leave}><Sign d="x" size={20} /></button>
        {rolling && <p className="st-clock" data-paused={paused || undefined}><i ref={voice} /><span ref={clock}>0:00</span></p>}
        {event?.title && on && !rolling && <p className="st-for">{event.title}</p>}
      </header>

      {on && (
        <div className="st-tools">
          {tool('turn', w.tools.turn, undefined, () => void open(back ? 'user' : 'environment'))}
          {!rolling && tool('timer', w.tools.timer, timer > 0, () => setTimer(timer === 3 ? 10 : timer ? 0 : 3), timer ? `${timer}` : w.off)}
          {!rolling && tool('music', w.tools.music, music, () => setMusic(!music))}
          {!back && tool('lamp', w.tools.lamp, lamp, () => setLamp(!lamp))}
          {tool('ideas', w.tools.ideas, ideas, () => setIdeas(!ideas))}
          {!rolling && tool('shape', w.tools.shape, shape === 'wide', reshape, shape === 'wide' ? w.wide : w.tall)}
        </div>
      )}

      {on && (
        <footer className="st-low">
          {rich && !rolling && (
            <>
              {tab === 'looks' && c.look > 0 && (
                <div className="st-by">
                  <label>{w.strength}<input type="range" min={0} max={100} value={Math.round(c.by * 100)} onChange={(e) => setC((o) => ({ ...o, by: +e.target.value / 100 }))} style={{ '--p': `${c.by * 100}%` } as CSSProperties} /></label>
                  <label>{w.skin}<input type="range" min={0} max={85} value={Math.round(c.skin * 100)} onChange={(e) => setC((o) => ({ ...o, skin: +e.target.value / 100 }))} style={{ '--p': `${(c.skin / .85) * 100}%` } as CSSProperties} /></label>
                </div>
              )}
              <div ref={rail} className="st-rail" role="radiogroup" aria-label={w.tabs[tab]}>{items[tab]()}</div>
              <div className="st-tabs" role="group" aria-label={say(w.title)}>{(Object.keys(w.tabs) as Tab[]).map((t) => <button key={t} type="button" aria-pressed={tab === t} data-on={used[t] || undefined} onClick={() => setTab(t)}>{w.tabs[t]}</button>)}</div>
            </>
          )}
          <div className="st-go">
            {rolling ? <button type="button" className="st-round st-big" onClick={hold} disabled={ending} aria-label={paused ? w.go : w.pause}><Sign d={paused ? 'go' : 'pause'} size={26} /></button> : <button type="button" className="st-text" onClick={() => file.current?.click()}>{w.pick}</button>}
            <button type="button" className="st-shut" onClick={press} disabled={ending} aria-label={rolling ? w.stop : w.start}>
              <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /><circle ref={ring} cx="50" cy="50" r="46" pathLength={100} strokeDasharray="100" strokeDashoffset="100" /></svg><i />
            </button>
            <span className="st-side">{rolling ? '' : `${maxSeconds} s`}</span>
          </div>
        </footer>
      )}

      {step === 'done' && video && (
        <footer className="st-end">
          <h2>{w.done[0]} <em>{w.done[1]}</em></h2><p>{w.doneLine}</p>
          <div>
            <button type="button" className="st-btn st-pink" onClick={send}>{w.send}</button><button type="button" className="st-btn" onClick={again}>{w.again}</button>
            {!inApp && <a className="st-btn" href={video.url} download={`connekyt-wish.${video.blob.type.includes('mp4') ? 'mp4' : 'webm'}`}><Sign d="save" size={18} />{w.save}</a>}
          </div>
        </footer>
      )}
      <input ref={file} type="file" accept="video/*" hidden onChange={(e) => { picked(e.target.files?.[0]); e.target.value = ''; }} />
      {note && <p className="st-note" role="status">{note}</p>}
      {leaving && (
        <div className="st-leave" role="alertdialog" aria-modal="true" aria-labelledby="st-leave">
          <div><h2 id="st-leave"><Penned text={w.leave[0]} /></h2><p>{w.leave[1]}</p><div><button type="button" autoFocus className="st-btn st-pink" onClick={() => setLeaving(false)}>{w.leaveNo}</button><button type="button" className="st-btn" onClick={onClose}>{w.leaveYes}</button></div></div>
        </div>
      )}
      {asking && <VideoConsentStep onBack={() => setAsking(false)} onAgree={deliver} />}
    </div>,
    document.body,
  );
}
