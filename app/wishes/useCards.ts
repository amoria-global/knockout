'use client';
import { useEffect, useState } from 'react';

const apiBase = () => (typeof window !== 'undefined' && process.env.NODE_ENV === 'production' ? '/api/proxy' : (process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com'));
export interface Tone { dark?: boolean; /** A light card: white space and straight letters, no arch and no pen. */ clean?: boolean; ink?: string; title?: string; script?: string; rule?: string }
export interface Design { id: string; recommended?: boolean; label?: string; tone?: Tone }

/** The designs the server offers for this event, the ones it recommends first, and lines somebody can borrow. Empty when they cannot load. */
export interface Cards { picks: Design[]; lines: string[]; /** The two colours of the event's own picture. */ colours?: { accent: string; second: string } }
const HEX = /^#[0-9a-f]{6}$/i;
export function useCards(eventId: string): Cards {
  const [got, setGot] = useState<Cards>({ picks: [], lines: [] });
  useEffect(() => {
    if (!eventId) return;
    let on = true;
    (async () => {
      try {
        const res = await fetch(`${apiBase()}/api/remote/public/events/${encodeURIComponent(eventId)}/wish-cards/templates`), body = await res.json();
        if (!on || body?.action !== 1) return;
        const all: Design[] = Array.isArray(body.data?.templates) ? body.data.templates : [], first = body.data?.defaultTemplate;
        const good = [...all.filter((t) => t.recommended), ...all.filter((t) => !t.recommended)].filter((t) => t.id).sort((a, b) => +(b.id === first) - +(a.id === first));
        const { accent, second } = body.data?.colours ?? {};
        setGot({ colours: HEX.test(accent ?? '') && HEX.test(second ?? '') ? { accent, second } : undefined, picks: good, lines: (Array.isArray(body.data?.suggestions) ? body.data.suggestions : []).filter((l: unknown): l is string => typeof l === 'string') });
      } catch { /* writing works without them */ }
    })();
    return () => { on = false; };
  }, [eventId]);
  return got;
}
