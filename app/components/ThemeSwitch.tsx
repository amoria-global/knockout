'use client';
import { setTheme, useTheme } from '@/lib/theme/theme';
import { useSiteCopy } from './siteCopy';

const Sun = () => <svg width="17" height="17" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="9" cy="9" r="3.6" fill="currentColor" stroke="none" /><path d="M9 1v1.8M9 15.2V17M1 9h1.8M15.2 9H17M3.3 3.3l1.3 1.3M13.4 13.4l1.3 1.3M14.7 3.3l-1.3 1.3M4.6 13.4l-1.3 1.3" /></svg>;
const Moon = () => <svg width="17" height="17" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="M15.9 11.4A7.2 7.2 0 0 1 6.6 2.1a7.2 7.2 0 1 0 9.3 9.3z" /></svg>;

/** One round button in the bar. It shows where a press will take you. */
export function ThemeButton() {
  const { nav: c } = useSiteCopy();
  const dark = useTheme() === 'dark';
  return (
    <button type="button" className="nv-theme" aria-pressed={dark} aria-label={c.darkMode} title={dark ? c.light : c.dark}
      onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); setTheme(dark ? 'light' : 'dark', { x: b.left + b.width / 2, y: b.top + b.height / 2 }); }}>
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}

/** The same choice in the phone menu, with both answers written out. */
export function ThemeRow() {
  const { nav: c } = useSiteCopy();
  const theme = useTheme();
  return (
    <div className="nv-sheet-lang nv-sheet-theme" role="group" aria-label={c.theme}>
      {(['light', 'dark'] as const).map((t) => (
        <button key={t} type="button" aria-pressed={theme === t} onClick={(e) => { if (t !== theme) setTheme(t, { x: e.clientX, y: e.clientY }); }}>{t === 'light' ? <Sun /> : <Moon />}{t === 'light' ? c.light : c.dark}</button>
      ))}
    </div>
  );
}
