'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { localPath } from '@/lib/i18n/paths';
import { THEME_SCRIPT, themeNow, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import { useL } from '../features/words/use';
import { useCalm, useSeen } from '../landing/hooks';
import Title from '../landing/Title';
import { useAuth } from '../providers/AuthProvider';
import { reading } from './camera';
import { GUIDE_COPY, NOTES, thenOf } from './copy';
import Stage from './Stage';
import { isTour, picture, TOURS, tourOf, WHO, type Device, type TourId, type Who } from './tours';
import { useVoice } from './voice';
import Written from './Written';
import '../components/sizes.css';
import '../styles/base.css';
import './guide.css';

const Footer = dynamic(() => import('../components/footer'));
const ROLE: Record<string, Who> = { client: 'client', photographer: 'photographer', videographer: 'photographer', 'event-coordinator': 'organizer', coordinator: 'organizer' };
const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
/** The pen's circle around the tour that is playing. */
const Loop = () => <svg className="gd-loop" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path d="M58 7C22 9 4 19 5 32c1 17 46 23 98 23 54 0 92-8 92-25C195 13 150 4 96 4 70 4 44 7 30 14" /></svg>;

export default function Guide() {
  useThemedPage();
  const l = useL(), c = GUIDE_COPY[l], calm = useCalm(), { user } = useAuth(), { can, say, hush } = useVoice(l);
  const [id, setId] = useState<TourId>('photos'), [i, setI] = useState(0), [playing, setPlaying] = useState(false), [pressed, setPressed] = useState(false), [ready, setReady] = useState(false), [aloud, setAloud] = useState(false), [told, setTold] = useState(false), [run, setRun] = useState(0), [big, setBig] = useState(false), [held, setHeld] = useState(false), [device, setDevice] = useState<Device | null>(null);
  const box = useRef<HTMLDivElement>(null), seen = useSeen(box, { threshold: 0.35 }), chosen = useRef(false), timer = useRef(0), end = useRef(0);
  const t = tourOf(id), w = c.tours[id], last = t.steps.length - 1, over = i > last, n = Math.min(i, last), [scene, spot, closest] = t.steps[n], step = w.steps[n], then = thenOf(step, device ?? 'd'), more = NOTES[l][id], know = more.notes[n], after = TOURS[(TOURS.indexOf(t) + 1) % TOURS.length];

  end.current = last;
  useEffect(() => { setDevice(window.matchMedia('(max-width: 767px)').matches ? 'p' : 'd'); }, []);
  // It plays by itself once it is in view, except for people who asked for less motion.
  useEffect(() => { setPlaying(!calm); }, [calm]);

  const go = useCallback((to: number) => { window.clearTimeout(timer.current); setPressed(false); setReady(false); setTold(false); setI(Math.max(0, to)); if (to <= end.current) setRun((r) => r + 1); }, []);
  const choose = useCallback((to: TourId, show = false) => {
    chosen.current = true; setId(to); go(0); if (!calm) setPlaying(true);
    window.history.replaceState(null, '', `#${to}`);
    if (show || window.innerWidth < 768) box.current?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  }, [calm, go]);
  // A link from elsewhere opens its tour, and somebody who is logged in begins with what their own account can do.
  useEffect(() => { const look = () => { const h = window.location.hash.slice(1); if (isTour(h)) { chosen.current = true; setId(h); go(0); } }; look(); window.addEventListener('hashchange', look); return () => window.removeEventListener('hashchange', look); }, [go]);
  const role = ROLE[user?.customerType?.toLowerCase().replace(/\s+/g, '-') ?? ''];
  useEffect(() => { if (role && !chosen.current) { setId(TOURS.find((x) => x.who === role)!.id); go(0); } }, [role, go]);

  /** The circled button goes down first, then the next screen comes. */
  const press = useCallback(() => { window.clearTimeout(timer.current); if (calm) { go(i + 1); return; } setPressed(true); timer.current = window.setTimeout(() => go(i + 1), 520); }, [calm, go, i]);
  const arrive = useCallback(() => setReady(true), []);
  const turn = (by: number) => { if (by > 0) { if (over) return; if (ready && !pressed) press(); else go(i + 1); } else go(Math.min(i, last + 1) - 1); };

  useEffect(() => { if (!aloud || over || !seen) return; say(`${step[0]}. ${then} ${know.join(' ')}`, () => setTold(true)); return hush; }, [aloud, over, seen, step, then, know, say, hush]);
  useEffect(() => {
    if (!playing || !ready || over || !seen || pressed || held || (aloud && !told)) return;
    const wait = window.setTimeout(press, aloud ? 700 : Math.min(15000, reading(`${step[0]} ${then} ${know.join(' ')}`))); return () => window.clearTimeout(wait);
  }, [playing, ready, over, seen, pressed, held, aloud, told, step, then, know, press]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // The next screen is fetched while this one is read.
  useEffect(() => { const next = t.steps[n + 1]; if (ready && next && device) new Image().src = picture(next[0], device, l, themeNow()); }, [ready, t, n, device, l]);

  /** The whole window for the screen, and the whole monitor where the browser allows it. */
  const grow = (on: boolean) => {
    setBig(on);
    if (on) void document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };
  useEffect(() => {
    if (!big) return;
    const html = document.documentElement, back = () => { if (!document.fullscreenElement) setBig(false); }, esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setBig(false); }, out = (e: FocusEvent) => { if (!box.current?.contains(e.target as Node)) box.current?.querySelector<HTMLElement>('.gd-play')?.focus(); };
    html.style.overflow = 'hidden'; document.addEventListener('fullscreenchange', back); document.addEventListener('keydown', esc); document.addEventListener('focusin', out);
    return () => { html.style.overflow = ''; document.removeEventListener('fullscreenchange', back); document.removeEventListener('keydown', esc); document.removeEventListener('focusin', out); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); };
  }, [big]);

  const keys = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') { e.preventDefault(); turn(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-1); } };

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln gd" data-no-translate="">
        <section className="gd-top">
          <div className="gd-in">
            <div className="gd-say"><Title as="h1" text={c.title} /><p>{c.line}</p>
              <div className="gd-who" role="group" aria-label={c.who}>{WHO.map((x) => <button key={x} type="button" className="ln-chip" aria-pressed={t.who === x} onClick={() => choose(TOURS.find((y) => y.who === x)!.id)}>{c.by[x]}</button>)}</div>
            </div>
            <ul className="gd-list" aria-label={c.choose}>{TOURS.filter((x) => x.who === t.who).map((x) => <li key={x.id}><button type="button" aria-current={x.id === id || undefined} onClick={() => choose(x.id)}><span>{c.tours[x.id].name}{x.id === id && <Loop key={id} />}</span><small>{c.steps(x.steps.length)}</small></button></li>)}</ul>

            <div className="gd-show" ref={box} onKeyDown={keys} data-device={device ?? undefined} data-big={big || undefined}>
              <Stage run={run} c={c} l={l} device={device} scene={scene} spot={spot} closest={closest} name={step[0]} calm={calm} pressed={pressed} onReady={arrive} onPress={press} onSwipe={turn} end={over ? (
                <div className="gd-end">
                  <Title as="p" text={w.end} />
                  <a className="ln-btn ln-btn-pink" href={localPath(t.go, l)}>{w.go}</a>
                  <div><button type="button" className="ln-text" onClick={() => { go(0); setPlaying(!calm); }}>{c.again}</button><button type="button" className="ln-text" onClick={() => choose(after.id)}>{c.then} {c.tours[after.id].name}</button></div>
                </div>
              ) : undefined} />
              <div className="gd-words">
                <div className="gd-ctl ck-keep-radius">
                  <button type="button" aria-label={c.back} title={c.back} disabled={i === 0} onClick={() => turn(-1)}><Arrow back /></button>
                  <button type="button" className="gd-play" aria-label={playing && !over ? c.stop : c.play} title={playing && !over ? c.stop : c.play} onClick={() => { if (over) { go(0); setPlaying(true); } else setPlaying(!playing); }}>
                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">{playing && !over ? <path d="M8 5v14M16 5v14" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /> : <path d="M8 4.8v14.4L19.5 12Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />}</svg>
                  </button>
                  <button type="button" aria-label={c.next} title={c.next} disabled={over} onClick={() => turn(1)}><Arrow /></button>
                </div>
                <div className="gd-step" aria-live={playing ? 'off' : 'polite'} key={`${id}${n}`}><small>{c.count(n + 1, t.steps.length)}</small><h2>{step[0]}</h2><p>{then}</p>
                  {/* Somebody who points at the notes is reading them, so the tour waits. */}
                  <div className="gd-more" onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)} onPointerLeave={() => setHeld(false)}><h3>{c.know}</h3><ul className="gd-know">{know.map((x) => <li key={x}>{x}</li>)}</ul>{n === 0 && <p className="gd-need"><b>{c.need}:</b> {more.need}</p>}</div>
                </div>
                <div className="gd-set">
                  <button type="button" className="ln-btn ln-btn-2 ln-btn-line gd-big" aria-pressed={big} onClick={() => grow(!big)}><svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path d={big ? 'M8 3v5H3M12 17v-5h5M8 8 2.5 2.5M12 12l5.5 5.5' : 'M12 3h5v5M8 17H3v-5M17 3l-6 6M3 17l6-6'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>{big ? c.smaller : c.bigger}</button>
                  {can && <button type="button" className="ln-text" aria-pressed={aloud} onClick={() => { setTold(false); setAloud(!aloud); }}>{aloud ? c.quiet : c.read}</button>}
                  <div role="group" aria-label={c.device}>{(['d', 'p'] as const).map((d) => <button key={d} type="button" aria-pressed={device === d} onClick={() => { setReady(false); setDevice(d); }}>{d === 'd' ? c.computer : c.phone}</button>)}</div>
                  <small>{c.pretend}</small>
                </div>
              </div>
            </div>
          </div>
        </section>

        <Written c={c} l={l} device={device ?? 'd'} onShow={(x) => choose(x, true)} />

        <section className="gd-stuck"><div className="ln-in"><div><Title text={c.stuck} /><p>{c.stuckLine}</p></div><div className="ln-acts"><a className="ln-btn ln-btn-pink" href={localPath('/user/help-center', l)}>{c.help}</a><a className="ln-btn ln-btn-line" href={localPath('/user/contact_us', l)}>{c.write}</a></div></div></section>
      </main>
      <Footer />
    </>
  );
}
