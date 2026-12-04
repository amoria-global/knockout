'use client';

import { useEffect, useState } from 'react';

const apiBase = () => (typeof window !== 'undefined' && process.env.NODE_ENV === 'production'
  ? '/api/proxy' : (process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com'));

/** The ready-made lines for this event's theme (the server picks them from its category). Empty if they cannot load. */
export function useWishSuggestions(eventId: string): string[] {
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    if (!eventId) return;
    let live = true;
    (async () => {
      try {
        const res = await fetch(`${apiBase()}/api/remote/public/events/${encodeURIComponent(eventId)}/wish-cards/templates`);
        const body = await res.json();
        if (live && body?.action === 1 && Array.isArray(body.data?.suggestions)) setLines(body.data.suggestions.filter((l: unknown): l is string => typeof l === 'string'));
      } catch {
        /* the box still works without them */
      }
    })();
    return () => { live = false; };
  }, [eventId]);
  return lines;
}

/** Tap a line to use it as the card message. */
export function WishSuggestions({ lines, onPick, disabled }: { lines: string[]; onPick: (line: string) => void; disabled?: boolean }) {
  if (lines.length === 0) return null;
  return (
    <div className="wm-sugg" role="group" aria-label="Ready-made lines for your card">
      <style>{CSS}</style>
      <p className="wm-sugg-title">Need ideas? Tap a line to use it.</p>
      <div className="wm-sugg-row">
        {lines.map((l) => (
          <button key={l} type="button" className="wm-sugg-chip" onClick={() => onPick(l)} disabled={disabled}>{l}</button>
        ))}
      </div>
    </div>
  );
}

const CSS = `
.wm-sugg{display:flex;flex-direction:column;gap:6px}
.wm-sugg-title{margin:0;font-size:12px;font-weight:700;color:var(--wm-mute,#5b6784)}
.wm-sugg-row{display:flex;flex-wrap:wrap;gap:8px}
.wm-sugg-chip{border:1px solid var(--wm-line,#cdd5e8);background:var(--wm-well,#fff);color:var(--wm-text,#0f1f46);border-radius:999px;padding:8px 12px;font:inherit;font-size:13px;line-height:1.25;text-align:left;cursor:pointer;min-height:44px}
.wm-sugg-chip:hover{border-color:#083a85}
.wm-sugg-chip:focus-visible{outline:3px solid #f20c8f;outline-offset:2px}
.wm-sugg-chip:disabled{opacity:.55;cursor:not-allowed}
`;
