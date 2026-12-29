'use client';
import { useState, type ReactNode } from 'react';
import Dialog from '../components/Dialog';
import Title from '../landing/Title';
import { useRoomCopy } from './roomCopy';
import '../components/sizes.css';
import '../styles/base.css';
import './room.css';

export interface ViewerInfoData { name: string; email: string }
/** The room is always dark, whatever the visitor chose for the pages, and so are its windows. */
const Night = ({ children }: { children: ReactNode }) => <div data-ck-theme="dark" className="rm-win"><div className="ln rm-win" data-no-translate="">{children}</div></div>;

/** Who is watching: for the chat, and to find a pass that was bought before. The number for Mobile Money is only asked where money is paid. */
export function WhoWindow({ isOpen, onClose, onSubmit, loading = false, error }: { isOpen: boolean; onClose: () => void; onSubmit: (d: ViewerInfoData) => void; loading?: boolean; error?: string }) {
  const c = useRoomCopy(), w = c.who, [bad, setBad] = useState('');
  if (!isOpen) return null;
  const wrong = bad || error;
  return (
    <Night>
      <Dialog labelledBy="rm-who" onClose={onClose} busy={loading} closeLabel={w.close}>
        <form noValidate onSubmit={(x) => {
          x.preventDefault();
          const f = new FormData(x.currentTarget), name = String(f.get('name')).trim(), email = String(f.get('mail')).trim().toLowerCase();
          if (!name) setBad(w.needName); else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) setBad(w.badMail); else { setBad(''); onSubmit({ name, email }); }
        }}>
          <Title id="rm-who" text={w.title} /><p>{w.line}</p>
          <label className="fld">{w.name}<input name="name" autoComplete="name" autoCapitalize="words" autoFocus onChange={() => setBad('')} /></label>
          <label className="fld">{w.mail}<input name="mail" type="email" autoComplete="email" autoCapitalize="none" onChange={() => setBad('')} /></label>
          {wrong && <p className="wrong" role="alert">{wrong}</p>}
          <div className="dg-acts"><button type="submit" className="ln-btn ln-btn-pink" disabled={loading}>{loading ? c.busy : w.go}</button></div>
        </form>
      </Dialog>
    </Night>
  );
}

/** One pass, one device at a time. The other one lets go about a minute after it stopped; until then the server says no. */
export function SeatTaken({ isOpen, onConfirm, onCancel, loading = false, error }: { isOpen: boolean; onConfirm: () => void; onCancel: () => void; loading?: boolean; error?: string | null }) {
  const c = useRoomCopy(), [tried, setTried] = useState(false);
  if (!isOpen) return null;
  return (
    <Night>
      <Dialog labelledBy="rm-taken" onClose={onCancel} busy={loading} closeLabel={c.who.close}>
        <Title id="rm-taken" text={c.taken[0]} /><p>{c.taken[1]}</p>
        {!loading && (error || tried) && <p className="wrong" role="alert">{error || c.still}</p>}
        <div className="dg-acts"><button type="button" className="ln-btn ln-btn-pink" disabled={loading} onClick={() => { setTried(true); onConfirm(); }}>{loading ? c.busy : c.here}</button></div>
      </Dialog>
    </Night>
  );
}
