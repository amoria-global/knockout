import { describe, expect, it } from 'vitest';
import { looksLikePhone, recoveryIdentifierKind } from './recoveryIdentifier';

/**
 * A phone-only account had no way to recover its password on the website: the page took an email only. The server already
 * sends such an account an SMS code and accepts the number at every step, so the page only has to let it in.
 */
describe('recoveryIdentifierKind', () => {
  it('takes an email', () => {
    for (const v of ['james@gmail.com', ' anna@mail.rs ', 'a.b+c@example.co.uk']) expect(recoveryIdentifierKind(v)).toBe('email');
  });

  it('takes a phone number however it is typed', () => {
    for (const v of ['0788123456', '+250 788 123 456', '(250) 788-123-456', '250788123456', ' 0733.456.789 ']) {
      expect(recoveryIdentifierKind(v)).toBe('phone');
    }
  });

  it('refuses what is neither', () => {
    for (const v of ['', '   ', 'james', 'james@', '12345', 'abc123456789', '0788 12 34 56 x']) {
      expect(recoveryIdentifierKind(v)).toBe('invalid');
    }
  });

  it('does not take an email for a phone', () => {
    expect(looksLikePhone('12345678@gmail.com')).toBe(false);
  });
});

describe('the forgot password page', () => {
  it('takes an email or a phone number and hands an SMS code to the reset page', async () => {
    const { readFileSync } = await import('node:fs');
    const path = await import('node:path');
    const src = readFileSync(path.resolve(__dirname, '../../app/pages/auth/forgotpswd.tsx'), 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain("recoveryIdentifierKind(email)");
    expect(src).toContain('type="text" id="fpEmail"');
    expect(src).not.toContain('type="email" id="fpEmail"');
    expect(src).toContain('verifyRecoveryCode({ identifier: email.trim(), code: code.trim() })');
    expect(src).toContain('router.push(`/user/auth/resetpswd?token=${encodeURIComponent(token)}`)');
  });
});
