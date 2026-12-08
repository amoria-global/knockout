'use client';

/**
 * The wish card steps that replace the plain "Send wish": choose a design (tabs: Recommended, Elegant, Classic,
 * Modern, themed from the event's category), preview the card with the guest's own words and name, send it, and a
 * "Send Another Wish" screen. The card is drawn by the server, so this only shows pictures: the same card appears on
 * the host's screen, in the feed and on the live stream. Same steps and wording as the app (features/wishes/WishCardFlow).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { screenImages } from '@/lib/imageQuality';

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

/** What to tell the guest for a failed send; the same wording as the plain wish form used. */
export function wishCardError(msg: string): string {
  if (msg.includes('turned off wish invites')) return msg;
  if (msg.includes('closed for this event') || msg.includes('only allowed before')) return 'Wishes are closed for this event.';
  if (msg.includes('rate') || msg.includes('limit')) return 'You’re sending wishes too quickly. Please wait a moment.';
  if (msg.includes('restricted') || msg.includes('blocked')) return 'Your message contains restricted content (emails, phone numbers, or links).';
  return msg || 'Could not send your wish card. Please try again.';
}

export function WishCardFlow({ eventId, name, message, visibility, via, chooseVisibility, getFingerprint, onClose, onSent, onAnother }: {
  eventId: string;
  name: string;
  message: string;
  visibility: Visibility;
  via?: 'invite';
  /** Show the "on the event screen" choice (the wish form). The live composer has already asked. */
  chooseVisibility?: boolean;
  getFingerprint: () => Promise<string>;
  onClose: () => void;
  onSent?: () => void;
  /** "Send Another Wish": the parent clears its message and shows the writing step again. */
  onAnother: () => void;
}) {
  const [cat, setCat] = useState<Catalogue | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState('recommended');
  const [pick, setPick] = useState<string | null>(null);
  const [step, setStep] = useState<'choose' | 'preview' | 'sent'>('choose');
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
        setPhotoError(String(body.message || 'We could not add that photo. Please try another one.'));
      }
    } catch {
      setPhotoError('Connection error. Please try again.');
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
        else setLoadError(body.message || 'Could not load the card designs.');
      } catch {
        if (live) setLoadError('Connection error. Please try again.');
      }
    })();
    return () => { live = false; };
  }, [eventId]);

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
        setStep('sent');
        onSent?.();
      } else {
        setError(wishCardError(String(data.message || '')));
      }
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wcf-scrim" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <style>{CSS}</style>
      <div className={`wcf-sheet${step === 'sent' ? ' wcf-sheet--sent' : ''}`} role="dialog" aria-modal="true" aria-label="Wish card">
        {step === 'choose' && (
          <>
            <div className="wcf-head">
              <i className="bi bi-collection wcf-head-ico" aria-hidden="true" />
              <div>
                <h3>Choose a Card Format</h3>
                <p>Pick a design that fits your wish</p>
              </div>
              <button type="button" className="wcf-x" onClick={onClose} aria-label="Close"><i className="bi bi-x-lg" aria-hidden="true" /></button>
            </div>
            {loadError ? <p className="wcf-err" role="alert">{loadError}</p> : null}
            {!cat && !loadError ? <p className="wcf-note" role="status">Loading designs…</p> : null}
            {cat && (
              <>
                <div className="wcf-tabs" role="tablist">
                  {cat.tabs.map((t) => (
                    <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`wcf-tab${tab === t.key ? ' on' : ''}`} onClick={() => setTab(t.key)}>{t.label}</button>
                  ))}
                </div>
                <div className="wcf-grid">
                  {shown.map((t) => (
                    <button key={t.id} type="button" className={`wcf-card${pick === t.id ? ' on' : ''}`} onClick={() => choose(t.id)} aria-label={`${t.label} card`} aria-pressed={pick === t.id}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={sampleUrl(eventId, t.id)} alt="" loading="lazy" />
                      {pick === t.id ? <span className="wcf-check"><i className="bi bi-check-lg" aria-hidden="true" /></span> : null}
                      <span className="wcf-cap">{t.label}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {step === 'preview' && pick && (
          <>
            <div className="wcf-head wcf-head--bar">
              <button type="button" className="wcf-back" onClick={() => setStep('choose')} aria-label="Back to designs"><i className="bi bi-chevron-left" aria-hidden="true" /></button>
              <h3>Preview Your Wish Card</h3>
              <span className="wcf-gap" />
            </div>
            <div className="wcf-preview">
              {!imgReady && <div className="wcf-skel" aria-hidden="true" />}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl(eventId, pick, name, message, 900, photo?.id)} alt={`Your wish card: ${message}`} onLoad={() => setImgReady(true)} style={{ opacity: imgReady ? 1 : 0 }} />
            </div>
            <button type="button" className="wcf-link" onClick={() => setStep('choose')}>Change design</button>
            <div className="wcf-photo">
              <div className="wcf-photo-row">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="wcf-photo-thumb" src={photo.url} alt="Your photo on the card" />
                ) : null}
                <div className="wcf-photo-text">
                  <b>Photo on your card</b>
                  <small>{photo ? 'Your own photo is shown on the left.' : 'The event photo is shown on the left. Add a clear, good quality photo of your own with your loved one to use instead (at least 800 x 640).'}</small>
                </div>
              </div>
              <div className="wcf-photo-actions">
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void addPhoto(e.target.files?.[0])} aria-label="Choose your photo" />
                <button type="button" className="wcf-tab" disabled={photoBusy || busy} onClick={() => fileRef.current?.click()}>{photoBusy ? 'Adding…' : photo ? 'Change my photo' : 'Use my own photo'}</button>
                {photo ? <button type="button" className="wcf-link" disabled={busy} onClick={useEventPhoto}>Use the event photo</button> : null}
              </div>
              {photoError ? <p className="wcf-err" role="alert">{photoError}</p> : null}
            </div>
            {error ? <p className="wcf-err" role="alert">{error}</p> : null}
            <button type="button" className="wcf-send" onClick={send} disabled={busy || !imgReady}>
              <i className="bi bi-send" aria-hidden="true" /> {busy ? 'Sending…' : 'Send Wish Card'}
            </button>
            {chooseVisibility ? (
              <label className="wcf-vis">
                <input type="checkbox" checked={vis === 'public'} onChange={(e) => setVis(e.target.checked ? 'public' : 'private')} />
                <span><b>Show it on the event screen</b><small>{vis === 'public' ? 'Shown once the host approves it.' : 'Only the host will see it.'}</small></span>
              </label>
            ) : (
              <p className="wcf-note">{vis === 'public' ? 'Public cards are shown on the event screen once the host approves them.' : 'Private cards are only seen by the host.'}</p>
            )}
          </>
        )}

        {step === 'sent' && (
          <div className="wcf-done" role="status">
            <span className="wcf-tick"><i className="bi bi-check-lg" aria-hidden="true" /></span>
            <h3>Your Wish Card has been sent!</h3>
            <p>{vis === 'public' ? 'It will appear on the event screen and live stream once the host approves it.' : 'Only the host will see it.'}</p>
            <button type="button" className="wcf-another" onClick={onAnother}><i className="bi bi-plus-circle-fill" aria-hidden="true" /> Send Another Wish</button>
            <button type="button" className="wcf-link wcf-link--light" onClick={onClose}>Done</button>
          </div>
        )}
      </div>
    </div>
  );
}

const CSS = `
.wcf-scrim{position:fixed;inset:0;z-index:2147483000;background:rgba(8,20,48,.55);backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center}
@media (min-width:700px){.wcf-scrim{align-items:center}}
.wcf-sheet{width:min(560px,100%);max-height:94vh;overflow:auto;background:#f4f6fb;color:#0f1f46;border-radius:26px 26px 0 0;padding:18px 16px 22px;box-shadow:0 -10px 40px rgba(0,0,0,.3);display:flex;flex-direction:column;gap:12px}
@media (min-width:700px){.wcf-sheet{border-radius:26px}}
.wcf-sheet--sent{background:linear-gradient(180deg,#1b2447,#0d1330);color:#fff}
.wcf-head{display:flex;align-items:center;gap:12px}
.wcf-head h3{margin:0;font-size:1.15rem;font-weight:800;color:#083a85}
.wcf-head p{margin:2px 0 0;font-size:.82rem;color:#5b6784}
.wcf-head-ico{font-size:1.5rem;color:#083a85}
.wcf-head--bar{justify-content:space-between}
.wcf-x,.wcf-back{margin-left:auto;border:0;background:transparent;font-size:1.1rem;color:#334066;cursor:pointer;min-width:44px;min-height:44px;border-radius:12px}
.wcf-back{margin-left:0}.wcf-gap{width:44px}
.wcf-x:focus-visible,.wcf-back:focus-visible,.wcf-tab:focus-visible,.wcf-card:focus-visible,.wcf-send:focus-visible,.wcf-link:focus-visible,.wcf-another:focus-visible{outline:3px solid #f20c8f;outline-offset:2px}
.wcf-tabs{display:flex;gap:8px;overflow-x:auto;padding:2px 0}
.wcf-tab{border:1px solid #cdd5e8;background:#fff;color:#334066;border-radius:999px;padding:9px 16px;font-weight:700;font-size:.88rem;cursor:pointer;white-space:nowrap;min-height:44px}
.wcf-tab.on{background:#083a85;border-color:#083a85;color:#fff}
.wcf-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
@media (min-width:520px){.wcf-grid{grid-template-columns:repeat(3,1fr)}}
.wcf-card{position:relative;border:2px solid transparent;background:#fff;border-radius:14px;padding:4px;cursor:pointer;display:flex;flex-direction:column;gap:4px;box-shadow:0 4px 14px rgba(8,58,133,.12)}
.wcf-card img{width:100%;aspect-ratio:1500/960;object-fit:cover;border-radius:10px;display:block;background:#e6eaf4}
.wcf-card.on{border-color:#083a85}
.wcf-cap{font-size:.74rem;font-weight:700;color:#334066}
.wcf-check{position:absolute;top:-8px;right:-8px;width:30px;height:30px;border-radius:50%;background:#083a85;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.3)}
.wcf-preview{position:relative;border-radius:16px;overflow:hidden;background:#e6eaf4;aspect-ratio:1500/960}
.wcf-preview img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:opacity .25s}
.wcf-skel{position:absolute;inset:0;background:linear-gradient(90deg,#e6eaf4,#f4f6fb,#e6eaf4);background-size:200% 100%;animation:wcfs 1.2s linear infinite}
@keyframes wcfs{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.wcf-skel{animation:none}.wcf-preview img{transition:none}}
.wcf-send{border:0;border-radius:16px;background:linear-gradient(180deg,#1f63c9,#083a85);color:#fff;font-weight:800;font-size:1.02rem;padding:15px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;min-height:52px}
.wcf-send:disabled{opacity:.55;cursor:not-allowed}
.wcf-link{border:0;background:transparent;color:#083a85;font-weight:700;cursor:pointer;min-height:44px}
.wcf-link--light{color:#cfd8f5}
.wcf-vis{display:flex;gap:12px;align-items:center;background:#fff;border:1px solid #cdd5e8;border-radius:14px;padding:12px;cursor:pointer}.wcf-vis input{width:22px;height:22px;accent-color:#083a85}.wcf-vis b{display:block;font-size:.92rem}.wcf-vis small{display:block;color:#5b6784;font-size:.8rem}
.wcf-photo{display:flex;flex-direction:column;gap:8px;background:#fff;border:1px solid #cdd5e8;border-radius:14px;padding:12px}.wcf-photo-row{display:flex;gap:12px;align-items:center}.wcf-photo-thumb{width:64px;height:64px;object-fit:cover;border-radius:12px;flex:none}.wcf-photo-text b{display:block;font-size:.92rem}.wcf-photo-text small{display:block;color:#5b6784;font-size:.8rem;line-height:1.35}.wcf-photo-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.wcf-photo-actions .wcf-tab:disabled{opacity:.55;cursor:not-allowed}
.wcf-note{margin:0;font-size:.8rem;color:#5b6784;text-align:center}
.wcf-err{margin:0;color:#b42318;font-weight:600;font-size:.88rem}
.wcf-done{display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;padding:22px 8px 8px}
.wcf-done h3{margin:0;font-size:1.5rem;font-weight:800}
.wcf-done p{margin:0;color:#cfd8f5;font-size:.95rem;max-width:34ch}
.wcf-tick{width:84px;height:84px;border-radius:50%;background:#2fb457;color:#fff;font-size:2.6rem;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 10px rgba(47,180,87,.25)}
.wcf-another{border:0;border-radius:999px;background:#fff;color:#083a85;font-weight:800;padding:14px 24px;cursor:pointer;display:flex;align-items:center;gap:10px;min-height:52px;font-size:1rem}
`;
