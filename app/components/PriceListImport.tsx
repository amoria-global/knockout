'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ACCEPTED_PRICE_LIST_TYPES,
  assumedNote,
  checkPriceListFiles,
  fitPackagesToTiers,
  readingStage,
  scanPriceList,
  type PackageImportResult,
  type PriceListDraft,
  type PriceListImportState,
  withoutAssumed,
} from '@/lib/photographer/ai-package-import';

const PINK = '#F20C8F';
const NAVY = '#083A85';
const TEXT_PRIMARY = '#111827';
const TEXT_SECONDARY = '#374151';
const TEXT_MUTED = '#6b7280';
const BORDER = '#e5e7eb';
const SURFACE = '#f9fafb';
const ERROR = '#b91c1c';
const WARN = '#92400E';
const WARN_BG = '#FEF3C7';

const SESSIONS = [['STUDIO', 'Indoor (Studio)'], ['OUTDOOR', 'Outdoor (Events)']] as const;
// Short labels so the three steps stay on one line each on a phone.
const STEPS = [[1, '1. Upload'], [2, '2. Organize'], [3, '3. Review']] as const;

interface PriceListImportProps {
  /** Kept by the wizard, so the Outdoor and Indoor steps share one upload. */
  state: PriceListImportState;
  onStateChange: (update: (prev: PriceListImportState) => PriceListImportState) => void;
  /** Makes sure the photographer has a session before the upload; the AI reader needs one. */
  ensureSession: () => Promise<{ success: boolean; error?: string }>;
  /** Fills the wizard's tiers with the organized packages. */
}

const priceText = (d: PriceListDraft) => {
  const n = typeof d.price === 'number' ? d.price : Number(String(d.price ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? `${Math.round(n).toLocaleString()} ${d.currencyCode || ''}`.trim() : 'Price needed';
};

const draftTitle = (d: PriceListDraft) => (d.originalTitle || d.packageName || 'Untitled package').trim();

/**
 * The profile's "Upload & Create Packages" flow for the signup wizard: upload a menu PDF, Word document
 * or photos, let the AI organize the packages, sort them into Indoor and Outdoor, then fill the Silver,
 * Gold and Diamond (then Premium, Basic...) named packages. On signup this is the only way to add packages.
 */
const PriceListImport: React.FC<PriceListImportProps> = ({ state, onStateChange, ensureSession }) => {
  const inputRef = useRef<HTMLInputElement>(null);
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

  const pill = (active: boolean): React.CSSProperties => ({
    padding: '8px 14px', borderRadius: 10, fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
    border: `1.5px solid ${active ? PINK : BORDER}`,
    background: active ? PINK : '#fff', color: active ? '#fff' : TEXT_PRIMARY,
  });
  const primaryBtn = (disabled: boolean): React.CSSProperties => ({
    padding: '12px 18px', borderRadius: 12, border: 'none', fontSize: 13.5, fontWeight: 800, color: '#fff',
    background: disabled ? '#d1d5db' : `linear-gradient(135deg, ${NAVY} 0%, ${PINK} 130%)`,
    cursor: disabled ? 'not-allowed' : 'pointer',
  });

  const money = (n: number) => `${n.toLocaleString()}${fitted.currencyCode ? ` ${fitted.currencyCode}` : ''}`;

  /** One session's packages in the dashboard's order: Diamond, Gold, Silver, then Premium, Basic, Tier 6... */
  /** Only what the document has: no tier is required, so missing ones are simply not listed. */
  const reviewSession = (label: string, session: PackageImportResult['outdoor']) => {
    const rows: { name: string; title?: string; value: string; tone: 'ok' | 'muted' }[] = [];
    (['Diamond', 'Gold', 'Silver'] as const).forEach(t => {
      const v = session.tiers[t];
      if (v) rows.push({ name: t, title: session.titles[t], value: money(v.price), tone: 'ok' });
    });
    session.extras.forEach(e => rows.push({ name: e.name, title: e.title, value: money(e.price), tone: 'ok' }));
    session.leftOut.forEach(t => rows.push({ name: 'No price', title: t, value: 'Not saved', tone: 'muted' }));
    if (rows.length === 0) return null;
    const color = { ok: NAVY, muted: TEXT_MUTED };
    return (
      <div style={{ padding: 14, borderRadius: 14, border: `1px solid ${BORDER}`, background: '#fff' }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: TEXT_PRIMARY, marginBottom: 8 }}>{label}</div>
        {rows.map((r, i) => (
          <div key={`${r.name}-${i}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, fontSize: 12.5, padding: '6px 0', borderTop: `1px solid ${SURFACE}` }}>
            <span style={{ minWidth: 0 }}>
              <span style={{ fontWeight: 800, color: TEXT_SECONDARY }}>{r.name}</span>
              {r.title && <span style={{ color: TEXT_MUTED, marginLeft: 6, wordBreak: 'break-word' }}>{r.title}</span>}
            </span>
            <span style={{ fontWeight: 800, color: color[r.tone], whiteSpace: 'nowrap' }}>{r.value}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {STEPS.map(([num, label]) => {
          const active = step === num;
          const done = step > num;
          return (
            <div key={num} role={done ? 'button' : undefined} tabIndex={done ? 0 : undefined}
              onClick={done ? () => { setError(''); set({ step: num }); } : undefined}
              onKeyDown={done ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set({ step: num }); } } : undefined}
              style={{ cursor: done ? 'pointer' : 'default',
              padding: '8px 6px', borderRadius: 10, textAlign: 'center', fontSize: 11.5, fontWeight: 800,
              border: `1.5px solid ${active || done ? PINK : BORDER}`,
              background: active ? 'rgba(242,12,143,0.08)' : '#fff',
              color: active || done ? PINK : TEXT_MUTED,
            }}>{label}</div>
          );
        })}
      </div>

      {error && (
        <div role="alert" style={{ fontSize: 12.5, color: ERROR, fontWeight: 600, lineHeight: 1.45 }}>{error}</div>
      )}

      {step === 1 && (
        <div style={{ padding: 16, borderRadius: 16, border: `1px solid ${BORDER}`, background: SURFACE, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: PINK, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 7 }}>Packages with no Indoor / Outdoor label</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {SESSIONS.map(([st, label]) => (
                <button key={st} type="button" onClick={() => set({ defaultSession: st })} style={pill(defaultSession === st)}>{label}</button>
              ))}
            </div>
            <div style={{ fontSize: 11.5, color: TEXT_MUTED, marginTop: 6 }}>
              We read Indoor and Outdoor from your document. A package it doesn&apos;t label goes here; you can move it in the next step.
            </div>
          </div>

          <div>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED_PRICE_LIST_TYPES}
              multiple
              style={{ display: 'none' }}
              onChange={e => { addFiles(e.target.files); e.target.value = ''; }}
            />
            <div
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
              style={{
                padding: '22px 16px', borderRadius: 14, border: `2px dashed ${PINK}`, background: '#fff',
                color: PINK, fontWeight: 800, fontSize: 13.5, cursor: 'pointer',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center',
              }}
            >
              <i className="bi bi-cloud-arrow-up" style={{ fontSize: 26 }} aria-hidden />
              <span>Choose Menu PDF or Package Photos</span>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: TEXT_MUTED }}>PDF, Word document or photos, up to 5 files</span>
            </div>
            {files.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {files.map((f, idx) => (
                  <span key={`${f.name}-${idx}`} style={{
                    padding: '5px 10px', borderRadius: 999, background: '#fff', border: `1px solid ${BORDER}`,
                    fontSize: 11.5, fontWeight: 700, color: TEXT_PRIMARY, display: 'inline-flex', alignItems: 'center', gap: 6,
                    maxWidth: '100%', wordBreak: 'break-all',
                  }}>
                    {f.name}
                    <button type="button" aria-label={`Remove ${f.name}`}
                      onClick={() => { const next = files.filter((_, i) => i !== idx); setError(''); set({ files: next }); }}
                      style={{ background: 'none', border: 'none', color: ERROR, cursor: 'pointer', padding: 0, fontSize: 14, lineHeight: 1 }}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <button type="button" onClick={() => void scan()} disabled={scanning || files.length === 0} style={primaryBtn(scanning || files.length === 0)}>
            {scanning ? `${readingStage(waited)}…` : error ? 'Try again' : 'Scan & Organize Packages'}
          </button>
          <div role="status" aria-live="polite" style={{ fontSize: 11.5, color: TEXT_MUTED, textAlign: 'center', marginTop: -6, minHeight: 16 }}>
            {scanning ? 'Most price lists take under 20 seconds. You can keep this page open.' : ''}
          </div>
        </div>
      )}

      {step === 2 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.45 }}>
            We found {drafts.length} package{drafts.length === 1 ? '' : 's'}. Put each in Indoor or Outdoor, delete any you don&apos;t want, then press Continue.
          </div>
          {drafts.map(d => (
            <div key={d.tempId} style={{ padding: 14, borderRadius: 14, border: `1px solid ${BORDER}`, background: SURFACE, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: TEXT_PRIMARY }}>{draftTitle(d)}</div>
                </div>
                <div style={{ fontSize: 14, fontWeight: 900, color: priceText(d) === 'Price needed' ? ERROR : NAVY }}>{priceText(d)}</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))', gap: 8 }}>
                {([
                  ['price', 'Price', d.price],
                  ['durationHours', 'Hours', d.durationHours],
                  ['includedPhotos', 'Photos', d.includedPhotos],
                  ['deliveryDays', 'Delivery days', d.deliveryDays],
                ] as const).map(([key, label, value]) => {
                  const flagged = (d.assumedFields ?? []).includes(key);
                  const missingPrice = key === 'price' && !(Number(value) > 0);
                  return (
                    <label key={key} style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11, fontWeight: 700, color: flagged || missingPrice ? (missingPrice ? ERROR : WARN) : TEXT_MUTED }}>
                      {label}{flagged ? ' (check)' : ''}
                      <input
                        type="text" inputMode="numeric" value={value ? String(value) : ''}
                        placeholder={key === 'price' ? 'Needed' : '0'}
                        onChange={e => {
                          const n = Number(e.target.value.replace(/\D/g, ''));
                          updateDraft(d.tempId, { [key]: n > 0 ? n : null } as Partial<PriceListDraft>);
                        }}
                        style={{
                          padding: '7px 9px', borderRadius: 8, fontSize: 13, fontWeight: 700, color: TEXT_PRIMARY, background: '#fff',
                          border: `1.5px solid ${flagged ? '#D97706' : missingPrice ? ERROR : BORDER}`,
                        }}
                      />
                    </label>
                  );
                })}
              </div>
              {assumedNote(d.assumedFields) && (
                <div role="note" style={{ fontSize: 11.5, fontWeight: 600, color: WARN, background: WARN_BG, borderRadius: 8, padding: '6px 9px', lineHeight: 1.4 }}>
                  {assumedNote(d.assumedFields)}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {SESSIONS.map(([st, label]) => {
                    const on = d.serviceType === st;
                    return (
                      <button key={st} type="button" onClick={() => updateDraft(d.tempId, { serviceType: st })} style={{
                        padding: '4px 10px', borderRadius: 999, fontSize: 11.5, fontWeight: 700, cursor: 'pointer',
                        border: `1px solid ${on ? PINK : BORDER}`, background: on ? PINK : '#fff', color: on ? '#fff' : TEXT_SECONDARY,
                      }}>{label}</button>
                    );
                  })}
                </div>
                <button type="button" onClick={() => removeDraft(d.tempId)} style={{
                  padding: '5px 10px', borderRadius: 8, border: '1px solid rgba(220,38,38,0.35)',
                  background: 'rgba(254,242,242,0.85)', color: '#DC2626', fontSize: 11.5, fontWeight: 700, cursor: 'pointer',
                }}>Delete</button>
              </div>
              {(d.ingredients ?? []).length > 0 && (
                <div style={{ fontSize: 11.5, color: TEXT_MUTED }}>{(d.ingredients ?? []).join(' • ')}</div>
              )}
            </div>
          ))}
          {drafts.length === 0 && (
            <div style={{ fontSize: 12.5, color: TEXT_MUTED, textAlign: 'center', padding: 12 }}>No packages left. Upload another document, or submit without packages and add them later from your dashboard.</div>
          )}
        </div>
      )}

      {step === 3 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.45 }}>
            {savedCount > 0 ? (
              <strong style={{ color: '#047857' }}><i className="bi bi-check-circle-fill" style={{ marginRight: 6 }} />{savedCount} package{savedCount === 1 ? '' : 's'} will be saved.</strong>
            ) : (
              <strong style={{ color: ERROR }}>None of these packages has a price, so none will be saved.</strong>
            )}{' '}
            As on your profile, the priciest is Diamond, then Gold and Silver; any more are Premium, Basic and so on.
            To change something, go back to Organize or upload again.
          </div>
          {reviewSession('Outdoor (Events)', fitted.outdoor)}
          {reviewSession('Indoor (Studio)', fitted.studio)}
        </div>
      )}
    </div>
  );
};

export default PriceListImport;
