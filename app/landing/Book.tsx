'use client';
import { useRef, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/config';
import type { CardPage } from '@/lib/APIs/public/get-photographers/route';
import { localPath } from '@/lib/i18n/paths';
import { useLanguage } from '../providers/LanguageProvider';
import { useCopy } from './copy';
import Notes from './Notes';
import Title from './Title';
import { profileHref, withWork, type Card } from './cards';
import Gallery from './Gallery';

/** Real photographers, shown by their own work in a round gallery. */
export default function Book({ cards, categories, total, slugs }: { cards: Card[]; categories: string[]; total: number; slugs?: Record<string, string> }) {
  const c = useCopy();
  const { locale } = useLanguage();
  const profile = (id: string) => profileHref(id, slugs);
  const [kind, setKind] = useState('');
  const [list, setList] = useState(cards);
  const [state, setState] = useState<'ok' | 'busy' | 'error'>(cards.length || !total ? 'ok' : 'error');
  const asked = useRef(0);

  const show = (next: Card[]) => { setList(next); setState('ok'); };
  const filter = async (k: string) => {
    setKind(k);
    const mine = ++asked.current;
    if (!k && cards.length) { show(cards); return; }
    setState('busy');
    const res = await apiClient.get<CardPage>(`${API_ENDPOINTS.PUBLIC.PHOTOGRAPHER_CARDS}?page=0&size=28${k ? `&category=${encodeURIComponent(k)}` : ''}`, { skipAuth: true, retries: 1 }).catch(() => null);
    if (mine !== asked.current) return;
    if (res?.success && res.data) show(withWork(res.data.content)); else setState('error');
  };

  return (
    <section id="how-it-works" className="ln-book" aria-labelledby="ln-book-title">
      <div className="ln-in ln-book-top">
        <Title id="ln-book-title" text={c.book.title} />
        <p>{c.book.line}</p>
        <div className="ln-chips" role="group" aria-label={c.book.filter}>
          {['', ...categories].map((k) => (
            <button key={k || 'all'} type="button" className="ln-chip" aria-pressed={kind === k} onClick={() => void filter(k)}>
              {k ? (c.book.kinds[k] ?? k) : c.book.all}
            </button>
          ))}
        </div>
      </div>

      {state === 'error' ? (
        <div className="ln-in ln-blank" role="alert">
          <p>{c.book.error}</p>
          <button type="button" className="ln-btn ln-btn-2 ln-btn-navy" onClick={() => void filter(kind)}>{c.book.retry}</button>
        </div>
      ) : !list.length ? (
        <div className="ln-in ln-blank"><p>{c.book.empty}</p></div>
      ) : (
        <div className="ln-book-body" aria-busy={state === 'busy'}>
          <Gallery key={list.map((p) => p.id).join()} list={list} profile={profile} />
        </div>
      )}
      <Notes className="ln-in" list={c.book.notes} to={[localPath('/wedding-photographers-in-kigali', locale), '/user/photographers', '/user/photographers']} />
      <div className="ln-in ln-book-end"><p>{c.book.before} <a href="#ask">{c.book.faq}</a></p><a className="ln-text" href={`/user/photographers${kind ? `?category=${encodeURIComponent(kind.toLowerCase())}` : ''}`}>{c.book.more}</a></div>
    </section>
  );
}
