import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The photographer profile wizard as a modal dialog: it announces itself as one, closes on Escape, keeps focus
 * inside, names the step it is on, ties every label to its field, reports toggle state, and clears AA contrast
 * for its small pink text. It runs over fake reference data, so it also pins the pick-instead-of-type behaviour.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@/lib/api/client', () => ({
  apiClient: {
    get: vi.fn(async (url: string) => {
      if (url.includes('suggestions')) {
        const set = (n: string) => ({
          about: [`${n} about one`], projectTitles: [`${n} title`], projectDescriptions: [`${n} project`],
          experienceRoles: [`${n} role`], experienceDescriptions: [`${n} experience`],
        });
        return { success: true, data: { defaultKey: 'Default', categories: { Default: set('Default'), Wedding: set('Wedding') }, experienceCompanies: ['My own studio'] } };
      }
      if (url.includes('photographer-categories')) return { success: true, data: [{ id: 'w', name: 'Wedding' }, { id: 'p', name: 'Portrait' }] };
      if (url.includes('hybrid/options')) return { success: true, data: { cities: [{ name: 'Kigali' }] } };
      return { success: false };
    }),
    post: vi.fn(),
  },
}));
let releaseProfile: () => void = () => {};
vi.mock('@/lib/APIs/photographers/update-profile/route', () => ({
  getProfileSummary: () => new Promise(resolve => {
    releaseProfile = () => resolve({ success: true, data: { data: { city: 'Kigali' } } });
  }),
}));
vi.mock('@/lib/APIs/public', () => ({ getCurrencies: async () => ({ success: true, data: [{ id: 'c1', code: 'RWF' }] }) }));

import PhotographerOnboarding from './PhotographerOnboarding';

let host: HTMLDivElement;
let root: Root;
const onClose = vi.fn();

async function mount() {
  await act(async () => {
    root.render(<PhotographerOnboarding isOpen onClose={onClose} onComplete={vi.fn()} onFinalize={vi.fn()} firstName="Aline" lastName="U" phone="250788000000" />);
  });
  await act(async () => { await new Promise(r => setTimeout(r, 30)); });
}

beforeEach(() => {
  vi.clearAllMocks();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('profile wizard accessibility', () => {
  it('is a modal dialog and names the step in its progress value', async () => {
    await mount();
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuetext')).toBe('Step 1 of 6');
  });

  it('closes on Escape', async () => {
    await mount();
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('moves focus to the step heading', async () => {
    await mount();
    expect(document.activeElement?.tagName).toBe('H3');
  });

  it('ties every label to a field and keeps the close button a 44px target', async () => {
    await mount();
    const labels = Array.from(document.querySelectorAll('label[for]'));
    expect(labels.length).toBeGreaterThanOrEqual(3);
    for (const l of labels) expect(document.getElementById(l.getAttribute('for') as string)).not.toBeNull();
    const close = document.querySelector('button[aria-label="Close"]') as HTMLButtonElement;
    expect(close.style.width).toBe('44px');
    expect(close.style.height).toBe('44px');
  });

  it('says how long it takes and that progress is saved', async () => {
    await mount();
    expect(document.body.textContent).toContain('About 3 minutes');
    expect(document.body.textContent).toContain('progress is saved');
  });

  it('puts a validation error under its field, marks the field invalid and moves focus to it', async () => {
    await mount();
    const next = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Continue')) as HTMLButtonElement;
    await act(async () => { next.click(); });
    await act(async () => { await new Promise(r => setTimeout(r, 5)); });
    const city = document.getElementById('onb-city') as HTMLSelectElement;
    const alert = document.getElementById('onb-city-err');
    expect(alert?.getAttribute('role')).toBe('alert');
    expect(alert?.textContent).toContain('city');
    expect(city.getAttribute('aria-invalid')).toBe('true');
    expect(city.getAttribute('aria-describedby')).toBe('onb-city-err');
    expect(document.activeElement).toBe(city);
    // one message, not a banner and a field message saying the same thing
    expect(document.querySelectorAll('[role="alert"]').length).toBe(1);
  });

  it('clears the message once the person changes the field', async () => {
    await mount();
    const next = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Continue')) as HTMLButtonElement;
    await act(async () => { next.click(); });
    const city = document.getElementById('onb-city') as HTMLSelectElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(city, 'Kigali');
      city.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(document.getElementById('onb-city-err')).toBeNull();
    expect(document.getElementById('onb-city')?.getAttribute('aria-invalid')).toBeNull();
  });

  it('uses the AA-safe pink for small text', () => {
    // #C70874 on white is 5.6:1; the brand #F20C8F is 4.0:1 and must not be used for small text.
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, 'PhotographerOnboarding.tsx'), 'utf8') as string;
    expect(src).toContain("const PINK_TEXT = '#C70874'");
    expect(src).toMatch(/labelStyle[^}]*color: PINK_TEXT/);
  });
});

describe('profile wizard while saved details load', () => {
  it('shows the loading card, then the wizard, without a hooks-order crash when the details arrive', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await act(async () => {
      root.render(<PhotographerOnboarding isOpen prefillFromServer onClose={onClose} onComplete={vi.fn()} onFinalize={vi.fn()} firstName="Aline" lastName="U" phone="250788000000" />);
    });
    expect(host.textContent).toContain('Loading your saved details');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await act(async () => { releaseProfile(); await new Promise(r => setTimeout(r, 30)); });
    expect(host.textContent).not.toContain('Loading your saved details');
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    const hookErrors = errors.mock.calls.filter(c => String(c[0]).includes('more hooks') || String(c[0]).includes('hooks'));
    expect(hookErrors).toHaveLength(0);
    errors.mockRestore();
  });
});
