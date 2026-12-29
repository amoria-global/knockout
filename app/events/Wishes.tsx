'use client';
import { useEffect, useRef, useState } from 'react';
import type { PublicEvent } from '@/lib/APIs/public';
import { WishesMemoriesCard } from '../components/wishes/WishesMemoriesCard';
import { WishStyles } from '../components/wishes/WishStyles';
import Title from '../landing/Title';
import type { EventCopy } from './eventCopy';
import Stage from './Stage';

/**
 * Wishes are shown on the screen during the event, so whoever writes one sees it on a screen at once. The form is the one of the wish page,
 * with all its rules; this only listens to what is typed.
 */
export default function Wishes({ e, c, invites }: { e: PublicEvent; c: EventCopy; invites: boolean }) {
  const [say, setSay] = useState(''), [who, setWho] = useState(''), form = useRef<HTMLDivElement>(null);
  // Read after the form has settled: a suggestion that was touched and a draft from last time are no typing.
  const read = () => setTimeout(() => { const f = form.current; if (f) { setSay(f.querySelector<HTMLTextAreaElement>('.wm-textarea')?.value ?? ''); setWho(f.querySelector<HTMLInputElement>('input.wm-input')?.value ?? ''); } }, 60);
  useEffect(() => { const t = setTimeout(read, 700); return () => clearTimeout(t); }, []);
  return (
    <section className="ln-in oe-wish" aria-labelledby="oe-wish">
      <WishStyles />
      <div className="oe-wish-top"><Title id="oe-wish" text={c.wish} /><p>{c.wishLine}</p></div>
      <div ref={form} onInput={read} onClick={read}><WishesMemoriesCard eventId={e.id} title={e.title} invites={invites} /></div>
      <Stage shows={[{ id: e.id, title: e.title, photo: e.eventPhoto || null }]} small over={<div className="oe-said" data-long={say.length > 90 || undefined}><p>{say.trim() || c.wishHint}</p>{who.trim() && <span>{who.trim()}</span>}</div>} />
    </section>
  );
}
