'use client';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/config';
import type { CardPage } from '@/lib/APIs/public/get-photographers/route';
import { money } from '../explore/exploreApi';
import { useCopy } from './copy';
import { withWork, work, type Card } from './cards';

/** The page tells the story of a wedding, so the first print is a wedding photographer with work to show. The order of the sheet stays the directory's. */
const opening = (cards: Card[]) => (cards.find((p) => p.specialties?.includes('Wedding') && work(p).length > 2) ?? cards[0])?.id;

const profile = (id: string) => `/user/photographers/view-profile?id=${encodeURIComponent(id)}`;

/** A contact sheet of real photographers: the sheet to choose from, and one large print of whoever has the pencil circle. */
export default function Book({ cards, categories, total }: { cards: Card[]; categories: string[]; total: number }) {
  const c = useCopy();
  const [kind, setKind] = useState('');
  const [list, setList] = useState(cards);
  const [state, setState] = useState<'ok' | 'busy' | 'error'>(cards.length || !total ? 'ok' : 'error');
  const [picked, setPicked] = useState(opening(cards));
  const [shot, setShot] = useState(0);
  const asked = useRef(0);
  const who = list.find((p) => p.id === picked) ?? list[0];
  const shots = who ? work(who).slice(0, 4) : [];

  const show = (next: Card[]) => { setList(next); setPicked(opening(next)); setShot(0); setState('ok'); };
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
        <h2 id="ln-book-title">{c.book.title}</h2>
        <p>{c.book.line(total)}</p>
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
          <button type="button" className="ln-btn ln-btn-navy" onClick={() => void filter(kind)}>{c.book.retry}</button>
        </div>
      ) : !who ? (
        <div className="ln-in ln-blank"><p>{c.book.empty}</p></div>
      ) : (
        <div className="ln-in ln-book-body" aria-busy={state === 'busy'}>
          <article className="ln-print">
            <a href={profile(who.id)} className="ln-print-pic">
              <Image key={shots[shot]} src={shots[shot] ?? shots[0]} alt={c.book.photo(who.name)} fill sizes="(max-width: 767px) 92vw, 440px" />
            </a>
            {shots.length > 1 && (
              <div className="ln-shots ck-keep-radius">
                {shots.map((s, i) => (
                  <button key={s} type="button" aria-pressed={shot === i} aria-label={`${c.book.photo(who.name)}, ${i + 1}`} onClick={() => setShot(i)}>
                    <Image src={s} alt="" fill sizes="80px" />
                  </button>
                ))}
              </div>
            )}
            <div className="ln-print-say" aria-live="polite">
              <h3>{who.name}</h3>
              <p>
                {[who.city, (who.specialties ?? []).slice(0, 3).map((s) => c.book.kinds[s] ?? s).join(', ')].filter(Boolean).join(' · ')}
                {who.startingPrice && who.currency ? <b>{c.book.from} {money(who.startingPrice, who.currency)}</b> : null}
              </p>
              <a className="ln-btn ln-btn-navy" href={profile(who.id)}>{c.book.profile}</a>
            </div>
          </article>
          <div className="ln-sheet ck-keep-radius" role="group" aria-label={c.book.sheet}>
            {list.map((p, i) => (
              <button key={p.id} type="button" className="ln-neg" aria-pressed={p.id === who.id} onClick={() => { setPicked(p.id); setShot(0); }}>
                <span className="ln-neg-pic"><Image src={work(p)[0]} alt="" fill sizes="(max-width: 767px) 30vw, 150px" /></span>
                <span className="ln-neg-no"><span aria-hidden="true">{i + 1}{i % 2 ? 'A' : ''}</span> {p.name}</span>
                {p.id === who.id && <Pencil key={p.id} />}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="ln-in ln-book-end"><a className="ln-text" href={`/user/photographers${kind ? `?category=${encodeURIComponent(kind)}` : ''}`}>{c.book.more}</a></div>
    </section>
  );
}

/** The mark a photographer leaves on the frame they want. */
function Pencil() {
  return (
    <svg className="ln-pencil" viewBox="0 0 120 150" preserveAspectRatio="none" aria-hidden="true">
      <path pathLength="1" d="M70 8C28 2 6 36 8 78c2 40 26 66 58 62 34-4 50-40 46-78C108 26 84 6 46 14" />
    </svg>
  );
}
