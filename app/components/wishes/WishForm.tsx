'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { getDeviceId } from '@/lib/fingerprint';
import { WishCardFlow } from './WishCardFlow';
import { videoFileName } from '@/lib/live/video';
import { WishSuggestions, useWishSuggestions } from './WishSuggestions';
import { applySuggestion } from '@/lib/wishes/suggestions';
import { MAX_WISH_VIDEO_SECONDS } from '@/lib/live/types';

const VideoMessageRecorder = dynamic(() => import('../VideoMessageRecorder'), { ssr: false });

const IDENTITY_KEY = 'eventWishIdentity';

/** The cached guest identity, shared with the invite tab so the link can carry the sharer's first name. */
export function loadWishIdentity(): { name?: string; email?: string } {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    return raw ? (JSON.parse(raw) as { name?: string; email?: string }) : {};
  } catch {
    return {};
  }
}

/**
 * The wish form, moved out of the event page with its behaviour unchanged: the same validation messages, the same
 * text and video endpoints, the same error wording. `variant="card"` is the compact form in the Wishes & memories card
 * (Send wish is a secondary button); `variant="page"` is the shared wish page, where Send wish is the one filled action.
 */
export function WishForm({ eventId, variant = 'card', onIdentity }: { eventId: string; variant?: 'card' | 'page'; onIdentity?: (name: string) => void }) {
  const [wishName, setWishName] = useState('');
  const [wishMessage, setWishMessage] = useState('');
  const [wishLoading, setWishLoading] = useState(false);
  const [wishError, setWishError] = useState<string | null>(null);
  const [wishSuccess, setWishSuccess] = useState<string | null>(null);
  const [showWishVideoRecorder, setShowWishVideoRecorder] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const cardSent = useRef(false);
  const suggestions = useWishSuggestions(eventId);
  const draftKey = `wishDraft:${eventId}`;

  // An unfinished message is kept for this event, so closing the card steps (or the page) never loses it.
  useEffect(() => {
    try { const d = localStorage.getItem(draftKey); if (d) setWishMessage(d); } catch {}
  }, [draftKey]);
  const editMessage = (v: string) => {
    setWishMessage(v);
    setWishError(null);
    try { if (v) localStorage.setItem(draftKey, v); else localStorage.removeItem(draftKey); } catch {}
  };
  const clearMessage = () => { setWishMessage(''); try { localStorage.removeItem(draftKey); } catch {} };

  // Restore cached wish identity from localStorage
  useEffect(() => {
    const d = loadWishIdentity();
    if (d.name) setWishName(d.name);
  }, []);

  // Only the name is remembered from a wish. An email another form saved under the same key (the event reminder) is kept.
  const cacheWishIdentity = (name: string) => {
    try { localStorage.setItem(IDENTITY_KEY, JSON.stringify({ ...loadWishIdentity(), name })); } catch {}
    onIdentity?.(name);
  };

  const apiBase = () => (typeof window !== 'undefined' && process.env.NODE_ENV === 'production'
    ? '/api/proxy' : (process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com'));

  // The plain "Send wish" is replaced by a designed card: write, choose a design, preview, send (WishCardFlow).
  const openCard = () => {
    if (!wishName.trim()) { setWishError('Please enter your name.'); return; }
    if (!wishMessage.trim()) { setWishError('Please write your message.'); return; }
    if (!eventId) return;
    setWishError(null);
    setWishSuccess(null);
    cardSent.current = false;
    setCardOpen(true);
  };

  const handleSendVideoWish = async (videoBlob: Blob) => {
    const name = wishName.trim();
    if (!name) { setWishError('Please enter your name first.'); return; }
    if (!eventId) return;
    setWishLoading(true);
    setWishError(null);
    setWishSuccess(null);
    try {
      const fp = await getDeviceId();
      const videoFile = new File([videoBlob], videoFileName(videoBlob.type), { type: videoBlob.type || 'video/webm' });
      const formData = new FormData();
      formData.append('name', name);
      formData.append('video', videoFile);
      formData.append('deviceFingerprint', fp);
      if (variant === 'page') formData.append('via', 'invite');
      if (wishMessage.trim()) formData.append('message', wishMessage.trim());
      // the recorder only sends once the agreement after Send is given; the backend stores the time and the wording
      formData.append('consent', 'true');
      const res = await fetch(`${apiBase()}/api/remote/public/events/${eventId}/wishes/video`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.action === 1) {
        setWishSuccess('Your video wish was sent to the event organizer!');
        setWishMessage('');
        setShowWishVideoRecorder(false);
        cacheWishIdentity(name);
        setTimeout(() => setWishSuccess(null), 5000);
      } else {
        const msg = data.message || '';
        if (msg.includes('turned off wish invites')) setWishError(msg);
        else if (msg.includes('closed for this event') || msg.includes('only allowed before')) setWishError('Wishes are closed for this event.');
        else if (msg.includes('rate') || msg.includes('limit')) setWishError('You’re sending wishes too quickly. Please wait a moment.');
        else if (msg.includes('size') || msg.includes('large')) setWishError('Video upload failed. Please try a shorter clip.');
        else setWishError(msg || 'Could not send your video wish. Please try again.');
      }
    } catch {
      setWishError('Connection error. Please try again.');
    } finally {
      setWishLoading(false);
    }
  };

  const page = variant === 'page';
  const sendBtn = (
    <button type="button" onClick={openCard} disabled={wishLoading || !wishMessage.trim()} className={`wm-btn ${page ? 'wm-btn--fill' : 'wm-btn--outline'}`}>
      Create a Wish Card ✨
    </button>
  );
  const videoBtn = (
    <button
      type="button"
      onClick={() => {
        if (!wishName.trim()) {
          setWishError('Please enter your name first.');
          return;
        }
        setWishError(null);
        setShowWishVideoRecorder(true);
      }}
      disabled={wishLoading}
      className="wm-btn wm-btn--video"
      aria-label={page ? 'Record a 90-second video wish' : 'Video · 90 sec, record a video wish'}
    >
      <i className="bi bi-camera-video" aria-hidden="true" />
      {page ? 'Record a 90-second video wish' : 'Video · 90 sec'}
    </button>
  );

  return (
    <div className="wm-form">
      <div className={page ? 'wm-col' : 'wm-row'}>
        <input
          type="text"
          value={wishName}
          onChange={(e) => { setWishName(e.target.value); setWishError(null); }}
          placeholder="Your name"
          aria-label="Your name"
          autoComplete="name"
          disabled={wishLoading}
          className="wm-input"
        />
      </div>
      <label htmlFor={`wish-msg-${eventId}`} className="wm-fieldlabel">Message on your card</label>
      <textarea
        id={`wish-msg-${eventId}`}
        value={wishMessage}
        onChange={(e) => editMessage(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && wishMessage.trim()) openCard(); }}
        placeholder="Write the message for your card…"
        maxLength={500}
        aria-label="Your message"
        disabled={wishLoading}
        rows={3}
        className="wm-input wm-textarea"
      />
      <WishSuggestions lines={suggestions} disabled={wishLoading} onPick={(line) => editMessage(applySuggestion(wishMessage, line, suggestions))} />
      <p className="wm-note wm-note--hint">This is the text printed on your card. You will see a preview before you send, and can come back to edit it. {wishMessage.length}/500</p>
      {wishError && <p className="wm-msg wm-msg--err" role="alert">{wishError}</p>}
      {wishSuccess && <p className="wm-msg wm-msg--ok" role="status">{wishSuccess}</p>}
      {page ? (
        <>
          {sendBtn}
          {videoBtn}
        </>
      ) : (
        <div className="wm-row wm-row--actions">
          {sendBtn}
          {videoBtn}
        </div>
      )}
      <p className="wm-note">{page ? 'With a video, your message becomes its caption. Videos can be up to 90 seconds.' : 'With a video, your message becomes its caption.'}</p>
      {cardOpen && (
        <WishCardFlow
          eventId={eventId}
          name={wishName.trim()}
          message={wishMessage.trim()}
          visibility="public"
          chooseVisibility
          via={page ? 'invite' : undefined}
          getFingerprint={getDeviceId}
          onSent={() => { cardSent.current = true; clearMessage(); cacheWishIdentity(wishName.trim()); }}
          // closing the steps before sending keeps the message, so it can be edited; after sending it starts fresh
          onClose={() => { setCardOpen(false); if (cardSent.current) clearMessage(); }}
          onAnother={() => { setCardOpen(false); clearMessage(); }}
        />
      )}
      {showWishVideoRecorder && (
        <VideoMessageRecorder onClose={() => setShowWishVideoRecorder(false)} onSend={handleSendVideoWish} maxSeconds={MAX_WISH_VIDEO_SECONDS} askConsent />
      )}
    </div>
  );
}
