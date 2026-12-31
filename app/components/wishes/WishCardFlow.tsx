'use client';

/**
 * The wish card steps that replace the plain "Send wish": choose a design (tabs: Recommended, Elegant, Classic,
 * Modern, themed from the event's category), preview the card with the guest's own words and name, send it, and a
 * "Send Another Wish" screen. The card is drawn by the server, so this only shows pictures: the same card appears on
 * the host's screen, in the feed and on the live stream. Same steps as the app (features/wishes/WishCardFlow).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { screenImages } from '@/lib/imageQuality';
import Title from '../../landing/Title';
import { failure, useWishWords, wishWords } from '../../wishes/copy';
import Dialog from '../Dialog';
import Icon from '../../explore/Icon';
import { useLook } from '@/lib/wishes/Say';
import Thin from '../Thin';
import '../sizes.css';
import '../../styles/base.css';
import './cardflow.css';

type Tpl = { id: string; tab: string; label: string; recommended: boolean };
type Catalogue = { caption: string; defaultTemplate: string; tabs: { key: string; label: string }[]; templates: Tpl[] };
type Visibility = 'public' | 'private';

/** The configured API address without a trailing slash: production's ends in one, and `//api/...` answers 400. */
const configuredApi = () => (process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/+$/, '');
const apiBase = () => (typeof window !== 'undefined' && process.env.NODE_ENV === 'production'
  ? '/api/proxy' : configuredApi());
/** Pictures load straight from the backend: the proxy is for JSON. */
const imgBase = () => configuredApi();

export const sampleUrl = (eventId: string, template: string, w = 420) =>
  `${imgBase()}/api/remote/public/events/${encodeURIComponent(eventId)}/wish-cards/sample?template=${encodeURIComponent(template)}&w=${w}`;
export const previewUrl = (eventId: string, template: string, name: string, message: string, w = 900, photo?: string | null) =>
  `${imgBase()}/api/remote/public/events/${encodeURIComponent(eventId)}/wish-cards/preview?template=${encodeURIComponent(template)}&name=${encodeURIComponent(name)}&message=${encodeURIComponent(message)}&w=${w}${photo ? `&photo=${encodeURIComponent(photo)}` : ''}`;

/** What to tell the guest for a failed send; the live composer uses it too. */
export const wishCardError = (msg: string): string => failure(wishWords('en'), msg);

export function WishCardFlow({ eventId, name, message, visibility, via, chooseVisibility, start, getFingerprint, onClose, onSent, onAnother }: {
  eventId: string;
  name: string;
  message: string;
  visibility: Visibility;
  via?: 'invite';
  /** Show the "on the event screen" choice (the wish form). The live composer has already asked. */
  chooseVisibility?: boolean;
  /** The design they chose before (the fan on the table): it opens on the finished card. */
  start?: string;
  getFingerprint: () => Promise<string>;
  onClose: () => void;
  onSent?: () => void;
  /** "Send Another Wish": the parent clears its message and shows the writing step again. */
  onAnother: () => void;
}) {
  const { c } = useWishWords(), look = useLook(), k = c.steps;
  const [cat, setCat] = useState<Catalogue | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState('recommended');
  const [pick, setPick] = useState<string | null>(start ?? null);
  /** The card as it was sent: the page behind clears its words the moment it is gone. */
  const [flown, setFlown] = useState('');
  const [step, setStep] = useState<'choose' | 'preview' | 'sent'>(start ? 'preview' : 'choose');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgReady, setImgReady] = useState(false);
  const [vis, setVis] = useState<Visibility>(visibility);
  // the guest's own photo for the left of the card, instead of the event's photo
  const [photo, setPhoto] = useState<{ id: string; url: string } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  /** Checks a chosen photo on the device first (same floor as the server), then uploads it and refreshes the preview. */
  const addPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    const { ok, message: why } = await screenImages([file], 'cardPhoto');
    if (ok.length === 0) { setPhotoError(why); return; }
    setPhotoBusy(true);
    try {
      const form = new FormData();
      form.append('photo', file);
      const res = await fetch(`${apiBase()}/api/remote/public/events/${encodeURIComponent(eventId)}/wish-cards/photo`, { method: 'POST', body: form });
      const body = await res.json().catch(() => ({}));
      if (body.action === 1 && body.data?.photo) {
        setPhoto({ id: body.data.photo, url: body.data.url });
        setImgReady(false);
      } else {
        setPhotoError(String(body.message || k.noPhoto));
      }
    } catch {
      setPhotoError(k.noLine);
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  const useEventPhoto = () => { setPhoto(null); setPhotoError(null); setImgReady(false); };

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetch(`${apiBase()}/api/remote/public/events/${encodeURIComponent(eventId)}/wish-cards/templates`);
        const body = await res.json();
        if (!live) return;
        if (body.action === 1) setCat(body.data as Catalogue);
        else setLoadError(body.message || k.noLoad);
      } catch {
        if (live) setLoadError(k.noLoad);
      }
    })();
    return () => { live = false; };
  }, [eventId]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => {
    if (!cat) return [];
    return cat.templates.filter((t) => (tab === 'recommended' ? t.recommended : t.tab === tab));
  }, [cat, tab]);

  const choose = (id: string) => {
    setPick(id);
    setImgReady(false);
    window.setTimeout(() => setStep('preview'), 320);
  };

  const send = async () => {
    if (!pick || busy) return;
    setBusy(true);
    setError(null);
    try {
      const fp = await getFingerprint();
      const res = await fetch(`${apiBase()}/api/remote/public/events/${encodeURIComponent(eventId)}/wishes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, message, visibility: vis, template: pick, ...(photo ? { photo: photo.id } : {}), deviceFingerprint: fp, ...(via ? { via } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.action === 1) {
        setFlown(previewUrl(eventId, pick, name, message, 900, photo?.id));
        setStep('sent');
        onSent?.();
      } else {
        setError(failure(c, String(data.message || '')));
      }
    } catch {
      setError(k.noLine);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ln wcf" data-no-translate="" data-look={look}>
      <Dialog labelledBy="wcf-title" onClose={onClose} busy={busy} wide closeLabel={k.close}>
        <div className="wcf-sheet" data-step={step}>
          {step === 'choose' && (
            <>
              <h2 id="wcf-title">{k.choose}</h2><p>{k.chooseLine}</p>
              {loadError ? <p className="wrong" role="alert">{loadError}</p> : null}
              {!cat && !loadError ? <p className="wcf-note" role="status">{k.loading}</p> : null}
              {cat && (
                <>
                  <div className="wcf-tabs" role="tablist">
                    {cat.tabs.map((t) => <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="wcf-tab" onClick={() => setTab(t.key)}>{k.tabs[t.key] ?? t.label}</button>)}
                  </div>
                  <div className="wcf-grid ck-keep-radius">
                    {shown.map((t) => <button key={t.id} type="button" className="wcf-card" onClick={() => choose(t.id)} aria-label={t.label} aria-pressed={pick === t.id}><Thin src={sampleUrl(eventId, t.id, 640)} w={640} loading="lazy" /></button>)}
                  </div>
                </>
              )}
            </>
          )}

          {step === 'preview' && pick && (
            <>
              <h2 id="wcf-title">{k.preview}</h2>
              <div className="wcf-preview">
                {!imgReady && <div className="wcf-skel" aria-hidden="true" />}
                <Thin src={previewUrl(eventId, pick, name, message, 900, photo?.id)} w={1080} alt={message} onLoad={() => setImgReady(true)} style={{ opacity: imgReady ? 1 : 0 }} />
              </div>
              <button type="button" className="ln-text" onClick={() => setStep('choose')}>{k.change}</button>
              <div className="wcf-photo">
                {photo ? <img src={photo.url} alt="" /> : null}
                <div><b>{k.photo}</b><small>{photo ? k.mine : k.theirs}</small></div>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void addPhoto(e.target.files?.[0])} aria-label={k.add} />
                <p><button type="button" className="ln-text" disabled={photoBusy || busy} onClick={() => fileRef.current?.click()}>{photoBusy ? k.adding : photo ? k.swap : k.add}</button>{photo ? <button type="button" className="ln-text" disabled={busy} onClick={useEventPhoto}>{k.event}</button> : null}</p>
              </div>
              {photoError ? <p className="wrong" role="alert">{photoError}</p> : null}
              {chooseVisibility ? (
                <label className="wcf-vis"><input type="checkbox" checked={vis === 'public'} onChange={(e) => setVis(e.target.checked ? 'public' : 'private')} /><span><b>{k.screen}</b><small>{vis === 'public' ? k.screenYes : k.screenNo}</small></span></label>
              ) : <p className="wcf-note">{vis === 'public' ? k.publicNote : k.privateNote}</p>}
              {error ? <p className="wrong" role="alert">{error}</p> : null}
              <button type="button" className="ln-btn ln-btn-pink wcf-send" onClick={send} disabled={busy || !imgReady}>{busy ? k.busy : k.send}</button>
            </>
          )}

          {step === 'sent' && (
            <div className="wcf-done" role="status">
              {flown && <span className="wcf-fly" aria-hidden="true"><Thin src={flown} w={1080} /><i>{look !== 'love' && <Icon name="check" size={30} />}</i></span>}
              <Title id="wcf-title" text={k.sent} />
              <p>{vis === 'public' ? k.sentPublic : k.screenNo}</p>
              <div className="ln-acts"><button type="button" className="ln-btn ln-btn-pink" onClick={onAnother}>{k.another}</button><button type="button" className="ln-btn ln-btn-line" onClick={onClose}>{k.done}</button></div>
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
}
