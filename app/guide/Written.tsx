'use client';
import { useEffect, useRef } from 'react';
import { localPath } from '@/lib/i18n/paths';
import Title from '../landing/Title';
import { aim, lineOf, ring, through } from './camera';
import { NOTES, thenOf, type GuideWords } from './copy';
import { boxOf } from './spots';
import { picture, TOURS, WHO, type Device, type TourId } from './tours';

/** A little window onto the button a step speaks of. Both themes are there, and the browser fetches only the one it shows, when its tour is opened. */
function Peek({ scene, spot, device, l }: { scene: string; spot: string; device: Device; l: string }) {
  const b = boxOf(scene, device, l, spot); if (!b) return null;
  const W = 168, H = 105, shape = (W / H) / (device === 'd' ? 1.6 : 0.5), cam = aim(b, device === 'd' ? [1.5, 3.2, 0.5] : [1, 1.5, 0.6], shape), style = { width: `${cam.z * 100}%`, left: `${cam.x * 100}%`, top: `${cam.y * 100}%` };
  const d = lineOf(ring(through(b, cam, shape), W, H, 5));
  return (
    <span className="gd-peek" aria-hidden="true">
      <img className="gd-day" src={picture(scene, device, l, 'light')} alt="" loading="lazy" style={style} /><img className="gd-night" src={picture(scene, device, l, 'dark')} alt="" loading="lazy" style={style} />
      <svg viewBox={`0 0 ${W} ${H}`}><path d={d} /><path d={d} /></svg>
    </span>
  );
}

/** All tours in words, in the page from the start: for reading, for printing, for a screen reader and for search engines. */
export default function Written({ c, l, device, onShow }: { c: GuideWords; l: 'en' | 'fr' | 'es'; device: Device; onShow: (id: TourId) => void }) {
  const list = useRef<HTMLDivElement>(null);
  // On paper nothing can be opened, so everything is.
  useEffect(() => {
    let shut: HTMLDetailsElement[] = [];
    const before = () => { shut = [...(list.current?.querySelectorAll('details:not([open])') ?? [])] as HTMLDetailsElement[]; shut.forEach((d) => { d.open = true; }); }, after = () => shut.forEach((d) => { d.open = false; });
    window.addEventListener('beforeprint', before); window.addEventListener('afterprint', after); return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); };
  }, []);
  return (
    <section className="gd-book">
      <div className="ln-in">
        <div className="gd-head"><Title text={c.written} /><p>{c.writtenLine}</p></div>
        <div className="gd-all" ref={list}>{WHO.map((who) => (
          <div key={who}><h3>{c.by[who]}</h3>
            <div className="ln-faq">{TOURS.filter((t) => t.who === who).map((t) => { const w = c.tours[t.id], more = NOTES[l][t.id]; return (
              <details key={t.id}><summary>{w.name}</summary>
                <p className="gd-need"><b>{c.need}:</b> {more.need}</p>
                <ol>{w.steps.map((s, i) => <li key={i}><Peek scene={t.steps[i][0]} spot={t.steps[i][1]} device={device} l={l} /><div><h4>{s[0]}</h4><p>{thenOf(s, device)}</p><ul className="gd-know">{more.notes[i].map((x) => <li key={x}>{x}</li>)}</ul></div></li>)}</ol>
                <div className="ln-acts"><button type="button" className="ln-btn ln-btn-navy" onClick={() => onShow(t.id)}>{c.show}</button><a className="ln-text" href={localPath(t.go, l)}>{w.go}</a></div>
              </details>
            ); })}</div>
          </div>
        ))}</div>
      </div>
    </section>
  );
}
