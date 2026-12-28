'use client';
import { useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import { FaApple } from 'react-icons/fa6';
import type { MobilePlatform } from '@/lib/qr/eventQr';
import { useSiteCopy } from './siteCopy';
import { PlayGlyph } from './StoreBadges';
import './sizes.css';
import './installSheet.css';

const SCENES = ['find', 'live', 'ready'] as const;
type Scene = (typeof SCENES)[number];
const STAY = 4800;

/** What they came for comes first: a stream opens on the singer, Find My Photos on the face. */
export function firstScene(pathname: string): Scene {
  if (/live-?stream|pay-to-watch|view-event|join-event/.test(pathname)) return 'live';
  if (/find-my-photos|browse-photos|albums\/free/.test(pathname)) return 'find';
  return /^\/user\/events\/(?!photobooks)/.test(pathname) ? 'live' : 'ready';
}

/**
 * The app, offered on a phone: three pictures that follow each other like a story, and under them one button. It leaves the page in sight
 * above it and goes with a pull downwards, the cross or a touch beside it. When it is offered and what the buttons do is decided in
 * AppInstallWizard.tsx.
 */
export default function InstallSheet({ phase, platform, pathname, fromQr, store, onStore, onOpenApp, onWeb }: {
  phase: 'welcome' | 'checking' | 'missing' | 'returned'; platform: Exclude<MobilePlatform, null>; pathname: string; fromQr: boolean; store: string;
  onStore: (e?: SyntheticEvent) => void; onOpenApp: () => void; onWeb: () => void;
}) {
  const { install: c, getApp: g } = useSiteCopy();
  const [scene, setScene] = useState<Scene>(() => firstScene(pathname));
  const [runs, setRuns] = useState(true);
  const box = useRef<HTMLDivElement>(null), leave = useRef(onWeb), pull = useRef<{ from: number; by: number } | null>(null);
  useEffect(() => { leave.current = onWeb; });

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) setRuns(false);
    const opener = document.activeElement as HTMLElement | null, was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus({ preventScroll: true });
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { leave.current(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)')], at = document.activeElement, first = all[0], last = all[all.length - 1];
      if (e.shiftKey && (at === first || at === box.current)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('keydown', keys); document.body.style.overflow = was; opener?.focus?.({ preventScroll: true }); };
  }, []);

  const by = (n: number) => SCENES[(SCENES.indexOf(scene) + n + SCENES.length) % SCENES.length];
  useEffect(() => {
    if (!runs || phase !== 'welcome') return;
    const h = window.setTimeout(() => setScene((s) => SCENES[(SCENES.indexOf(s) + 1) % SCENES.length]), STAY);
    return () => window.clearTimeout(h);
  }, [runs, phase, scene]);

  const storeName = platform === 'ios' ? 'App Store' : 'Google Play';
  const line = { welcome: fromQr ? c.fromCode : c.fromLink, checking: c.wait, missing: c.missingLine, returned: c.backLine }[phase];

  return (
    <div className="aw" data-no-translate="" onClick={(e) => { if (e.target === e.currentTarget) onWeb(); }}>
      <div ref={box} className="aw-box" role="dialog" aria-modal="true" aria-labelledby="aw-t" tabIndex={-1}>
        <div className="aw-stage"
          onTouchStart={(e) => { pull.current = { from: e.touches[0].clientY, by: 0 }; }}
          onTouchMove={(e) => { const p = pull.current; if (!p || !box.current) return; p.by = Math.max(0, e.touches[0].clientY - p.from); box.current.style.transition = 'none'; box.current.style.translate = `0 ${p.by}px`; }}
          onTouchEnd={() => { const p = pull.current; pull.current = null; if (!box.current) return; box.current.style.transition = ''; if (p && p.by > 90) onWeb(); else box.current.style.translate = ''; }}
          onClick={(e) => { if ((e.target as Element).closest('button')) return; const r = e.currentTarget.getBoundingClientRect(); setRuns(false); setScene(by(e.clientX < r.left + r.width / 3 ? -1 : 1)); }}>
          {SCENES.map((s) => (
            <div key={s} className="aw-scene" data-on={scene === s || undefined} aria-hidden="true">
              <img src={`/install/${s}.webp`} alt="" width={1080} height={1108} draggable={false} fetchPriority={scene === s ? 'high' : 'low'} />
              {s === 'find' && scene === s && <i className="aw-face" />}
            </div>
          ))}
          {scene === 'live' && <b className="aw-live" aria-hidden="true">{g.live}</b>}
          {scene === 'ready' && <p className="aw-note" aria-hidden="true"><img src="/logo-192.png" alt="" width={38} height={38} /><span><b>{g.ready}</b>Connekyt</span></p>}
          <div className="aw-bars">
            {SCENES.map((s) => <button key={s} type="button" className="ck-keep-radius" aria-pressed={scene === s} data-runs={(runs && phase === 'welcome') || undefined} aria-label={c.show(c.scenes[s][0])} style={{ '--stay': `${STAY}ms` } as CSSProperties} onClick={() => { setRuns(false); setScene(s); }}><i /></button>)}
          </div>
          <p className="aw-say" key={scene}><b>{c.scenes[scene][0]}</b>{c.scenes[scene][1]}</p>
          <button type="button" className="aw-x" onClick={onWeb} aria-label={g.close}><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m2 2 12 12M14 2 2 14" /></svg></button>
        </div>

        <div className="aw-get">
          <div className="aw-head" aria-live="polite">
            <img src="/logo-192.png" alt="" width={60} height={60} />
            <div>
              <h2 id="aw-t">{phase === 'welcome' ? <>{c.title}{c.title.endsWith('’') ? '' : ' '}<em>{c.pen}</em>.</> : { checking: c.looking, missing: c.missing, returned: c.back }[phase]}</h2>
              <p>{line}</p>
            </div>
          </div>
          {phase === 'returned' ? <button type="button" className="aw-main" onClick={onOpenApp}>{c.openApp}</button>
            : phase === 'checking' ? <button type="button" className="aw-main" disabled>{c.opening}</button>
              : <a className="aw-main" href={store} onClick={onStore} rel="noopener">{platform === 'ios' ? <FaApple size={24} aria-hidden="true" /> : <PlayGlyph size={22} />}{c.get(storeName)}</a>}
          <div className="aw-more">
            {phase !== 'checking' && <button type="button" onClick={phase === 'returned' ? () => onStore() : onOpenApp}>{phase === 'returned' ? c.notYet(storeName) : phase === 'missing' ? c.again : c.have}</button>}
            <button type="button" onClick={onWeb}>{c.web}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
