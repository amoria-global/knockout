import { describe, expect, it } from 'vitest';
import { deleteAccountSection } from './deleteAccount';
import { whereTo } from '@/app/help/where';
import config from '@/next.config';

describe('deleting an account, a section of the Privacy Policy', () => {
  it('says the same in every language: three ways, what blocks it, what stays', () => {
    for (const l of ['en', 'fr', 'es']) {
      const s = deleteAccountSection(l);
      expect(s.content.match(/^\d\. /gm), l).toHaveLength(3); expect(s.content.match(/^• /gm), l).toHaveLength(8);
      expect(s.content).toContain('privacy@amoriaglobal.com'); expect(s.content).toContain('30'); expect(s.content.match(/DELETE/g)).toHaveLength(2);
      expect(s.content).not.toMatch(/[–—]/); expect(s.links[1].href).toMatch(/^mailto:privacy@amoriaglobal\.com\?subject=/);
    }
    expect(new Set(['en', 'fr', 'es'].map((l) => deleteAccountSection(l).title)).size).toBe(3);
    expect(deleteAccountSection('rw').title).toBe(deleteAccountSection('en').title);
  });
  it('is where the address the app stores know leads, and the Help Center too', async () => {
    const all = await config.redirects!();
    expect(all.find((r) => r.source === '/user/delete-account')?.destination).toBe('/user/privacy-policy#delete-account');
    expect(whereTo('remove', 'en')).toBe('/user/privacy-policy#delete-account');
  });
});
