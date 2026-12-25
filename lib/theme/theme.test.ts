import { beforeEach, describe, expect, it } from 'vitest';
import { setTheme, THEME_SCRIPT, themeNow } from './theme';

const html = document.documentElement;
describe('light and dark', () => {
  beforeEach(() => { localStorage.clear(); html.removeAttribute('data-ck-theme'); });
  it('is light until somebody chooses', () => {
    new Function(THEME_SCRIPT)();
    expect(themeNow()).toBe('light');
  });
  it('keeps the choice and has it ready before the page is drawn', () => {
    setTheme('dark');
    expect(themeNow()).toBe('dark');
    html.removeAttribute('data-ck-theme');
    new Function(THEME_SCRIPT)();
    expect(themeNow()).toBe('dark');
    setTheme('light');
    expect(html.hasAttribute('data-ck-theme')).toBe(false);
  });
});
