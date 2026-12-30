'use client';

import { useSay } from '@/lib/wishes/Say';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sendVideoWish } from '@/lib/live/api';
import { canSend, formatClock, remainingChars, sentNotice, validateDraft, type ComposerDraft, type Identity } from '@/lib/live/composer';
import { MAX_WISH_TEXT, MAX_WISH_VIDEO_SECONDS, type WishVisibility } from '@/lib/live/types';
import { Icon } from './icons';
import { VideoConsentStep } from './VideoConsentStep';
import dynamic from 'next/dynamic';
import type { StudioEvent } from '../../studio/Studio';
import { WishCardFlow } from '../wishes/WishCardFlow';
import { WishSuggestions, useWishSuggestions } from '../wishes/WishSuggestions';
import { applySuggestion } from '@/lib/wishes/suggestions';

const IDENTITY_KEY = 'eventWishIdentity';

function loadIdentity(): Partial<Identity> {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    return raw ? (JSON.parse(raw) as Partial<Identity>) : {};
  } catch {
    return {};
  }
}
const VideoMessageRecorder = dynamic(() => import('../VideoMessageRecorder'), { ssr: false });

/** Remember the name only; an email another form saved under the same key (the event reminder) is kept. */
function saveName(name: string) {
  try {
    localStorage.setItem(IDENTITY_KEY, JSON.stringify({ ...loadIdentity(), name }));
  } catch {
    /* private mode: ask again next time */
  }
}

/**
 * The wish composer for a text or a video wish, as a dialog. A signed-in person is sent as their account (`account`);
 * a guest is asked for a name once and remembered. Visibility has no default and Send waits for the choice.
 * A video is recorded in the studio (app/studio, up to 90 seconds) or uploaded, and previewed before it is sent. Same rules as the mobile composer.
 */
export function WishComposer({
  eventId,
  kind,
  account,
  getFingerprint,
  onClose,
  onSent,
  event,
}: {
  eventId: string;
  /** For the cards and the ending of a video. */
  event?: StudioEvent;
  kind: 'text' | 'video';
  account: Identity | null;
  getFingerprint: () => Promise<string>;
  onClose: () => void;
  onSent?: () => void;
}) {
  const say = useSay();
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [visibility, setVisibility] = useState<WishVisibility | null>(null);
  const [clip, setClip] = useState<{ blob: Blob; url: string; seconds: number | null } | null>(null);
  const [recording, setRecording] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const cardSent = useRef(false);
  const suggestions = useWishSuggestions(kind === 'text' ? eventId : '');
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<Element | null>(null);

  useEffect(() => {
    const id = loadIdentity();
    if (id.name) setName(id.name);
    lastFocus.current = document.activeElement;
    dialogRef.current?.querySelector<HTMLElement>('input,textarea,button')?.focus();
    return () => {
      (lastFocus.current as HTMLElement | null)?.focus?.();
    };
  }, []);

  useEffect(() => () => void (clip && URL.revokeObjectURL(clip.url)), [clip]);

  const draft: ComposerDraft = { kind, name, message, visibility, durationSeconds: clip?.seconds ?? null, hasVideo: !!clip };
  const errors = validateDraft(draft, account);
  const shown = (k: keyof typeof errors) => (tried ? errors[k] : undefined);

  const setBlob = useCallback((blob: Blob, knownSeconds?: number) => {
    const url = URL.createObjectURL(blob);
    setClip((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return { blob, url, seconds: knownSeconds ?? null };
    });
    if (knownSeconds == null) {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => {
        const d = Number.isFinite(v.duration) ? Math.round(v.duration) : null;
        setClip((c) => (c && c.url === url ? { ...c, seconds: d } : c));
        if (d != null && d > MAX_WISH_VIDEO_SECONDS) setError(`That clip is ${formatClock(d)}. ${say('A video wish can be at most')} ${MAX_WISH_VIDEO_SECONDS} seconds.`);
      };
      v.src = url;
    }
  }, []);

  const send = () => {
    setTried(true);
    if (!canSend(errors) || !visibility) return;
    // A text wish is now a designed card: choose a design, preview, send (WishCardFlow)
    if (kind === 'text') { cardSent.current = false; setCardOpen(true); return; }
    setAsking(true); // a video asks for the agreement last, then goes
  };

  const deliver = async () => {
    setAsking(false);
    if (!clip || !visibility) return;
    const who = { name: (account?.name ?? name).trim() };
    setBusy(true);
    setError(null);
    try {
      const fingerprint = await getFingerprint();
      await sendVideoWish(eventId, { ...who, message, visibility, durationSeconds: clip.seconds ?? undefined, video: clip.blob, fingerprint, consent: true });
      if (!account) saveName(who.name);
      setSent(sentNotice(visibility));
      onSent?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : say('Could not send your wish. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && !busy) onClose();
  };

  return (
    <div className="lv lv-overlay" onKeyDown={onKey} onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="lv-dialog" role="dialog" aria-modal="true" aria-labelledby="lv-wish-title" ref={dialogRef}>
        <div className="lv-dialog-head">
          <div>
            <h3 id="lv-wish-title">{sent ? say('Wish sent') : kind === 'video' ? say('Video wish') : say('Wish card')}</h3>
            {kind === 'video' && !sent ? <p className="lv-sub">Record or upload up to {MAX_WISH_VIDEO_SECONDS} seconds.</p> : null}
          </div>
          <button type="button" className="lv-icon-btn" onClick={onClose} disabled={busy} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>

        {sent ? (
          <>
            <p className="lv-note" role="status">
              {say(sent)}
            </p>
            <button type="button" className="lv-btn lv-btn--primary" onClick={onClose}>
              Done
            </button>
          </>
        ) : (
          <>
            {kind === 'video' ? (
              <div className="lv-field">
                {clip ? <video className="lv-preview" src={clip.url} controls aria-label={say('Preview of your video wish')} /> : null}
                <div className="lv-btn-row">
                      <button type="button" className="lv-btn" onClick={() => { setError(null); setRecording(true); }}>
                        <Icon name="video" size={16} /> {clip ? 'Record again' : 'Record'}
                      </button>
                      <label className="lv-btn" style={{ cursor: 'pointer' }}>
                        <Icon name="download" size={16} /> Upload
                        <input
                          type="file"
                          accept="video/*"
                          className="lv-sr"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setError(null);
                              setBlob(f);
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                  {clip?.seconds ? <span className="lv-status" style={{ alignSelf: 'center' }}>{formatClock(clip.seconds)}</span> : null}
                </div>
                {shown('video') ? <p className="lv-err">{say(shown('video') as string)}</p> : null}
              </div>
            ) : null}

            {!account ? (
              <>
                <div className="lv-field">
                  <label htmlFor="lv-name">Your name</label>
                  <input id="lv-name" className="lv-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={!!shown('name')} />
                  {shown('name') ? <p className="lv-err">{shown('name')}</p> : null}
                </div>
              </>
            ) : null}

            <div className="lv-field">
              <label htmlFor="lv-msg">{kind === 'video' ? 'Caption (optional)' : 'Message on your card'}</label>
              <textarea id="lv-msg" className="lv-textarea" value={message} maxLength={MAX_WISH_TEXT} onChange={(e) => setMessage(e.target.value)} aria-invalid={!!shown('message')} />
              <span className="lv-count" aria-live="polite">
                {remainingChars(message)} left
              </span>
              {kind === 'text' ? <span className="lv-sub">This is the text printed on your card. You will see a preview before you send.</span> : null}
              {kind === 'text' ? <WishSuggestions lines={suggestions} disabled={busy} onPick={(line) => setMessage(applySuggestion(message, line, suggestions))} /> : null}
              {shown('message') ? <p className="lv-err">{shown('message')}</p> : null}
            </div>

            <fieldset className="lv-field lv-radios" aria-describedby="lv-vis-note">
              <legend className="lv-legend" style={{ gridColumn: '1 / -1' }}>
                {say('Who can see this wish?')}
              </legend>
              <label className="lv-radio">
                <input type="radio" name="lv-vis" checked={visibility === 'public'} onChange={() => setVisibility('public')} />
                <b>
                  <Icon name="globe" size={16} /> Public
                </b>
                <small>Shown in the feed after the host approves it</small>
              </label>
              <label className="lv-radio">
                <input type="radio" name="lv-vis" checked={visibility === 'private'} onChange={() => setVisibility('private')} />
                <b>
                  <Icon name="lock" size={16} /> Private
                </b>
                <small>Only the host sees it</small>
              </label>
              <span id="lv-vis-note" className="lv-sr">
                You must choose before sending.
              </span>
            </fieldset>
            {shown('visibility') ? <p className="lv-err">{say(shown('visibility') as string)}</p> : null}

            {error ? (
              <p className="lv-err" role="alert">
                {say(error)}
              </p>
            ) : null}
            <button type="button" className="lv-btn lv-btn--primary" onClick={send} disabled={busy || (tried && !canSend(errors))}>
              {busy ? 'Sending…' : kind === 'text' ? say('Create a Wish Card ✨') : say('Send wish')}
            </button>
          </>
        )}
      </div>
      {recording ? <VideoMessageRecorder maxSeconds={MAX_WISH_VIDEO_SECONDS} event={event} name={(account?.name ?? name).trim()} words={message.trim()} onClose={() => setRecording(false)} onSend={(blob) => setBlob(blob)} /> : null}
      {asking ? <VideoConsentStep onAgree={deliver} onBack={() => setAsking(false)} /> : null}
      {cardOpen && visibility ? (
        <WishCardFlow
          eventId={eventId}
          name={(account?.name ?? name).trim()}
          message={message.trim()}
          visibility={visibility}
          getFingerprint={getFingerprint}
          onSent={() => { cardSent.current = true; if (!account) saveName((name).trim()); onSent?.(); }}
          // before sending, closing the steps returns to the message so it can be edited; after sending it closes
          onClose={() => { setCardOpen(false); if (cardSent.current) onClose(); }}
          onAnother={() => { setCardOpen(false); setMessage(''); setTried(false); setError(null); }}
        />
      ) : null}
    </div>
  );
}
