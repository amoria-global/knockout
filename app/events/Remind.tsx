'use client';
import { useCallback, useEffect, useState } from 'react';
import { clearEventReminder, getEventReminder, setEventReminder } from '@/lib/APIs/events/reminder/route';
import { isAuthenticated } from '@/lib/api/client';
import Dialog from '../components/Dialog';
import Title from '../landing/Title';
import type { EventsCopy } from './copy';

const MAIL = 'connekyt:reminderEmail';
const known = () => { try { return localStorage.getItem(MAIL) || ''; } catch { return ''; } };

/**
 * "Remind me". The backend keeps it: somebody who is signed in is told in the app, a guest by one email, from 15 minutes before the start.
 * A guest is asked for the address once; after that a touch is enough, also on other events.
 */
export function useReminder(id: string | undefined, name: string, c: EventsCopy) {
  const [on, setOn] = useState(false), [busy, setBusy] = useState(false), [asking, setAsking] = useState(false), [wrong, setWrong] = useState(''), [note, setNote] = useState('');
  useEffect(() => {
    if (!id) return;
    let gone = false;
    getEventReminder(id, known() || undefined).then((r) => { if (!gone && r.success) setOn(!!r.data?.subscribed); }).catch(() => { /* unknown stays off */ });
    return () => { gone = true; };
  }, [id]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 4200); return () => clearTimeout(t); }, [note]);

  const send = useCallback(async (mail?: string) => {
    if (!id || busy) return;
    setBusy(true); setWrong('');
    const r = await (on ? clearEventReminder(id, mail) : setEventReminder(id, mail)).catch(() => null);
    setBusy(false);
    if (!r?.success) { const m = r?.error || r?.message || c.ask.fail; if (asking) setWrong(m); else setNote(m); return; }
    setOn(!on); setAsking(false);
    if (!on && mail) try { localStorage.setItem(MAIL, mail); } catch { /* private mode: asked again next time */ }
    setNote(on ? c.ask.off : isAuthenticated() || !mail ? c.ask.on : c.ask.onMail(mail));
  }, [id, busy, on, asking, c]);

  const toggle = () => { if (isAuthenticated()) void send(); else if (on && known()) void send(known()); else { setWrong(''); setAsking(true); } };
  const view = (
    <>
      {asking && (
        <Dialog labelledBy="rm-title" onClose={() => setAsking(false)} busy={busy} closeLabel={c.ask.close}>
          <form noValidate onSubmit={(e) => { e.preventDefault(); const m = String(new FormData(e.currentTarget).get('email')).trim().toLowerCase(); if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m)) void send(m); else setWrong(c.ask.bad); }}>
            <Title id="rm-title" text={c.ask.title} /><p>{c.ask.line(name)}</p>
            <label className="fld">{c.ask.email}<input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoFocus defaultValue={known()} aria-invalid={!!wrong || undefined} onChange={() => setWrong('')} /></label>
            {wrong && <p className="wrong" role="alert">{wrong}</p>}
            <div className="dg-acts"><button type="submit" className="ln-btn ln-btn-pink" disabled={busy}>{busy ? c.ask.busy : c.ask.go}</button></div>
          </form>
        </Dialog>
      )}
      {note && <p className="ev-note" role="status">{note}</p>}
    </>
  );
  return { on, busy, toggle, view };
}
