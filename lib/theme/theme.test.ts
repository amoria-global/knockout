import { beforeEach, describe, expect, it } from 'vitest';
import { setTheme, THEME_SCRIPT, themeNow } from './theme';

const html = document.documentElement;
describe('light and dark', () => {
  beforeEach(() => { localStorage.clear(); html.removeAttribute('data-ck-theme'); });
  it('is dark until somebody chooses, even where nothing can be stored', () => {
    new Function(THEME_SCRIPT)();
    expect(themeNow()).toBe('dark');
    html.removeAttribute('data-ck-theme');
    new Function('localStorage', THEME_SCRIPT)({ getItem: () => { throw new Error('blocked'); } });
    expect(themeNow()).toBe('dark');
  });
  it('keeps the choice and has it ready before the page is drawn', () => {
    setTheme('dark');
    expect(themeNow()).toBe('dark');
    html.removeAttribute('data-ck-theme');
    new Function(THEME_SCRIPT)();
    expect(themeNow()).toBe('dark');
    setTheme('light');
    expect(html.hasAttribute('data-ck-theme')).toBe(false);
    new Function(THEME_SCRIPT)();
    expect(themeNow()).toBe('light');
  });
});
