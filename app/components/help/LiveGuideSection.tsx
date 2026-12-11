'use client';

import React from 'react';
import { BROWSER_STEPS, LIVE_PROBLEMS, LIVE_TIPS, OBS_STEPS, QUALITY_ROWS } from '@/lib/help/liveGuide';

const h3: React.CSSProperties = { fontSize: '1.2rem', fontWeight: 600, color: '#111827', margin: '1.5rem 0 0.75rem' };
const box: React.CSSProperties = {
  background: 'linear-gradient(135deg, rgba(8, 58, 133, 0.04) 0%, rgba(8, 58, 133, 0.08) 100%)',
  border: '1px solid rgba(8, 58, 133, 0.15)',
  borderRadius: 16,
  padding: '1.25rem',
};

function Steps({ items }: { items: string[] }): React.JSX.Element {
  return (
    <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
      {items.map((s, i) => (
        <li key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', color: '#374151', lineHeight: 1.6 }}>
          <span aria-hidden="true" style={{ flex: 'none', width: 26, height: 26, borderRadius: '50%', background: '#083A85', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700 }}>{i + 1}</span>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  );
}

/** The livestream guide, as it is shown to hosts when they set up a stream, for the Help Center. */
export default function LiveGuideSection(): React.JSX.Element {
  return (
    <div>
      <p style={{ fontSize: '1.05rem', lineHeight: 1.8, color: '#4B5563', marginBottom: '1rem' }}>
        You can go live from the browser camera or from OBS and other encoders. This is the same guide you see when you set up a stream.
      </p>

      <h3 style={h3}>Stream from your browser camera</h3>
      <div style={box}><Steps items={BROWSER_STEPS} /></div>

      <h3 style={h3}>Stream with OBS or another encoder</h3>
      <div style={box}><Steps items={OBS_STEPS} /></div>

      <h3 style={h3}>Recommended output for OBS</h3>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.95rem', color: '#374151' }}>
          <thead>
            <tr style={{ textAlign: 'left', background: '#F3F4F6' }}>
              <th scope="col" style={{ padding: '10px 12px' }}>Upload speed</th>
              <th scope="col" style={{ padding: '10px 12px' }}>Bitrate</th>
              <th scope="col" style={{ padding: '10px 12px' }}>Resolution</th>
            </tr>
          </thead>
          <tbody>
            {QUALITY_ROWS.map((r) => (
              <tr key={r.speed} style={{ borderTop: '1px solid #E5E7EB' }}>
                <td style={{ padding: '10px 12px', fontWeight: 600 }}>{r.speed}</td>
                <td style={{ padding: '10px 12px' }}>{r.bitrate}</td>
                <td style={{ padding: '10px 12px' }}>{r.res}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 style={h3}>Tips</h3>
      <ul style={{ margin: 0, paddingLeft: 20, color: '#374151', lineHeight: 1.7 }}>
        {LIVE_TIPS.map((t) => <li key={t}>{t}</li>)}
      </ul>

      <h3 style={h3}>Live stream problems</h3>
      <div style={{ display: 'grid', gap: 12 }}>
        {LIVE_PROBLEMS.map((p) => (
          <div key={p.problem} style={{ padding: '1rem 1.25rem', background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: 12 }}>
            <h4 style={{ fontSize: '1rem', fontWeight: 600, color: '#dc2626', margin: '0 0 6px' }}>{p.problem}</h4>
            <p style={{ margin: 0, color: '#374151', lineHeight: 1.7 }}><strong>Solutions:</strong> {p.fixes}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
