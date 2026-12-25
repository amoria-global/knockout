'use client';
import { useEffect, useState } from 'react';
import { holdLive, type LiveItem, type LiveState } from '@/lib/live/liveNow';

/**
 * Review switches: ?live=none|soon|one|many|ended shows each state with sample events. This file is imported by the preview route only,
 * so the switches do not exist on the public home page.
 */
const ev = (id: string, title: string, cover: string, location: string, face: [number, number]): LiveItem => ({ id, title, cover: `/landing/${cover}.webp`, location, startsAt: null, face });
const ALL = () => [
  ev('sample-1', 'Sample: Kigali Jazz Evening', 'tv-concert', 'Kigali', [0.55, 0.49]),
  ev('sample-2', 'Sample: Garden Birthday', 'tv-birthday', 'Musanze', [0.475, 0.31]),
  ev('sample-3', 'Sample: Family Wedding', 'tv-wedding', 'Huye', [0.46, 0.33]),
];
const STATES: Record<string, () => Partial<LiveState>> = {
  none: () => ({ phase: 'none' }),
  soon: () => ({ phase: 'soon', items: [{ ...ALL()[0], startsAt: Date.now() + 25 * 60_000 }] }),
  one: () => ({ phase: 'live', items: ALL().slice(0, 1), viewers: { 'sample-1': 128 } }),
  many: () => ({ phase: 'live', items: ALL(), viewers: { 'sample-1': 128, 'sample-2': 41 } }),
  ended: () => ({ phase: 'ended', items: ALL().slice(0, 1) }),
};

export default function PreviewLive() {
  const [now, setNow] = useState<string | null>(null);
  const show = (name: string | null) => {
    setNow(name);
    const url = new URL(window.location.href);
    if (name) url.searchParams.set('live', name); else url.searchParams.delete('live');
    window.history.replaceState(null, '', url);
    if (name === 'one' || name === 'many') { try { sessionStorage.removeItem('ck_live_arrived'); } catch { /* fine */ } }
    holdLive(name ? STATES[name]() : null);
  };
  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get('live');
    const t = window.setTimeout(() => { if (name && STATES[name]) show(name); }, 0);
    return () => { window.clearTimeout(t); holdLive(null); };
  }, []);
  return (
    <div role="group" aria-label="Preview: live states" style={{ position: 'fixed', left: 10, bottom: 10, zIndex: 60, display: 'flex', gap: 4, padding: 4, background: '#fff', borderRadius: 22, boxShadow: '0 2px 14px rgba(5,32,71,.25)', fontSize: 13 }}>
      {[null, ...Object.keys(STATES)].map((k) => (
        <button key={k ?? 'real'} type="button" aria-pressed={now === k} onClick={() => show(k)} style={{ minHeight: 28, padding: '2px 9px', border: 0, cursor: 'pointer', color: now === k ? '#fff' : '#14181f', background: now === k ? '#083A85' : 'transparent' }}>{k ?? 'real'}</button>
      ))}
    </div>
  );
}
