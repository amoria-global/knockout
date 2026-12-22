import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { escapeHtml, safeImageUrl, scriptJson } from './safeHtml';

const NASTY = '</script><img src=x onerror=x>"\'&\u2028';

describe('typed text stays text', () => {
  it('cannot close the script tag it is written in, and reads back unchanged', () => {
    const out = scriptJson({ name: NASTY });
    expect(out).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(out)).toEqual({ name: NASTY });
  });
  it('cannot start a tag or leave an attribute in hand-built HTML', () => {
    const host = document.createElement('div');
    host.innerHTML = `<b title="${escapeHtml(NASTY)}">${escapeHtml(NASTY)}</b>`;
    expect(host.children).toHaveLength(1);
    expect(host.querySelector('img,script')).toBeNull();
    expect(host.textContent).toBe(NASTY);
  });
  it('only plain web addresses are used as pictures', () => {
    expect(safeImageUrl('javascript:x', '/me.png')).toBe('/me.png');
    expect(safeImageUrl('//other.example/a.png', '/me.png')).toBe('/me.png');
    expect(safeImageUrl(null, '/me.png')).toBe('/me.png');
    expect(safeImageUrl('https://a.example/a.png?x=1&y="', '/me.png')).toBe('https://a.example/a.png?x=1&amp;y=&quot;');
  });
});

describe('rules for every page', () => {
  const files = execSync('git ls-files app lib', { encoding: 'utf8' }).split('\n').filter((f) => /\.tsx$/.test(f) && !/\.test\./.test(f));
  it('page data always goes through scriptJson', () => {
    const raw = files.filter((f) => fs.existsSync(f) && /__html:\s*JSON\.stringify/.test(fs.readFileSync(f, 'utf8')));
    expect(raw).toEqual([]);
  });
  it('the map escapes what people typed and has no inline handlers', () => {
    const map = fs.readFileSync('app/components/DirectBookingMapView.tsx', 'utf8');
    expect(map).not.toMatch(/\$\{p\.fullName\}|onerror=/);
    expect(map).toContain('escapeHtml(p.fullName)');
  });
});
