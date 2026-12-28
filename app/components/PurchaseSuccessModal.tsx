"use client";

import Frame from './payments/Frame';
import { usePayCopy } from './payments/payCopy';
import { useEffect, useRef, useState } from "react";

/**
 * Minimal row shape the modal needs to render a thumbnail and trigger
 * a per-image download. Other callers pass their own richer shape - we
 * only read these fields. Keeping the surface narrow lets both
 * /user/browse-photos and /user/browse-photos/[slug] share this
 * component without coupling on the full BrowseRow.
 */
export interface PurchasedItem {
  imageId: string;
  fileUrl: string;
}

const BACKEND_BASE = (process.env.NEXT_PUBLIC_API_URL
    || "https://backend.connekyt.com").replace(/\/$/, "");

const POLL_MS = 3000;
const TIMEOUT_MS = 10 * 60 * 1000;

/**
 * Post-payment in-page modal - polls status until COMPLETED, auto-fires
 * a one-time ZIP download, and gives the buyer per-image and batched
 * download. Email delivery happens server-side (ContentZipService,
 * idempotent - one mail per refid).
 */
export default function PurchaseSuccessModal({
  refid, items, email, onClose, night = true,
}: {
  refid: string;
  items: PurchasedItem[];
  email: string;
  onClose: () => void;
  night?: boolean;
}) {
  const c = usePayCopy(), t = c.after, [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<'PENDING' | 'COMPLETED' | 'FAILED'>('PENDING');
  const [unlockCode, setUnlockCode] = useState<string | undefined>(undefined);
  const [timedOut, setTimedOut] = useState(false);
  // Signed, expiring links the server hands out (a bare purchase reference opens nothing any more).
  const [zipUrl, setZipUrl] = useState<string | undefined>(undefined);
  const [ownUrls, setOwnUrls] = useState<Record<string, string>>({});
  const [clipLinks, setClipLinks] = useState<{ id: string; title?: string; downloadUrl: string }[]>([]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(items.map(i => i.imageId)));
  const didAutoDownloadRef = useRef(false);

  // Poll until COMPLETED / FAILED / timeout.
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const start = Date.now();

    const poll = async () => {
      try {
        const res = await fetch(`${BACKEND_BASE}/api/public/content/purchase/${refid}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const j = await res.json();
        if (j?.action !== 1 || !j.data) throw new Error(j?.message || 'Unknown');
        if (stopped) return;
        setStatus(j.data.status);
        if (j.data.unlockCode) setUnlockCode(j.data.unlockCode);
        if (j.data.downloadUrl) setZipUrl(j.data.downloadUrl);
        if (Array.isArray(j.data.clips)) setClipLinks(j.data.clips);
        if (j.data.status === 'COMPLETED' || j.data.status === 'FAILED') return;
        if (Date.now() - start > TIMEOUT_MS) { setTimedOut(true); return; }
        timer = setTimeout(poll, POLL_MS);
      } catch {
        if (stopped) return;
        timer = setTimeout(poll, POLL_MS * 2);
      }
    };
    void poll();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [refid]);

  // With the unlock code, ask for a viewing link per photo: the original of a photo you own, for you only.
  useEffect(() => {
    if (status !== 'COMPLETED' || !unlockCode) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${BACKEND_BASE}/api/public/content/unlock`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: unlockCode }),
        });
        const j = await res.json();
        if (cancelled || j?.action !== 1) return;
        const map: Record<string, string> = {};
        for (const it of (j.data?.items || [])) if (it.viewUrl) map[it.id] = it.viewUrl;
        setOwnUrls(map);
        if (j.data?.zipUrl) setZipUrl(prev => prev || j.data.zipUrl);
      } catch { /* the emailed link still works */ }
    })();
    return () => { cancelled = true; };
  }, [status, unlockCode]);

  // Trigger ZIP auto-download exactly once when COMPLETED and a signed link is available.
  useEffect(() => {
    if (status !== 'COMPLETED' || didAutoDownloadRef.current || !zipUrl) return;
    didAutoDownloadRef.current = true;
    const a = document.createElement('a');
    a.href = zipUrl;
    a.download = `connekyt-photos-${refid}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, [status, zipUrl, refid]);

  /**
   * Originals of sold-per-photo albums are gated server-side
   * (PaidMediaAccessGuard), so every request for one has to carry this
   * purchase's refid. Without it the buyer's own photos come back 403.
   */
  const withRefid = (url: string) =>
    !url || url.includes('refid=') ? url : `${url}${url.includes('?') ? '&' : '?'}refid=${encodeURIComponent(refid)}`;

  const downloadOne = (it: PurchasedItem) => {
    const own = ownUrls[it.imageId];
    if (!own) return; // not ready yet: the ZIP and the email carry the same files
    const a = document.createElement('a');
    a.href = own;
    a.download = '';
    a.target = '_blank';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const downloadSelected = () => {
    const targets = items.filter(i => selected.has(i.imageId));
    let i = 0;
    const fire = () => {
      if (i >= targets.length) return;
      downloadOne(targets[i++]);
      setTimeout(fire, 200);
    };
    fire();
  };

  const toggleSel = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const allChecked = selected.size === items.length && items.length > 0;
  const toggleAll = () => {
    if (allChecked) setSelected(new Set());
    else setSelected(new Set(items.map(i => i.imageId)));
  };

  const good = status === 'COMPLETED', bad = status === 'FAILED', pile = items.slice(0, 3).filter((i) => i.fileUrl);
  const copy = () => { if (unlockCode) navigator.clipboard?.writeText(unlockCode).then(() => setCopied(true)).catch(() => {}); };
  return (
    <Frame night={night} tone={good ? 'good' : bad ? 'bad' : 'house'} party={good} mark={good} title={t.photos} subtitle={good ? email : undefined} onClose={onClose}
      // eslint-disable-next-line @next/next/no-img-element
      scene={pile.length ? <div className="pay-pile" data-n={pile.length}>{pile.map((i) => <img key={i.imageId} src={withRefid(i.fileUrl)} alt="" />)}</div> : <span data-x="📸" />}>
      {!good ? (
        <div className="pay-say" role={bad ? 'alert' : 'status'}><h3 tabIndex={-1}>{bad ? t.no : t.wait}</h3><p>{bad ? t.noLine : timedOut ? t.slow(email) : t.waitLine(email)}</p>{!bad && !timedOut && <i className="pay-wait" aria-hidden="true" />}<div className="pay-acts"><button type="button" className="ln-btn ln-btn-line" onClick={onClose}>{c.close}</button></div></div>
      ) : (
        <div>
          <h3 tabIndex={-1}>{t.ready}</h3><p className="pay-soft" role="status">{t.readyLine(email)}</p>
          {items.length > 0 && (
            <>
              <p className="pay-picked"><label><input type="checkbox" checked={allChecked} onChange={toggleAll} />{t.all}</label><span aria-live="polite">{t.chosen(selected.size, items.length)}</span></p>
              <div className="pay-bought">
                {items.map((it, n) => (
                  <div key={it.imageId} data-on={selected.has(it.imageId) || undefined}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={withRefid(it.fileUrl)} alt="" loading="lazy" />
                    <input type="checkbox" checked={selected.has(it.imageId)} onChange={() => toggleSel(it.imageId)} aria-label={t.one(n + 1)} />
                    {ownUrls[it.imageId] && <button type="button" onClick={() => downloadOne(it)} aria-label={t.takeOne(n + 1)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14" /></svg></button>}
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="pay-acts">
            {items.length > 0 && <button type="button" className="ln-btn ln-btn-pink" onClick={downloadSelected} disabled={selected.size === 0 || Object.keys(ownUrls).length === 0}>{t.take}</button>}
            {zipUrl && <a className="ln-btn ln-btn-line" href={zipUrl} download={`connekyt-photos-${refid}.zip`}>{t.zip}</a>}
            {clipLinks.map((x) => <a key={x.id} className="ln-btn ln-btn-line" href={x.downloadUrl}>{x.title || t.clip}</a>)}
          </div>
          {unlockCode && <p className="pay-code"><span>{t.code}</span><code>{unlockCode}</code><button type="button" className="ln-text" onClick={copy}>{copied ? t.copied : t.copy}</button></p>}
        </div>
      )}
    </Frame>
  );
}
