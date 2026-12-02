'use client';

import React, { useRef, useState } from 'react';
import {
  ACCEPTED_PRICE_LIST_TYPES,
  checkPriceListFiles,
  readPriceListWithAi,
  type PackageImportResult,
} from '@/lib/photographer/ai-package-import';

const PINK = '#F20C8F';
const NAVY = '#083A85';
const TEXT_PRIMARY = '#111827';
const TEXT_MUTED = '#6b7280';
const BORDER = '#e5e7eb';

interface PriceListImportProps {
  /** The session type to assume for packages the document does not label. */
  defaultServiceType: 'OUTDOOR' | 'STUDIO';
  /** Makes sure the photographer has a session before the upload; the AI reader needs one. */
  ensureSession: () => Promise<{ success: boolean; error?: string }>;
  /** Fills the wizard's tiers. Returns a sentence saying what was filled, shown under the panel. */
  onImported: (result: PackageImportResult) => string;
}

/**
 * "Upload your price list" for the signup wizard's package steps: the same AI reading the dashboard's
 * package manager offers, so a photographer can photograph or upload the menu they already use instead
 * of typing every package. The result fills the tier forms below, which the photographer reviews.
 */
const PriceListImport: React.FC<PriceListImportProps> = ({ defaultServiceType, ensureSession, onImported }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState('');

  const choose = (list: FileList | null) => {
    const picked = list ? Array.from(list) : [];
    setError(checkPriceListFiles(picked) ?? '');
    setSummary('');
    setFiles(picked);
  };

  const read = async () => {
    const problem = checkPriceListFiles(files);
    if (problem) { setError(problem); return; }
    setError('');
    setSummary('');
    setReading(true);
    try {
      const session = await ensureSession();
      if (!session.success) throw new Error(session.error || 'Could not start your session. Please try again.');
      const result = await readPriceListWithAi(files, defaultServiceType);
      setSummary(onImported(result));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We could not read that document. Enter your packages below.');
    } finally {
      setReading(false);
    }
  };

  return (
    <div style={{
      borderRadius: 14, padding: '12px 14px', marginBottom: 14,
      border: `1.5px dashed ${files.length > 0 ? PINK : BORDER}`,
      background: 'linear-gradient(135deg, rgba(8,58,133,0.04) 0%, rgba(242,12,143,0.05) 100%)',
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <i className="bi bi-stars" style={{ color: PINK, fontSize: 18, marginTop: 1 }} aria-hidden />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: TEXT_PRIMARY }}>Already have a price list?</div>
          <div style={{ fontSize: 12, color: TEXT_MUTED, marginTop: 2, lineHeight: 1.45 }}>
            Upload it as a PDF, Word document or photo and we&apos;ll fill in your packages. Check them before you continue.
          </div>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_PRICE_LIST_TYPES}
        multiple
        style={{ display: 'none' }}
        onChange={e => { choose(e.target.files); e.target.value = ''; }}
      />

      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={reading} style={{
          flex: '1 1 140px', padding: '9px 12px', borderRadius: 10, fontSize: 12.5, fontWeight: 700,
          border: `1.5px solid ${BORDER}`, background: '#fff', color: NAVY,
          cursor: reading ? 'not-allowed' : 'pointer',
        }}>
          <i className="bi bi-upload" style={{ marginRight: 6 }} />
          {files.length > 0 ? 'Change file' : 'Choose file or photo'}
        </button>
        <button type="button" onClick={read} disabled={reading || files.length === 0} style={{
          flex: '1 1 140px', padding: '9px 12px', borderRadius: 10, fontSize: 12.5, fontWeight: 700,
          border: 'none', color: '#fff',
          background: files.length === 0 ? '#d1d5db' : `linear-gradient(135deg, ${NAVY} 0%, ${PINK} 130%)`,
          cursor: reading ? 'wait' : files.length === 0 ? 'not-allowed' : 'pointer',
        }}>
          {reading
            ? <><i className="bi bi-hourglass-split" style={{ marginRight: 6 }} />Reading your price list…</>
            : <><i className="bi bi-magic" style={{ marginRight: 6 }} />Fill my packages</>}
        </button>
      </div>

      {files.length > 0 && (
        <div style={{ fontSize: 11.5, color: TEXT_MUTED, marginTop: 8, wordBreak: 'break-word' }}>
          {files.map(f => f.name).join(', ')}
        </div>
      )}
      {reading && (
        <div style={{ fontSize: 11.5, color: TEXT_MUTED, marginTop: 6 }}>This can take up to a minute.</div>
      )}
      {error && (
        <div role="alert" style={{ fontSize: 12, color: '#b91c1c', marginTop: 8, fontWeight: 600 }}>{error}</div>
      )}
      {summary && (
        <div role="status" style={{ fontSize: 12, color: '#047857', marginTop: 8, fontWeight: 600, lineHeight: 1.45 }}>
          <i className="bi bi-check-circle-fill" style={{ marginRight: 6 }} />{summary}
        </div>
      )}
    </div>
  );
};

export default PriceListImport;
