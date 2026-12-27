'use client';
import type { CSSProperties } from 'react';
import FreeAlbumUnlockCard from '../components/FreeAlbumUnlockCard';
import Notes from '../landing/Notes';
import Title from '../landing/Title';
import { frame, WALL } from '../landing/wall';
import type { FindCopy } from './copy';
import Mirror, { lookOf } from './Mirror';
import type { Find } from './usePhotos';

/** Photos from real events, in columns that drift past behind the mirror. */
const COLUMNS = [0, 1, 2, 3].map((n) => WALL.filter((_, i) => i % 4 === n).slice(0, 6));

/** The first screen: look into the mirror, or open an album with its code. */
export default function Gate({ f, c }: { f: Find; c: FindCopy }) {
  const error = f.inviteError || f.freeAlbumError, busy = f.isLoadingAlbum || f.freeAlbumLoading;
  return (
    <>
      <section className="fg" aria-labelledby="fp-title">
        <div className="ln-in fg-in">
          <div className="fg-say">
            <Title as="h1" id="fp-title" text={c.gate.title} />
            <p>{c.gate.line}</p>
            {f.scopeEventId && (
              <p className="fg-only" role="status" data-testid="event-scope">
                <b>{f.scopeTitle ? c.gate.onlyIn(f.scopeTitle) : c.gate.onlyThis}</b>
                <button type="button" className="ln-text" onClick={() => f.setScopeEventId(null)}>{c.gate.all}</button>
              </p>
            )}
          </div>

          <div className="fg-stage" data-look={lookOf(f)}>
            <div className="fg-wall" aria-hidden="true">
              {COLUMNS.map((col, n) => (
                <div key={n} style={{ '--n': n } as CSSProperties}>
                  {[...col, ...col].map((w, i) => <span key={i} style={{ '--i': (i * 7 + n * 3) % 11 } as CSSProperties}><img src={frame(w.id)} alt="" width={330} height={440} loading="lazy" decoding="async" /></span>)}
                </div>
              ))}
            </div>
            <Mirror f={f} c={c} />
          </div>

          <div className="fg-more">
            <p className="ln-fine">{c.gate.private} <a href="/user/privacy-policy" target="_blank" rel="noopener">{c.gate.policy}</a></p>
            <form className="fg-code" onSubmit={(e) => { e.preventDefault(); void f.handleInviteSubmit(); }}>
              <label htmlFor="fp-code">{c.gate.or}</label>
              <div>
                <input id="fp-code" value={f.inviteCode} onChange={(e) => { f.setInviteCode(e.target.value); f.setInviteError(''); f.setFreeAlbumError(''); }} placeholder={c.gate.code} autoComplete="off" autoCapitalize="off" spellCheck={false} disabled={busy} aria-invalid={!!error} aria-describedby="fp-code-hint" />
                <button type="submit" className="ln-btn ln-btn-navy" disabled={busy}>{busy ? c.gate.opening : c.gate.open}</button>
              </div>
              {error ? <p id="fp-code-hint" className="wrong" role="alert">{error}</p> : <p id="fp-code-hint" className="ln-fine">{c.gate.codeHint}</p>}
              <FreeAlbumUnlockCard code={f.inviteCode.trim()} message={error} onUnlocked={f.reopenWithCode} />
            </form>
          </div>
        </div>
      </section>

      <section className="fg-how ln-dots" aria-labelledby="fp-how">
        <div className="ln-in">
          <Title id="fp-how" text={c.gate.steps} />
          <Notes list={c.gate.notes} />
          <p className="ln-after"><a href="/explore">{c.gate.explore}</a></p>
        </div>
      </section>
    </>
  );
}
