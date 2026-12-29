'use client';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import Navbar from '@/app/components/navbar';
import { dayIn, inOrder, stateOf } from '@/app/events/facts';
import Icon from '@/app/explore/Icon';
import Title from '@/app/landing/Title';
import { useAuth } from '@/app/providers/AuthProvider';
import { useLanguage } from '@/app/providers/LanguageProvider';
import { sized } from '@/app/user/photographers/crop';
import { getPublicEvents, type PublicEvent } from '@/lib/APIs/public';
import { isTvOnline, LAST_TV_KEY, listTvDevices, sendEventToTv, type TvDevice } from '@/lib/APIs/tv/cast/route';
import { confirmTvPairing, normalizePairingCode, PAIRING_CODE_LENGTH } from '@/lib/APIs/tv/pairing/route';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import { useTvCopy } from './copy';
import '@/app/components/sizes.css';
import '@/app/styles/base.css';
import '@/app/events/list.css';
import '@/app/events/stage.css';
import './connect.css';

const Footer = dynamic(() => import('@/app/components/footer'));

/**
 * The phone's side of a television. The code on the TV is an address with the code in it, so most people arrive here with everything filled
 * in and touch one button. Without a session they sign in and come straight back with the code still in place.
 *
 * Nothing about this browser travels to the TV: the server gives it a session of its own. It connects only on a touch, never by itself, and
 * says to connect only a TV that can be seen, because a link with somebody else's code in it would hand them a signed-in television.
 */
export default function ConnectTvPage() {
  useThemedPage();
  const c = useTvCopy(), { locale } = useLanguage(), router = useRouter(), { user, isAuthenticated, isLoading } = useAuth();
  const [code, setCode] = useState(''), [came, setCame] = useState(false), [name, setName] = useState(''), [phase, setPhase] = useState<'ask' | 'busy' | 'done'>('ask'), [note, setNote] = useState('');
  const [tvs, setTvs] = useState<TvDevice[]>([]), [tv, setTv] = useState(''), [shows, setShows] = useState<PublicEvent[] | null>(null), [sent, setSent] = useState<{ id: string; text: string; bad?: boolean } | null>(null), field = useRef<HTMLInputElement>(null);
  useEffect(() => { const x = normalizePairingCode(new URLSearchParams(window.location.search).get('code') ?? ''); if (x.length === PAIRING_CODE_LENGTH) { setCode(x); setCame(true); } }, []);

  const load = useCallback(async (newest = false) => {
    const r = await listTvDevices(), list = r.success && Array.isArray(r.data) ? [...r.data].sort((a, b) => Date.parse(b.pairedAt) - Date.parse(a.pairedAt)) : [];
    setTvs(list);
    let last: string | null = null; try { last = localStorage.getItem(LAST_TV_KEY); } catch { /* it asks */ }
    const pick = (newest ? list[0] : list.find((d) => d.id === last) ?? list.find((d) => isTvOnline(d)) ?? list[0])?.id ?? '';
    setTv(pick);
    if (newest && pick) try { localStorage.setItem(LAST_TV_KEY, pick); } catch { /* the next one asks */ }
  }, []);
  useEffect(() => { if (isAuthenticated) void load(); }, [isAuthenticated, load]);
  useEffect(() => { if (!tvs.length || shows) return; void getPublicEvents({ page: 0, size: 60, sortColumn: 'eventDate', sortDirection: 'desc' }).then((r) => setShows(inOrder(r.success && r.data ? r.data.content : []).filter((e) => ['LIVE', 'UPCOMING'].includes(stateOf(e))).slice(0, 6))).catch(() => setShows([])); }, [tvs.length, shows]);

  const full = code.length === PAIRING_CODE_LENGTH, guest = !isLoading && !isAuthenticated;
  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phase === 'busy') return;
    if (!full) { setNote(c.short); field.current?.focus(); return; }
    if (guest) { router.push(`/user/auth/login?redirect=${encodeURIComponent(`/user/connect-tv?code=${code}`)}`); return; }
    setPhase('busy'); setNote('');
    const r = await confirmTvPairing(code, name);
    if (r.success) { setPhase('done'); void load(true); return; }
    // An old code and a wrong one are different things to do: look again, or look closer.
    const why = (r.error || '').toLowerCase();
    setNote(/expired|already been used/.test(why) ? c.old : /invalid|not found/.test(why) ? c.wrong : c.fail);
    setPhase('ask'); setCame(false);
  };
  const again = () => { setCode(''); setName(''); setNote(''); setCame(false); setPhase('ask'); requestAnimationFrame(() => field.current?.focus()); };
  const show = async (id: string) => {
    const to = tvs.find((d) => d.id === tv);
    if (!to) return;
    setSent({ id, text: c.sending });
    const r = await sendEventToTv(to.id, id);
    if (r.success) try { localStorage.setItem(LAST_TV_KEY, to.id); } catch { /* the next one asks */ }
    setSent(r.success ? { id, text: c.shown(to.deviceLabel || c.deviceDefault) } : { id, text: r.error || c.fail, bad: true });
  };
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln ev ct" data-no-translate="">
        <section className="fr ct-hall" data-moving="">
          <div className="fr-air" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <div className="ln-in ct-in">
            <div className="ct-tv" data-on={phase === 'done' || undefined} aria-hidden="true"><div><span key={phase}>{phase === 'done' ? <b className="ct-pen">{c.welcome(user?.firstName ?? '')}</b> : <><small>{full ? c.code : c.screen}</small><b>{Array.from({ length: PAIRING_CODE_LENGTH }, (_, i) => <i key={i} data-full={!!code[i] || undefined}>{code[i] ?? ''}</i>)}</b></>}</span></div><u /></div>
            <div className="ct-text">
              <Title as="h1" text={phase === 'done' ? c.done : came ? c.ready : c.title} />
              <p className="ev-line">{phase === 'done' ? c.next : came ? c.check : c.line}</p>
              {phase === 'done' ? <button type="button" className="ln-btn ev-glass" onClick={again}>{c.another}</button> : (
                <form onSubmit={connect} noValidate>
                  {!came && <label className="ct-code"><span>{c.code}</span><input ref={field} value={code} onChange={(e) => { setCode(normalizePairingCode(e.target.value)); setNote(''); }} maxLength={12} inputMode="text" autoCapitalize="characters" autoComplete="one-time-code" autoCorrect="off" spellCheck={false} aria-invalid={!!note} aria-describedby="ct-note" /></label>}
                  {!guest && <fieldset className="ct-names"><legend>{c.name}</legend>{c.names.map((n) => <button key={n} type="button" className="ln-btn ln-btn-2 ev-glass" aria-pressed={name === n} onClick={() => setName(name === n ? '' : n)}>{n}</button>)}<input value={c.names.includes(name) ? '' : name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label={c.name} placeholder={c.own} /></fieldset>}
                  <p id="ct-note" className="ct-note" role="alert">{note}</p>
                  <div className="ln-acts"><button type="submit" className="ln-btn ln-btn-pink" disabled={phase === 'busy' || isLoading}>{phase === 'busy' ? c.going : guest ? c.sign : c.go}</button>{came && <button type="button" className="ln-btn ev-glass" onClick={again}>{c.other}</button>}</div>
                  {guest && <p className="ct-fine">{c.signWhy}</p>}
                </form>
              )}
            </div>
          </div>
        </section>

        {tvs.length > 0 && (phase === 'done' || !came) && (
          <section className="ln-in ct-send">
            <Title text={c.tvs} />
            <div className="ct-tvs" role="group" aria-label={c.which}>{tvs.map((d) => <button key={d.id} type="button" className="ln-btn ln-btn-2 ln-btn-line" aria-pressed={tv === d.id} onClick={() => setTv(d.id)}><i data-on={isTvOnline(d) || phase === 'done' && d.id === tvs[0].id || undefined} />{d.deviceLabel || c.deviceDefault}<small>{isTvOnline(d) || (phase === 'done' && d.id === tvs[0].id) ? c.on : c.off}</small></button>)}</div>
            {shows && !shows.length && <p>{c.none}</p>}
            <ul className="ct-list">{(shows ?? []).map((e) => <li key={e.id}><span className="ct-pic">{e.eventPhoto && <img src={sized(e.eventPhoto, 256)} alt="" loading="lazy" />}{stateOf(e) === 'LIVE' && <em className="ev-live">{c.live}</em>}</span><div><h3>{e.title}</h3><p role={sent?.id === e.id ? 'status' : undefined} data-bad={(sent?.id === e.id && sent.bad) || undefined}>{sent?.id === e.id ? sent.text : dayIn(e.eventDate, locale, { weekday: 'short', day: 'numeric', month: 'long' })}</p></div><button type="button" className="ln-btn ln-btn-navy" onClick={() => void show(e.id)}><Icon name="play" size={16} />{c.show}</button></li>)}</ul>
            <a className="ln-btn ln-btn-line" href="/user/events">{c.all}</a>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
