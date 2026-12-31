import { describe, expect, it } from 'vitest';
import { BOOK, SIGN_FIRST } from './copy';

const said = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(said) : v && typeof v === 'object' ? Object.values(v).flatMap(said) : typeof v === 'function' ? [String(v)] : []);

describe('the words of the booking windows', () => {
  it('are there in every language, with as many steps and rules', () => {
    for (const k of ['fr', 'es'] as const) {
      expect(Object.keys(BOOK[k]).sort()).toEqual(Object.keys(BOOK.en).sort());
      for (const list of ['afterPaid', 'afterSaved', 'afterPost', 'rules'] as const) expect(BOOK[k][list]).toHaveLength(BOOK.en[list].length);
      expect(Object.keys(BOOK[k].wishes)).toEqual(Object.keys(BOOK.en.wishes));
    }
  });
  it('say the other order in every language once contracts come first, and never promise that all the money is held', () => {
    for (const k of ['fr', 'es'] as const) { expect(Object.keys(SIGN_FIRST[k])).toEqual(Object.keys(SIGN_FIRST.en)); expect(SIGN_FIRST[k].afterSaved).toHaveLength(3); }
    for (const k of Object.keys(SIGN_FIRST.en)) if (!['today', 'nothing'].includes(k)) expect(Object.keys(BOOK.en)).toContain(k);
    expect(SIGN_FIRST.en.payNow()).not.toMatch(/pay/i); expect(BOOK.en.safeLine).not.toMatch(/holds it|only after your event/);
  });
  it('never use a long dash', () => { for (const c of Object.values(BOOK)) expect(said(c).filter((x) => /[–—]/.test(x) && !x.includes('=>'))).toEqual([]); });
  it('say a stored value in the language of the reader and keep what they do not know', () => {
    expect(BOOK.fr.say('Wedding')).toBe('Mariage');
    expect(BOOK.es.say('7 days')).toBe('7 días');
    expect(BOOK.en.say('Standard (7–10 days)')).toBe('Standard, 7 to 10 days');
    expect(BOOK.fr.say('The server said no.')).toBe('The server said no.');
  });
});
