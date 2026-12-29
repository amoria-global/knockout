'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { getPublicEventById, type PublicEvent } from '@/lib/APIs/public';
import { validateStreamToken } from '@/lib/APIs/streams/route';
import { useLive } from '@/lib/live/liveNow';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import Icon from '../explore/Icon';
import { useLanguage } from '../providers/LanguageProvider';
import { sized } from '../user/photographers/crop';
import { useEventsCopy } from './copy';
import { ALL, dayIn, fits, hrefOf, inOrder, needsCode, stateOf } from './facts';
import { usePassCopy } from './passCopy';
import Stage from './Stage';
import '../components/sizes.css';
import '../styles/base.css';
import './list.css';
import './event.css';
import './pass.css';

/** Where a link that somebody pasted leads, as long as it is one of ours: the event's page, or null. */
export function wayOf(typed: string): string | null {
  const t = typed.trim();
  if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(t)) return hrefOf({ id: t });
  try {
    const u = new URL(/^https?:/i.test(t) ? t : `https://${t}`);
    if (!/(^|\.)connekyt\.com$/i.test(u.hostname) && u.hostname !== window.location.hostname) return null;
    return /^(\/(en|fr|es|rw|sw))?\/(user\/events|wish|scan|e)\//.test(u.pathname) ? u.pathname + u.search : null;
  } catch { return null; }
}

/**
 * The door. With ?id= it stands before one free event, whose host gives a code to everybody who is invited. Without it, somebody was told
 * "join us" and has a link or only a name. An event that costs something is never sold here: that is what the pass is for.
 */
export default function Door() {
  useThemedPage();
  const q = useSearchParams(), router = useRouter(), id = q.get('id'), token = q.get('inviteToken'), direct = !!(id && q.get('package')), live = useLive(), { locale } = useLanguage();
  const c = usePassCopy(), w = useEventsCopy().c, [e, setE] = useState<PublicEvent | null>(null), [text, setText] = useState(token ?? ''), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [leaving, setLeaving] = useState(direct);

  useEffect(() => {
    if (!id) return;
    let gone = false;
    getPublicEventById(id).then((r) => {
      if (gone) return;
      if (!r.success || !r.data) { setLeaving(false); return; }
      setE(r.data);
      const more = token ? `&inviteToken=${encodeURIComponent(token)}` : '';
      // Older links carry the event and the kind of pass: they are only passed on.
      if ((r.data.streamFee || r.data.price || 0) > 0) router.replace(`/user/events/join-package?id=${encodeURIComponent(id)}${more}`);
      // Open to everybody: there is no code to ask for.
      else if (direct || (!needsCode(r.data) && stateOf(r.data) === 'LIVE')) router.replace(`/user/events/live-stream?eventId=${encodeURIComponent(id)}${more}`);
    }).catch(() => { if (!gone) setLeaving(false); });
    return () => { gone = true; };
  }, [id, direct, token, router]);

  const all = useMemo(() => inOrder(live.events ?? []), [live.events]);
  const found = !id && text.trim().length > 1 && !wayOf(text) ? all.filter((x) => fits(x, { ...ALL, text })).slice(0, 4) : [];
  const on = e ?? all.find((x) => x.eventPhoto) ?? null, word = id ? c.door : c.find;
  const go = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setWrong('');
    if (!id) { const to = wayOf(t) ?? (found.length === 1 ? hrefOf(found[0]) : null); if (to) window.location.href = to; else if (!found.length) setWrong(c.find.none); return; }
    setBusy(true);
    try {
      const r = await validateStreamToken(id, t);
      if (r.success) { router.push(`/user/events/live-stream?eventId=${id}&inviteToken=${encodeURIComponent(t)}`); return; }
      setWrong(c.door.bad);
    } catch { setWrong(c.offline); }
    setBusy(false);
  };

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln ev oe" data-no-translate="">
        <Stage shows={on ? [{ id: on.id, title: on.title, photo: on.eventPhoto || null }] : []} over={e && stateOf(e) === 'LIVE' ? <div className="ev-on"><b className="ev-live">{w.state.LIVE}</b></div> : undefined}>
          {leaving ? <p className="ev-line oe-wait" role="status">{c.going}</p> : <>
            {e && <a className="oe-back" href={hrefOf(e)}><Icon name="left" size={18} />{e.title}</a>}
            <h1>{word.title.split(/(\*[^*]+\*)/).map((x, i) => (x[0] === '*' ? <em key={i} className="ln-ink ev-ink">{x.slice(1, -1)}</em> : x))}</h1>
            <p className="ev-line">{word.line}</p>
            <form className="do-form" onSubmit={(x) => { x.preventDefault(); void go(); }}>
              <input value={text} onChange={(x) => { setText(x.target.value); setWrong(''); }} placeholder={word.label} aria-label={word.label} aria-invalid={!!wrong || undefined} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="go" />
              <button type="submit" className="ln-btn ln-btn-pink" disabled={busy}>{busy ? c.going : word.go}</button>
            </form>
            {found.length > 0 && <ul className="do-list">{found.map((x) => <li key={x.id}><a href={hrefOf(x)}>{x.eventPhoto && <img src={sized(x.eventPhoto, 128)} alt="" />}<b>{x.title}</b><small>{stateOf(x) === 'LIVE' ? c.find.live : dayIn(x.eventDate, locale, { day: 'numeric', month: 'short' })}</small></a></li>)}</ul>}
            {wrong && <p className="do-bad" role="alert">{wrong}</p>}
            <p className="do-more">{id ? <a href={e ? hrefOf(e) : '/user/events'}>{c.door.lost}</a> : <a href="/user/events">{c.find.all}</a>}<span>{c.terms} <a href="/user/terms-of-service">{c.termsA}</a> {c.and} <a href="/user/privacy-policy">{c.termsB}</a>.</span></p>
          </>}
        </Stage>
      </main>
    </>
  );
}
