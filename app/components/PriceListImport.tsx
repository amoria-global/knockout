'use client';

import React, { useRef, useState } from 'react';
import {
  ACCEPTED_PRICE_LIST_TYPES,
  checkPriceListFiles,
  fitPackagesToTiers,
  scanPriceList,
  type PackageImportResult,
  type PriceListDraft,
  type PriceListImportState,
} from '@/lib/photographer/ai-package-import';

const PINK = '#F20C8F';
const NAVY = '#083A85';
const TEXT_PRIMARY = '#111827';
const TEXT_SECONDARY = '#374151';
const TEXT_MUTED = '#6b7280';
const BORDER = '#e5e7eb';
const SURFACE = '#f9fafb';
const ERROR = '#b91c1c';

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
  onApply: (result: PackageImportResult) => void;
}

const priceText = (d: PriceListDraft) => {
  const n = typeof d.price === 'number' ? d.price : Number(String(d.price ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? `${Math.round(n).toLocaleString()} ${d.currencyCode || ''}`.trim() : 'Price needed';
};

const draftTitle = (d: PriceListDraft) => (d.originalTitle || d.packageName || 'Untitled package').trim();

/**
 * The profile's "Upload & Create Packages" flow for the signup wizard: upload a menu PDF, Word document
 * or photos, let the AI organize the packages, sort them into Indoor and Outdoor, then fill the Silver,
 * Gold and Diamond tiers with them. The tiers stay editable under Manual Upload.
 */
const PriceListImport: React.FC<PriceListImportProps> = ({ state, onStateChange, ensureSession, onApply }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const { step, files, defaultSession, drafts } = state;
  const set = (patch: Partial<PriceListImportState>) => onStateChange(prev => ({ ...prev, ...patch }));

  const addFiles = (list: FileList | null) => {
    const picked = list ? Array.from(list) : [];
    if (picked.length === 0) return;
    const next = [...files, ...picked];
    setError(checkPriceListFiles(next) ?? '');
    set({ files: next });
  };

  const scan = async () => {
    const problem = checkPriceListFiles(files);
    if (problem) { setError(problem); return; }
    setError('');
    setScanning(true);
    try {
      const session = await ensureSession();
      if (!session.success) throw new Error(session.error || 'Could not start your session. Please try again.');
      const found = await scanPriceList(files, defaultSession);
      set({ drafts: found, step: 2 });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We could not read that document. Use Manual Upload instead.');
    } finally {
      setScanning(false);
    }
  };

  const updateDraft = (tempId: string, patch: Partial<PriceListDraft>) =>
    set({ drafts: drafts.map(d => (d.tempId === tempId ? { ...d, ...patch } : d)) });
  const removeDraft = (tempId: string) => set({ drafts: drafts.filter(d => d.tempId !== tempId) });

  const fitted = fitPackagesToTiers(drafts);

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
  const secondaryBtn: React.CSSProperties = {
    padding: '10px 14px', borderRadius: 10, border: `1.5px solid ${BORDER}`, background: '#fff',
    color: TEXT_SECONDARY, fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
  };

  const money = (n: number) => `${n.toLocaleString()}${fitted.currencyCode ? ` ${fitted.currencyCode}` : ''}`;

  /** One session's packages in the dashboard's order: Diamond, Gold, Silver, then Premium, Basic, Tier 6... */
  const reviewSession = (label: string, session: PackageImportResult['outdoor'], required: boolean) => {
    const rows: { name: string; title?: string; value: string; tone: 'ok' | 'missing' | 'muted' }[] = [];
    (['Diamond', 'Gold', 'Silver'] as const).forEach(t => {
      const v = session.tiers[t];
      rows.push(v
        ? { name: t, title: session.titles[t], value: money(v.price), tone: 'ok' }
        : { name: t, value: required ? 'You add this' : 'Not offered', tone: required ? 'missing' : 'muted' });
    });
    session.extras.forEach(e => rows.push({ name: e.name, title: e.title, value: money(e.price), tone: 'ok' }));
    session.leftOut.forEach(t => rows.push({ name: 'No price', title: t, value: 'Not saved', tone: 'muted' }));
    const color = { ok: NAVY, missing: ERROR, muted: TEXT_MUTED };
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
            <div key={num} style={{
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

          <button type="button" onClick={scan} disabled={scanning || files.length === 0} style={primaryBtn(scanning || files.length === 0)}>
            {scanning ? 'Scanning & Organizing Packages…' : 'Scan & Organize Packages'}
          </button>
          {scanning && <div style={{ fontSize: 11.5, color: TEXT_MUTED, textAlign: 'center', marginTop: -6 }}>This can take up to a minute.</div>}
        </div>
      )}

      {step === 2 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.45 }}>
            We found {drafts.length} package{drafts.length === 1 ? '' : 's'}. Put each in Indoor or Outdoor and delete any you don&apos;t want.
          </div>
          {drafts.map(d => (
            <div key={d.tempId} style={{ padding: 14, borderRadius: 14, border: `1px solid ${BORDER}`, background: SURFACE, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: TEXT_PRIMARY }}>{draftTitle(d)}</div>
                  {(d.durationHours || d.includedPhotos) ? (
                    <div style={{ fontSize: 11.5, color: TEXT_MUTED }}>
                      {[d.durationHours ? `${d.durationHours} h` : '', d.includedPhotos ? `${d.includedPhotos} photos` : '', d.deliveryDays ? `delivery in ${d.deliveryDays} days` : '']
                        .filter(Boolean).join(' · ')}
                    </div>
                  ) : null}
                </div>
                <div style={{ fontSize: 14, fontWeight: 900, color: priceText(d) === 'Price needed' ? ERROR : NAVY }}>{priceText(d)}</div>
              </div>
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
            <div style={{ fontSize: 12.5, color: TEXT_MUTED, textAlign: 'center', padding: 12 }}>No packages left. Upload another document or use Manual Upload.</div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
            <button type="button" onClick={() => { setError(''); set({ step: 1 }); }} style={secondaryBtn}>
              <i className="bi bi-arrow-left" style={{ marginRight: 6 }} />Upload again
            </button>
            <button type="button" disabled={drafts.length === 0} onClick={() => set({ step: 3 })} style={primaryBtn(drafts.length === 0)}>
              Continue to Review
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.45 }}>
            As on your profile, your priciest package is Diamond, then Gold and Silver; any more are saved as Premium, Basic and so on. You can change every tier after.
          </div>
          {reviewSession('Outdoor (Events)', fitted.outdoor, true)}
          {reviewSession('Indoor (Studio)', fitted.studio, false)}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
            <button type="button" onClick={() => set({ step: 2 })} style={secondaryBtn}>
              <i className="bi bi-arrow-left" style={{ marginRight: 6 }} />Organize
            </button>
            <button type="button" onClick={() => onApply(fitted)} style={primaryBtn(false)}>
              Use these packages
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PriceListImport;
