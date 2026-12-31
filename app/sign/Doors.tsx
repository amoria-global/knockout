'use client';
import { useRef, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { useSignCopy } from './copy';
import { useWords } from './words';
import { Pen } from './Frame';
import { Hang, Thing } from './Stage';
import { ROLES, type Role } from './useSign';

/** Who somebody is, shown by what they will get: three walls to choose from. The one that is taken grows into the wall of the next page. */
export default function Doors({ onPick, onLogin }: { onPick: (r: Role) => void; onLogin: () => void }) {
  const c = useSignCopy(), w = useWords(), gone = useRef(false);
  const pick = (r: Role) => (e: MouseEvent<HTMLButtonElement>) => {
    if (gone.current) return; gone.current = true;
    const wall = e.currentTarget.querySelector<HTMLElement>('.st'), d = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void>; finished: Promise<void> } };
    if (!wall || !d.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { onPick(r); return; }
    wall.style.viewTransitionName = 'wall';
    const turn = d.startViewTransition(() => { flushSync(() => onPick(r)); window.scrollTo(0, 0); });
    turn?.ready?.catch(() => {}); turn?.finished?.catch(() => {}); // given up when the tab is left; the page has changed all the same
  };
  return (
    <>
      <h1><Pen text={w.who} /></h1><p>{w.whoLine}</p>
      <div className="si-doors">
        {ROLES.map((r) => (
          <button key={r} type="button" onClick={pick(r)}>
            <span className="st" data-kind={r} aria-hidden="true"><i className="st-light" /><i className="st-wire" /><Hang at={r === 'Client' ? 1.6 : -1.6} reach={260} className="st-one">{r !== 'Coordinator' && <i className="st-peg" />}<Thing kind={r} done={4} /></Hang></span>
            <span className="si-door"><b>{c.roles[r]}</b>{c.roleLines[r]}</span>
          </button>
        ))}
      </div>
      <p className="si-end">{c.haveOne} <button type="button" className="ln-text" onClick={onLogin}>{c.login}</button><span className="si-gap" />{w.watchOnly} <a href="/user/events">{w.watchGo}</a></p>
    </>
  );
}
