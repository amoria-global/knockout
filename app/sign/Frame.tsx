'use client';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import Stage, { type Making } from './Stage';
import '../components/sizes.css';
import '../styles/base.css';
import './sign.css';

/** Words with one or two of them by the pen: "What is your *name*?" */
export const Pen = ({ text }: { text: string }) => <>{text.split(/(\*[^*]+\*)/).map((x, i) => (x[0] === '*' ? <em key={i}>{x.slice(1, -1)}</em> : x))}</>;

/** The page around everything that has to do with signing in: the thing that is being made on its wire, and one thing to do beside it. */
export default function Frame({ make, say = '', shake, children }: { /** Nothing hangs beside the doors: they have their own walls. */ make?: Making; say?: string; shake?: number; children: ReactNode }) {
  useThemedPage();
  // The pen and the first picture are asked for with the page itself: a first visit saw a stand-in for the handwriting and empty paper.
  preload('/fonts/alex-brush-400.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  if (make?.kind === 'login') for (const f of ['login', 'wire-2', 'wire-1']) preload(`/sign/${f}.webp`, { as: 'image', fetchPriority: 'high' });
  return (
    <div className="ln si">
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main data-wide={!make || undefined}>
        {make && <Stage {...make} say={say} shake={shake} />}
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
