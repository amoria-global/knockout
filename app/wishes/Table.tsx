'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { getDeviceId } from '@/lib/fingerprint';
import { MAX_WISH_VIDEO_SECONDS } from '@/lib/live/types';
import { downloadQr, qrDataUrl } from '@/lib/live/qr';
import { thin } from '@/lib/media/thin';
import { sendWishVideo } from '@/lib/wishes/sendVideo';
import { sanitizeFrom, wishLink } from '@/lib/wishes/wishPage';
import { applySuggestion } from '@/lib/wishes/suggestions';
import LazyVideo from '../components/LazyVideo';
import Thin from '../components/Thin';
import Icon, { type Sign } from '../explore/Icon';
import { useLook } from '@/lib/wishes/Say';
import { previewUrl, sampleUrl, WishCardFlow } from '../components/wishes/WishCardFlow';
import Title from '../landing/Title';
import { sized } from '../user/photographers/crop';
import { failure, useWishWords, type Way } from './copy';
import { useCards, type Design, type Tone } from './useCards';
import './table.css';

/** Where no hearts belong, the three ways carry plain signs. */
const SIGNS: Record<Way, Sign> = { card: 'pen', video: 'film', invite: 'people' };

const Camera = dynamic(() => import('../components/VideoMessageRecorder'), { ssr: false });

const WHO = 'eventWishIdentity';
/** The name somebody gave once, for the next wish and for the link they share. An email another form saved beside it is kept. */
export function loadWishIdentity(): { name?: string; email?: string } { try { return JSON.parse(localStorage.getItem(WHO) ?? '{}') ?? {}; } catch { return {}; } }
const keepName = (name: string) => { try { localStorage.setItem(WHO, JSON.stringify({ ...loadWishIdentity(), name })); } catch { /* not kept then */ } };

export interface WishEvent { id: string; title: string; photo?: string | null; /** The day in the words of the page. */ day?: string }

/**
 * The table where a wish is made. Three things lie on it: the cards of this very event, a camera, and an envelope for the people who cannot
 * come. Whatever is chosen lies large beside its few questions, and the front card is printed with the words while they are written.
 * {@code via} marks wishes that came through a shared link; the host can switch those off, and then the envelope is not on the table.
 */
export default function Table({ event, invites = true, live = false, via, start = 'card' }: { event: WishEvent; invites?: boolean; live?: boolean; via?: 'invite'; start?: Way }) {
  const { c } = useWishWords(), look = useLook(), id = event.id, cards = useCards(id), draft = `wishDraft:${id}`;
  const [way, setWay] = useState<Way>(start), [name, setName] = useState(''), [text, setText] = useState(''), [front, setFront] = useState(0), [printed, setPrinted] = useState<{ name: string; text: string } | null>(null);
  const [error, setError] = useState(''), [steps, setSteps] = useState(false), [camera, setCamera] = useState(false), [share, setShare] = useState<number | null>(null), [kept, setKept] = useState<Blob | null>(null), [sent, setSent] = useState(false), [shown, setShown] = useState(true);
  const done = useRef(false), nameBox = useRef<HTMLInputElement>(null), textBox = useRef<HTMLTextAreaElement>(null), ways: Way[] = invites ? ['card', 'video', 'invite'] : ['card', 'video'];

  useEffect(() => { const n = loadWishIdentity().name; if (n) setName(n); try { const d = localStorage.getItem(draft); if (d) setText(d); } catch { /* no draft */ } }, [draft]);
  const write = (v: string) => { setText(v); setError(''); try { if (v) localStorage.setItem(draft, v); else localStorage.removeItem(draft); } catch { /* only not kept */ } };
  // The card is printed again when they rest for a moment, not at every letter.
  useEffect(() => { if (!text.trim()) { setPrinted(null); return; } const t = setTimeout(() => setPrinted({ name: name.trim(), text: text.trim() }), 1100); return () => clearTimeout(t); }, [name, text]);
  // The page closes while a video is on its way: ask first.
  useEffect(() => { if (share === null) return; const stop = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', stop); return () => window.removeEventListener('beforeunload', stop); }, [share === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (w: Way) => { setWay(w); setError(''); };
  const named = () => { if (name.trim()) return true; setError(c.need.name); nameBox.current?.focus(); return false; };
  const see = () => { if (!named()) return; if (!text.trim()) { setError(c.need.message); textBox.current?.focus(); return; } setError(''); done.current = false; setSteps(true); };
  const deliver = async (video: Blob) => {
    setKept(video); setShare(0); setError('');
    try {
      await sendWishVideo(id, { name: name.trim(), message: text.trim(), video, visibility: shown ? 'public' : 'private', fingerprint: await getDeviceId(), via, onShare: (n) => setShare(Math.round(n * 100)) });
      setKept(null); setSent(true); write(''); keepName(name.trim());
    } catch (e) { const m = (e as Error).message; setError(m === 'offline' ? c.fail.line : failure(c, m, true)); } finally { setShare(null); }
  };

  const link = wishLink(id, sanitizeFrom(name.trim().split(' ')[0])), who = (
    <label className="wt-f"><span>{c.name}</span><input ref={nameBox} type="text" value={name} autoComplete="name" maxLength={80} placeholder={c.nameHint} disabled={share !== null} onChange={(e) => { setName(e.target.value); setError(''); }} /></label>
  );
  return (
    <section className="wt" id="wishes" aria-labelledby="wt-title" data-way={way} data-look={look} style={cards.colours && look !== 'love' ? { '--ev': cards.colours.accent, '--ev2': cards.colours.second } as CSSProperties : undefined}>
      <div className="ln-in">
        <div className="wt-top"><Title id="wt-title" text={live ? c.titleLive : c.title} /><p>{c.line}</p></div>
        <div className="wt-ways" role="tablist" aria-label={c.hero} data-n={ways.length}>
          {ways.map((w) => (
            <button key={w} type="button" role="tab" id={`wt-${w}`} aria-selected={way === w} aria-controls="wt-panel" onClick={() => go(w)}>
              {look === 'love' ? <i data-w={w} aria-hidden="true">{w === 'video' ? <img src="/wishes/camera.webp" alt="" /> : null}</i> : <Icon name={SIGNS[w]} size={21} />}<span><b>{c.ways[w][0]}</b><small>{c.ways[w][1]}</small></span>
            </button>
          ))}
        </div>

        <div className="wt-body">
          <div className="wt-form" id="wt-panel" role="tabpanel" aria-labelledby={`wt-${way}`}>
            {way === 'card' && (
              <>
                {who}
                <label className="wt-f"><span>{c.message}<small>{c.count(text.length)}</small></span><textarea ref={textBox} rows={4} maxLength={500} value={text} placeholder={c.messageHint} onChange={(e) => write(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) see(); }} /></label>
                {cards.lines.length > 0 && <div className="wt-ideas" role="group" aria-label={c.ideas}><p>{c.ideas}</p><div>{cards.lines.slice(0, 5).map((l) => <button key={l} type="button" onClick={() => write(applySuggestion(text, l, cards.lines))}>{l}</button>)}</div></div>}
                {error && <p className="wt-bad" role="alert">{error}</p>}
                <button type="button" className="ln-btn ln-btn-pink wt-main" onClick={see}>{c.look}</button><p className="wt-note">{c.cardNote}</p>
              </>
            )}
            {way === 'video' && (sent ? (
              <div className="wt-sent" role="status"><Title as="h3" text={c.sent[0]} /><p>{shown ? c.sent[1] : c.show[2]}</p><div className="ln-acts">{invites && <button type="button" className="ln-btn ln-btn-pink" onClick={() => { setSent(false); go('invite'); }}>{c.next}</button>}<button type="button" className="ln-btn ln-btn-line" onClick={() => setSent(false)}>{c.more}</button></div></div>
            ) : (
              <>
                {who}
                <label className="wt-f"><span>{c.caption}</span><textarea rows={2} maxLength={500} value={text} placeholder={c.messageHint} disabled={share !== null} onChange={(e) => write(e.target.value)} /></label>
                <label className="wt-show"><input type="checkbox" checked={shown} disabled={share !== null} onChange={(e) => setShown(e.target.checked)} /><span><b>{c.show[0]}</b><small>{shown ? c.show[1] : c.show[2]}</small></span></label>
                {error && <p className="wt-bad" role="alert">{error}</p>}
                {share !== null ? <div className="wt-send" role="status"><b>{c.sending(share)}</b><i style={{ scale: `${Math.max(.02, share / 100)} 1` }} /><small>{c.stay}</small></div>
                  : kept ? <div className="wt-kept"><p>{c.kept}</p><div className="ln-acts"><button type="button" className="ln-btn ln-btn-pink" onClick={() => void deliver(kept)}>{c.again}</button><button type="button" className="ln-btn ln-btn-line" onClick={() => { setKept(null); setError(''); }}>{c.drop}</button></div></div>
                    : <><button type="button" className="ln-btn ln-btn-pink wt-main" onClick={() => { if (named()) setCamera(true); }}>{c.open}</button><p className="wt-note">{c.videoNote}</p></>}
              </>
            ))}
            {way === 'invite' && invites && <Invite event={event} link={link} />}
          </div>

          <div className="wt-scene" data-way={way}>
            {way === 'card' && <Fan event={event} picks={cards.picks} front={front} onFront={setFront} name={name} text={text} words={printed} />}
            {way === 'video' && <div className="wt-phone">{look === 'calm' ? (event.photo ? <img src={sized(event.photo, 640)} alt="" /> : null) : <LazyVideo key={look} src={look === 'love' ? '/wishes/camera.mp4' : '/wishes/friends.mp4'} poster={look === 'love' ? '/wishes/camera.webp' : '/wishes/friends.webp'} aria-hidden="true" tabIndex={-1} />}<em aria-hidden="true">{look === 'love' ? name.trim().split(' ')[0] : name.trim() || c.name}</em></div>}
            {way === 'invite' && invites && (look === 'love' ? <Envelope event={event} link={link} /> : <Pass event={event} link={link} />)}
          </div>
        </div>
      </div>

      {steps && (
        <WishCardFlow eventId={id} name={name.trim()} message={text.trim()} visibility="public" chooseVisibility via={via} start={cards.picks[front]?.id} getFingerprint={getDeviceId}
          onSent={() => { done.current = true; write(''); keepName(name.trim()); }}
          // closing the steps before sending keeps the message, so it can be edited; after sending it starts fresh
          onClose={() => { setSteps(false); if (done.current) write(''); }} onAnother={() => { setSteps(false); write(''); }} />
      )}
      {camera && <Camera onClose={() => setCamera(false)} onSend={(v) => void deliver(v)} maxSeconds={MAX_WISH_VIDEO_SECONDS} askConsent event={event} name={name.trim()} words={text.trim()} />}
    </section>
  );
}

const HEX = /^#[0-9a-f]{6}$/i;
/** The inks of a design, for the card that is drawn here while the server's own print is on its way. */
const inks = (t: Tone = {}) => ({ '--in': HEX.test(t.title ?? '') ? t.title : '#14306b', '--sign': HEX.test(t.script ?? '') ? t.script : '#7d5a10', '--gold': HEX.test(t.rule ?? '') ? t.rule : '#b98a2f' }) as CSSProperties;

/**
 * The cards of this event: the chosen one in front, two behind it, and all of them in a row below. While they write, the front card is drawn
 * by the page itself, letter by letter, so it never waits for the line; when they rest, the server's print takes its place.
 */
function Fan({ event, picks, front, onFront, name, text, words }: { event: WishEvent; picks: Design[]; front: number; onFront: (i: number) => void; name: string; text: string; words: { name: string; text: string } | null }) {
  const { c } = useWishWords(), [print, setPrint] = useState<{ of: string; src: string } | null>(null), all: Design[] = picks.length ? picks : [{ id: '' }], n = all.length, now = picks[front]?.id, of = `${now}|${name.trim()}|${text.trim()}`;
  useEffect(() => {
    if (!now || !words) return;
    let on = true; const url = previewUrl(event.id, now, words.name, words.text, 900), i = new Image(), key = `${now}|${words.name}|${words.text}`;
    i.onload = () => { if (on) setPrint({ of: key, src: i.src }); }; i.onerror = () => { if (on && i.src !== url) i.src = url; }; i.src = thin(url, 1080);
    return () => { on = false; };
  }, [event.id, now, words]);
  const said = text.trim() || c.sample;
  return (
    <div className="wt-cards">
      <div className="wt-fan">
        {[2, 1, 0].filter((at) => at < n).map((at) => { const i = (front + at) % n, d = all[i], mine = at === 0, bare = !mine || !text.trim(); return (
          <button key={d.id} type="button" className="wt-card ck-keep-radius" data-at={at} data-dark={d.tone?.dark || undefined} data-clean={d.tone?.clean || undefined} style={inks(d.tone)} aria-pressed={mine} onClick={() => onFront((mine ? front + 1 : i) % n)}>
            <span className="ln-hear">{c.other(i + 1)}</span><span className="wt-draft" aria-hidden="true"><i>{event.photo && <img src={sized(event.photo, 256)} alt="" />}</i><span><b>{event.title}</b><em data-long={said.length > 70 || undefined} data-most={said.length > 190 || undefined}>{mine ? said : c.sample}</em><small>{(mine && name.trim()) || c.name}</small></span></span>
            {d.id && bare && <Thin className="wt-print" src={sampleUrl(event.id, d.id, 640)} w={640} loading="lazy" />}
            {mine && print?.of === of && <img className="wt-print" src={print.src} alt="" />}
          </button>
        ); })}
      </div>
      {n > 3 && <div className="wt-all ck-keep-radius" role="group" aria-label={c.designs}>{all.map((d, i) => <button key={d.id} type="button" aria-label={c.other(i + 1)} aria-pressed={i === front} onClick={() => onFront(i)}><Thin src={sampleUrl(event.id, d.id, 420)} w={256} loading="lazy" /></button>)}</div>}
    </div>
  );
}

/** The code on a pass of the event, for everybody who gets no love letter. */
function Pass({ event, link }: { event: WishEvent; link: string }) {
  const { c } = useWishWords(), qr = useQr(event, link);
  return <div className="wt-pass">{event.photo && <span className="wt-pass-pic"><img src={sized(event.photo, 128)} alt="" aria-hidden="true" /><img src={sized(event.photo, 640)} alt="" /></span>}<div><b>{event.title}</b><small>{event.day}</small>{qr ? <img src={qr} alt={c.qr} width={210} height={210} /> : <span aria-hidden="true" />}</div></div>;
}

function useQr(event: WishEvent, link: string) {
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => { let on = true; qrDataUrl(link, 420, event.id).then((u) => on && setQr(u)).catch(() => on && setQr(null)); return () => { on = false; }; }, [link, event.id]);
  return qr;
}

function Envelope({ event, link }: { event: WishEvent; link: string }) {
  const { c } = useWishWords(), qr = useQr(event, link);
  return <div className="wt-env"><i className="wt-env-back" /><div className="wt-letter"><b>{event.title}</b>{qr ? <img src={qr} alt={c.qr} width={210} height={210} /> : <span aria-hidden="true" />}<small>{event.day}</small></div><i className="wt-env-front" /><i className="wt-seal" /></div>;
}

function Invite({ event, link }: { event: WishEvent; link: string }) {
  const { c } = useWishWords(), [note, setNote] = useState('');
  const copy = async () => { try { await navigator.clipboard.writeText(link); setNote(c.copied); } catch { setNote(c.noCopy); } };
  const share = async () => { setNote(''); if (typeof navigator.share === 'function') try { await navigator.share({ title: c.shareTitle(event.title), text: c.shareText(event.title), url: link }); return; } catch (e) { if ((e as { name?: string })?.name === 'AbortError') return; } await copy(); };
  const save = async () => { try { await downloadQr(link, event.id); setNote(c.saved); } catch { setNote(c.noSave); } };
  return (
    <div className="wt-invite">
      <p className="wt-heart">{c.heart}</p>
      <button type="button" className="ln-btn ln-btn-pink wt-main" onClick={() => void share()}>{c.share}</button>
      <a className="ln-btn ln-btn-line wt-main" href={`https://wa.me/?text=${encodeURIComponent(`${c.shareText(event.title)}\n${link}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <div className="wt-two"><button type="button" className="ln-text" onClick={() => void copy()}>{c.copy}</button><button type="button" className="ln-text" onClick={() => void save()}>{c.save}</button></div>
      <p className="wt-link">{link.replace('https://', '')}</p>
      <p className="wt-note" role="status">{note || c.inviteNote}</p>
    </div>
  );
}
