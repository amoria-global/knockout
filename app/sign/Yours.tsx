'use client';
import { getDashboardUrlWithToken } from '@/lib/utils/dashboard-url';
import Icon, { type Sign } from '../explore/Icon';
import { useWords, type Kind } from './words';
import Frame, { Pen } from './Frame';

/** Which of the things on the wire belongs to an account. */
export const kindOf = (type?: string | null): Kind => { const t = (type ?? '').toLowerCase(); return t.includes('coordinator') ? 'Coordinator' : t === 'photographer' || t === 'videographer' ? 'Photographer' : t === 'viewer' ? 'Viewer' : t === 'client' || t === 'user' ? 'Client' : 'face'; };

/** The moment an account is open: what was made is ready, and the first thing to do is one press away instead of an empty dashboard. */
export default function Yours({ kind, name }: { kind: 'Client' | 'Coordinator'; name: string }) {
  const w = useWords(), home = getDashboardUrlWithToken(kind) || '/user/events', at = (path: string) => { try { return new URL(path, home).toString(); } catch { return home; } };
  const ways: [string, string, Sign][] = kind === 'Client' ? [['find', '/user/find-my-photos', 'search'], ['book', '/user/photographers', 'camera'], ['watch', '/user/events', 'play']] : [['plan', at('/user/event-coordinator/events'), 'plus'], ['team', '/user/photographers', 'camera'], ['watch', '/user/events', 'play']];
  return (
    <Frame make={{ kind, done: 4, name }} say={w.say[kind][3]}>
      <h1><Pen text={w.yours[kind][0]} /></h1><p role="status">{w.yours[kind][1]}</p>
      <ul className="si-goes">{ways.map(([k, href, icon]) => <li key={k}><a href={href}><i><Icon name={icon} /></i><span><b>{w.goes[k][0]}</b>{w.goes[k][1]}</span></a></li>)}</ul>
      <p className="si-end"><a href={home}>{w.goes.dash[0]}</a></p>
    </Frame>
  );
}
