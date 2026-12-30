'use client';
import { useSay } from '@/lib/wishes/Say';
import { useState } from 'react';
import type { PublicEvent } from '@/lib/APIs/public';
import { eventStartMs } from '@/lib/events/eventStatus';
import { sized } from '../user/photographers/crop';
import Clock from './Clock';
import { useEventsCopy } from './copy';
import { hrefOf, photosOf, stateOf } from './facts';
import { useRoomCopy, type CurtainKind } from './roomCopy';
import '../components/sizes.css';
import '../styles/base.css';
import './room.css';

export interface RoomFacts { id: string; title?: string; photo?: string; eventStatus?: string; eventDate?: string; eventStartTime?: string; endTime?: string; hasPurchasedAccess?: boolean; whepUrl?: string }
/**
 * Which curtain hangs before the player, or null when there is a picture to see. The order matters: what is over is over for everybody,
 * a seat that is taken comes before one that is free, and "starting" is only for somebody who is in.
 */
export function curtainFor(e: RoomFacts, s: { granted: boolean; checking: boolean; paidEvent: boolean; codeEvent: boolean; deviceError: string | null; overlay: string | null }): CurtainKind | null {
  const state = stateOf({ ...e, startTime: e.eventStartTime, hasLiveStream: true } as unknown as PublicEvent);
  if (state === 'CANCELLED') return 'off';
  // A host who pauses after the hour that was planned is not through: the row says "published" then, and only the word "completed" ends it.
  const rest = s.overlay === 'paused' && (e.eventStatus || '').toUpperCase() === 'PUBLISHED';
  if ((state === 'ENDED' && !rest) || s.overlay === 'ended') return 'ended';
  if (s.deviceError) return /^Reconnecting/.test(s.deviceError) ? 'line' : 'taken';
  if (!s.granted) return s.checking ? 'checking' : s.paidEvent ? (e.hasPurchasedAccess ? 'waiting' : 'pass') : s.codeEvent ? 'code' : 'checking';
  if (s.overlay === 'paused') return 'paused';
  // Some rows stay "published" while the host is already on air. A picture after the start counts more than the word.
  if (state === 'UPCOMING') return e.whepUrl && (eventStartMs({ eventDate: e.eventDate, startTime: e.eventStartTime }) ?? Infinity) <= Date.now() ? null : 'soon';
  return e.whepUrl ? null : s.checking ? 'checking' : 'starting';
}

/** The curtain: the event's own picture, one sentence about what is happening, and the one or two things that can be done meanwhile. */
export default function Curtain({ kind, e, code, onCode, onGo, busy, wrong, onHave, onHere, onWish, onRate }: {
  kind: CurtainKind; e: RoomFacts; code: string; onCode: (v: string) => void; onGo: () => void; busy: boolean; wrong?: string; onHave: () => void; onHere: () => Promise<void>; onWish?: () => void; onRate?: () => void;
}) {
  const say = useSay();
  const c = useRoomCopy(), w = useEventsCopy().c, [trying, setTrying] = useState(false), [head, line] = c[kind], starts = kind === 'soon' && e.eventStartTime ? eventStartMs({ eventDate: e.eventDate, startTime: e.eventStartTime }) : null;
  return (
    // The player behind plays and pauses at a click; nothing that is touched here may reach it.
    <div className="ln rm-curtain" data-kind={kind} data-no-translate="" onClick={(x) => x.stopPropagation()} onTouchStart={(x) => x.stopPropagation()}>
      {e.photo && <img src={sized(e.photo, 828)} alt="" />}
      <div role="status">
        {(kind === 'starting' || kind === 'checking' || kind === 'line') && <i className="rm-bars" aria-hidden="true"><b /><b /><b /><b /><b /></i>}
        {starts && <Clock to={starts} c={w} />}
        <h2>{head.split(/(\*[^*]+\*)/).map((x, i) => (x[0] === '*' ? <em key={i} className="ln-ink rm-ink">{x.slice(1, -1)}</em> : x))}</h2>
        <p>{line}</p>
        {kind === 'code' && (
          <form className="rm-code" onSubmit={(x) => { x.preventDefault(); onGo(); }}>
            <input value={code} onChange={(x) => onCode(x.target.value)} placeholder={c.label} aria-label={c.label} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="go" />
            <button type="submit" className="ln-btn ln-btn-pink" disabled={busy || !code.trim()}>{busy ? c.busy : c.go}</button>
          </form>
        )}
        {wrong && <p className="rm-wrong" role="alert">{wrong}</p>}
        <div className="ln-acts">
          {kind === 'pass' && <><a className="ln-btn ln-btn-pink" href={`/user/events/join-package?id=${encodeURIComponent(e.id)}`}>{c.get}</a><button type="button" className="ln-btn rm-glass" onClick={onHave}>{c.have}</button></>}
          {kind === 'taken' && <button type="button" className="ln-btn ln-btn-pink" disabled={trying} onClick={() => { setTrying(true); void onHere().finally(() => setTrying(false)); }}>{trying ? c.busy : c.here}</button>}
          {(kind === 'soon' || kind === 'waiting') && onWish && <button type="button" className="ln-btn ln-btn-pink" onClick={onWish}>{say(c.wish)}</button>}
          {kind === 'ended' && <><a className="ln-btn ln-btn-pink" href={photosOf({ id: e.id, title: e.title })}>{c.photos}</a>{onRate && <button type="button" className="ln-btn rm-glass" onClick={onRate}>{c.rate}</button>}</>}
          {(kind === 'ended' || kind === 'off') && <a className="ln-btn rm-glass" href="/user/events">{c.others}</a>}
          {(kind === 'soon' || kind === 'waiting' || kind === 'code') && <a className="ln-btn rm-glass" href={hrefOf(e)}>{c.event}</a>}
        </div>
      </div>
    </div>
  );
}
