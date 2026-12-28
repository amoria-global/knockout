'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import '../components/sizes.css';
import '../styles/base.css';
import './sign.css';

export type Pic = 'login' | 'Photographer' | 'Client' | 'Coordinator' | 'code';
const FILES: Record<Pic, string> = { login: '/sign/login.webp', Photographer: '/sign/photographer.webp', Client: '/sign/client.webp', Coordinator: '/sign/coordinator.webp', code: '/sign/code.webp' };

/** The page around everything that has to do with signing in: a picture with a line in handwriting, and one thing to do beside it. */
export default function Frame({ pic, say, wide, children }: { pic: Pic; say: string; /** More to choose from than a form: no picture beside it. */ wide?: boolean; children: ReactNode }) {
  useThemedPage();
  // The new picture comes in over the old one when it is there, never over an empty wall.
  const [shown, setShown] = useState<Pic>(pic), [under, setUnder] = useState<Pic | null>(null);
  useEffect(() => { if (pic === shown) return; let on = true; const i = new Image(); i.src = FILES[pic]; i.decode().catch(() => {}).then(() => { if (on) { setUnder(shown); setShown(pic); } }); return () => { on = false; }; }, [pic, shown]);
  return (
    <div className="ln si">
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main data-wide={wide || undefined}>
        {!wide && (
          <aside aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {under && under !== shown && <img src={FILES[under]} alt="" />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={shown} src={FILES[shown]} alt="" data-pic={shown} />
            <p key={say}>{say}</p>
          </aside>
        )}
        <div className="si-do">{children}</div>
      </main>
    </div>
  );
}

/** One question of a form, with what is wrong with the answer under it. */
export function Field({ id, label, note, wrong, children }: { id: string; label: ReactNode; note?: ReactNode; wrong?: string; children: ReactNode }) {
  return <div className="si-field"><label htmlFor={id}>{label}</label>{children}{note && <p id={`${id}-note`}>{note}</p>}{wrong && <p id={`${id}-wrong`} className="si-wrong" role="alert">{wrong}</p>}</div>;
}
/** A password that can be looked at. */
export function Secret({ id, value, onChange, shown, onShow, auto, wrong, words }: { id: string; value: string; onChange: (v: string) => void; shown: boolean; onShow: (s: boolean) => void; auto: string; wrong?: boolean; words: { show: string; hide: string } }) {
  return <div className="si-secret"><input id={id} type={shown ? 'text' : 'password'} autoComplete={auto} required value={value} aria-invalid={wrong || undefined} aria-describedby={wrong ? `${id}-wrong` : undefined} onChange={(e) => onChange(e.target.value)} /><button type="button" aria-pressed={shown} aria-controls={id} onClick={() => onShow(!shown)}>{shown ? words.hide : words.show}</button></div>;
}
export const GoogleMark = () => <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>;
