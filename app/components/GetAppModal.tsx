'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { GET_APP_PAGE_URL, type MobilePlatform } from '@/lib/qr/eventQr';
import { useLanguage } from '../providers/LanguageProvider';
import QrCodeSvg from './QrCodeSvg';
import { useSiteCopy } from './siteCopy';
import { StoreBadges } from './StoreBadges';
import './sizes.css';
import './getApp.css';

interface GetAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  userPlatform?: MobilePlatform;
}

const SCENES = ['find', 'live', 'alert'] as const;
type Scene = (typeof SCENES)[number];
/** One guest in four photos, with the middle of the face in each and how wide it is, 0 to 1 of the frame. */
const FOUND: [string, number, number, number][] = [['g1', 0.51, 0.35, 0.66], ['g2', 0.38, 0.475, 0.7], ['g4', 0.46, 0.47, 0.86], ['g5', 0.5, 0.375, 0.71]];
/** What each scene lights the stage with. */
const GLOW: Record<Scene, string> = { find: '/landing/wg2.webp', live: '/landing/ev-wedding.webp', alert: '/landing/ev-birthday.webp' };
const STAY = 4600;

/** The app, offered as a phone that stands up out of the window and shows what it does with our own films and photos. */
export default function GetAppModal({ isOpen, onClose, userPlatform = null }: GetAppModalProps) {
  const { getApp: c } = useSiteCopy();
  const { locale } = useLanguage();
  const [scene, setScene] = useState<Scene>('find');
  /** Goes on by itself until somebody chooses, or asks for less motion. */
  const [runs, setRuns] = useState(true);
  const [calm, setCalm] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const shut = useRef(onClose);
  useEffect(() => { shut.current = onClose; });

  useEffect(() => {
    if (!isOpen) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setCalm(true); setRuns(false); }
    const opener = document.activeElement as HTMLElement | null;
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheet.current?.focus();
    // The later scenes are fetched now, so none of them opens empty.
    for (const src of Object.values(GLOW)) new Image().src = src;
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { shut.current(); return; }
      if (e.key !== 'Tab' || !sheet.current) return;
      const all = [...sheet.current.querySelectorAll<HTMLElement>('a[href], button')];
      const at = document.activeElement, first = all[0], last = all[all.length - 1];
      if (e.shiftKey && (at === first || at === sheet.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', keys);
    return () => { window.removeEventListener('keydown', keys); document.body.style.overflow = was; opener?.focus?.(); };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !runs) return;
    const t = window.setTimeout(() => setScene((s) => SCENES[(SCENES.indexOf(s) + 1) % SCENES.length]), STAY);
    return () => window.clearTimeout(t);
  }, [isOpen, runs, scene]);

  if (!isOpen) return null;
  const now = new Date();

  return (
    <div className="ga-overlay" data-no-translate="" onClick={onClose}>
      <div ref={sheet} className="ga-sheet" role="dialog" aria-modal="true" aria-labelledby="get-app-modal-title" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="ga-say">
          <h2 id="get-app-modal-title">{c.title} <em>{c.pen}</em>.</h2>
          <p>{c.line}</p>
          <ul className="ga-scenes" aria-label={c.pick}>
            {SCENES.map((s) => (
              <li key={s}>
                <button type="button" className="ck-keep-radius" aria-pressed={scene === s} data-runs={runs || undefined} style={{ '--stay': `${STAY}ms` } as CSSProperties} onClick={() => { setRuns(false); setScene(s); }}>{c.scenes[s]}</button>
              </li>
            ))}
          </ul>
          <div className="ga-get">
            {!userPlatform && <div className="ga-qr"><QrCodeSvg value={GET_APP_PAGE_URL} size={116} fgColor="#083A85" /></div>}
            <div>
              <p>{userPlatform ? c.free : c.scan}</p>
              <StoreBadges size="md" first={userPlatform === 'android' ? 'android' : 'ios'} />
            </div>
          </div>
        </div>

        <div className="ga-stage" aria-hidden="true">
          <div className="ga-glow"><img key={scene} src={GLOW[scene]} alt="" /></div>
          <div className="ga-phone">
            <div className="ga-screen" key={scene} data-scene={scene}>
              {scene === 'find' && (
                <>
                  <p className="ga-found"><img src="/landing/face-graduate.webp" alt="" /><b>{c.found}</b></p>
                  <div className="ga-wall">
                    {FOUND.map(([id, x, y, w], i) => (
                      <span key={id} style={{ '--i': i } as CSSProperties}><img src={`/landing/w${id}.webp`} alt="" /><i style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%` }} /></span>
                    ))}
                  </div>
                </>
              )}
              {scene === 'live' && (
                <>
                  <video src={calm ? undefined : '/landing/ev-wedding.mp4'} poster="/landing/ev-wedding.webp" autoPlay muted loop playsInline />
                  <b className="ga-live">{c.live}</b>
                  <div className="ga-wishes">{c.wishes.map((w, i) => <span key={w} style={{ '--i': i } as CSSProperties}>{w}</span>)}</div>
                </>
              )}
              {scene === 'alert' && (
                <>
                  <img className="ga-back" src="/landing/ev-birthday.webp" alt="" />
                  <p className="ga-clock">{new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)}<small>{new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}</small></p>
                  <p className="ga-note"><img src="/logo-192.png" alt="" /><span><b>{c.ready}</b>{c.readyLine}</span></p>
                </>
              )}
            </div>
          </div>
          <small className="ga-sample">{c.sample}</small>
        </div>

        <button type="button" className="ga-close" onClick={onClose} aria-label={c.close}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m2 2 12 12M14 2 2 14" /></svg>
        </button>
      </div>
    </div>
  );
}
