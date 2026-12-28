'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useWizardCopy } from '@/app/sign/wizardCopy';
import { metalOf } from '@/app/styles/metal';
import { capitalStart } from '@/lib/text/capitals';
import Icon from '../explore/Icon';
import {
  ACCEPTED_PRICE_LIST_TYPES,
  checkPriceListFiles,
  fitPackagesToTiers,
  readingStage,
  scanPriceList,
  type PackageImportResult,
  type PriceListDraft,
  type PriceListImportState,
  withoutAssumed,
} from '@/lib/photographer/ai-package-import';

interface PriceListImportProps {
  /** Kept by the wizard, so the Outdoor and Indoor steps share one upload. */
  state: PriceListImportState;
  onStateChange: (update: (prev: PriceListImportState) => PriceListImportState) => void;
  /** Makes sure the photographer has a session before the upload; the AI reader needs one. */
  ensureSession: () => Promise<{ success: boolean; error?: string }>;
  /** Fills the wizard's tiers with the organized packages. */
}

const draftTitle = (d: PriceListDraft) => capitalStart((d.originalTitle || d.packageName || 'Untitled package').trim());

/**
 * The profile's "Upload & Create Packages" flow for the signup wizard: upload a menu PDF, Word document
 * or photos, let the AI organize the packages, sort them into Indoor and Outdoor, then fill the Silver,
 * Gold and Diamond (then Premium, Basic...) named packages. On signup this is the only way to add packages.
 */
const PriceListImport: React.FC<PriceListImportProps> = ({ state, onStateChange, ensureSession }) => {
  const c = useWizardCopy(), inputRef = useRef<HTMLInputElement>(null), [over, setOver] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [waited, setWaited] = useState(0);
  const { step, files, defaultSession, drafts } = state;
  // What the reader is doing, so the wait is never a silent spinner.
  useEffect(() => {
    if (!scanning) { setWaited(0); return; }
    const startedAt = Date.now();
    const timer = setInterval(() => setWaited(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [scanning]);
  const set = (patch: Partial<PriceListImportState>) => onStateChange(prev => ({ ...prev, ...patch }));

  const addFiles = (list: FileList | null) => {
    const picked = list ? Array.from(list) : [];
    if (picked.length === 0) return;
    const next = [...files, ...picked];
    const problem = checkPriceListFiles(next);
    setError(problem ?? '');
    set({ files: next });
    // One less button to press: a valid choice starts reading at once. The files stay listed, so a failed
    // reading can be retried, and a second file can still be added before pressing the button on a retry.
    if (!problem && !scanning) void scan(next);
  };

  const scan = async (list: File[] = files) => {
    const problem = checkPriceListFiles(list);
    if (problem) { setError(problem); return; }
    setError('');
    setScanning(true);
    try {
      const session = await ensureSession();
      if (!session.success) throw new Error(session.error || 'Could not start your session. Please try again.');
      const found = await scanPriceList(list, defaultSession);
      set({ drafts: found, step: 2 });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We could not read that document. Try a clearer photo or a PDF.');
    } finally {
      setScanning(false);
    }
  };

  const updateDraft = (tempId: string, patch: Partial<PriceListDraft>) =>
    set({ drafts: drafts.map(d => (d.tempId === tempId ? { ...d, ...withoutAssumed(d, patch) } : d)) });
  const removeDraft = (tempId: string) => set({ drafts: drafts.filter(d => d.tempId !== tempId) });

  const fitted = fitPackagesToTiers(drafts);
  const savedCount = (['outdoor', 'studio'] as const)
    .reduce((n, k) => n + Object.keys(fitted[k].tiers).length + fitted[k].extras.length, 0);

  const money = (n: number) => `${fitted.currencyCode ? `${fitted.currencyCode} ` : ''}${n.toLocaleString('en-US')}`;
  const where = (value: 'OUTDOOR' | 'STUDIO' | undefined, pick: (v: 'OUTDOOR' | 'STUDIO') => void, label: string) => <div className="ln-chips" role="group" aria-label={label}>{(['OUTDOOR', 'STUDIO'] as const).map((v) => <button key={v} type="button" className="ln-chip" aria-pressed={value === v} onClick={() => pick(v)}>{c.places[v]}</button>)}</div>;
  /** Only what the document has, the most expensive first: no tier is required, so missing ones are simply not listed. */
  const review = (label: string, session: PackageImportResult['outdoor']) => {
    const rows = [...(['Diamond', 'Gold', 'Silver'] as const).flatMap((t) => (session.tiers[t] ? [{ name: t as string, title: session.titles[t], value: money(session.tiers[t]!.price) }] : [])), ...session.extras.map((e) => ({ name: e.name, title: e.title, value: money(e.price) })), ...session.leftOut.map((t) => ({ name: '', title: t, value: c.leftOut }))];
    return rows.length ? <section className="wz-review"><h3>{label}</h3><ul>{rows.map((r, i) => <li key={i} data-metal={r.name ? metalOf(r.name) : undefined}>{r.name && <i aria-hidden="true" />}<span><b>{r.name || capitalStart(r.title ?? '')}</b>{r.name && capitalStart(r.title ?? '')}</span><strong>{r.value}</strong></li>)}</ul></section> : null;
  };

  return (
    <div className="wz-list">
      <ol className="wz-tabs">{c.listTabs.map((t, i) => { const n = (i + 1) as 1 | 2 | 3; return <li key={t} aria-current={step === n ? 'step' : undefined} data-done={step > n || undefined}>{step > n ? <button type="button" onClick={() => { setError(''); set({ step: n }); }}>{t}</button> : <span>{t}</span>}</li>; })}</ol>
      {error && <p className="wz-bad" role="alert">{c.say(error)}</p>}

      {step === 1 && (
        <>
          <input ref={inputRef} type="file" accept={ACCEPTED_PRICE_LIST_TYPES} multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
          <button type="button" className="wz-drop wz-paper ck-keep-radius" data-over={over || undefined} data-reading={scanning || undefined} disabled={scanning} onClick={() => inputRef.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); }}>
            {/* A sheet with prices on it; while it is read, a line of light runs down over it. */}
            <span className="wz-sheet" aria-hidden="true"><i /><i /><i /><i /><i /></span>
            <span><b>{scanning ? `${c.say(readingStage(waited))}...` : c.listDrop}</b>{scanning ? c.reading : c.listDropLine}</span>
          </button>
          <span className="ln-hear" role="status" aria-live="polite">{scanning ? c.reading : ''}</span>
          {files.length > 0 && <ul className="wz-files">{files.map((f, i) => <li key={`${f.name}-${i}`}>{f.name}<button type="button" aria-label={`${c.takeOut} ${f.name}`} onClick={() => { setError(''); set({ files: files.filter((_, k) => k !== i) }); }}><Icon name="close" size={13} /></button></li>)}</ul>}
          <div className="wz-row"><span>{c.unsure}</span>{where(defaultSession, (v) => set({ defaultSession: v }), c.unsure)}</div>
          {files.length > 0 && !scanning && <button type="button" className="ln-btn ln-btn-navy" onClick={() => void scan()}>{error ? c.retry : c.read}</button>}
        </>
      )}

      {step === 2 && (
        <>
          <p>{drafts.length ? c.found(drafts.length) : c.noPacks}</p>
          {drafts.map((d) => {
            const priced = Number(d.price) > 0;
            return (
              <article key={d.tempId} className="wz-draft">
                <header><h3>{draftTitle(d)}</h3>{priced ? <strong>{`${d.currencyCode ? `${d.currencyCode} ` : ''}${Math.round(Number(d.price)).toLocaleString('en-US')}`}</strong> : <strong data-missing="">{c.noPrice}</strong>}</header>
                <div className="wz-four">
                  {([['price', c.price, d.price], ['durationHours', c.hours, d.durationHours], ['includedPhotos', c.photosN, d.includedPhotos], ['deliveryDays', c.days, d.deliveryDays]] as const).map(([key, label, value]) => {
                    const flagged = (d.assumedFields ?? []).includes(key);
                    return <label key={key}>{flagged && <em>{c.checkIt}</em>}{label}<input type="text" inputMode="numeric" value={value ? Number(value).toLocaleString('en-US') : ''} placeholder="0" data-flag={flagged || (key === 'price' && !priced) || undefined} onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '')); updateDraft(d.tempId, { [key]: n > 0 ? n : null } as Partial<PriceListDraft>); }} /></label>;
                  })}
                </div>
                {(d.ingredients ?? []).length > 0 && <p>{(d.ingredients ?? []).join(', ')}</p>}
                <footer>{where(d.serviceType as 'OUTDOOR' | 'STUDIO' | undefined, (v) => updateDraft(d.tempId, { serviceType: v }), draftTitle(d))}<button type="button" className="ln-text" aria-label={`${c.takeOut} ${draftTitle(d)}`} onClick={() => removeDraft(d.tempId)}>{c.takeOut}</button></footer>
              </article>
            );
          })}
        </>
      )}

      {step === 3 && <><p>{savedCount > 0 ? <><b>{c.willSave(savedCount)}.</b> {c.order}</> : <b>{c.noneSaved}</b>}</p>{review(c.places.OUTDOOR, fitted.outdoor)}{review(c.places.STUDIO, fitted.studio)}</>}
    </div>
  );
};

export default PriceListImport;
