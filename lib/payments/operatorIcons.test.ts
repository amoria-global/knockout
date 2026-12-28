import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHECKOUT } from '@/app/pages/help/paymentMethodsCopy';
import { GENERIC_OPERATOR_ICON, iconForOperator } from './operatorIcons';

describe('operator icons', () => {
  it('has a picture of its own, that exists, for every network the checkout offers', () => {
    const keys = new Set(Object.values(CHECKOUT).flatMap((c) => c.nets.map((n) => n.icon)));
    expect(keys.size).toBe(8);
    for (const k of keys) {
      expect(iconForOperator(k), k).not.toBe(GENERIC_OPERATOR_ICON);
      expect(fs.existsSync(`public${iconForOperator(k)}`), k).toBe(true);
    }
  });
  it('never names a file that is not there', () => {
    for (const [, path] of fs.readFileSync('lib/payments/operatorIcons.ts', 'utf8').matchAll(/'(\/[\w-]+\.(?:png|svg))'/g)) expect(fs.existsSync(`public${path}`), path).toBe(true);
    expect(iconForOperator('someone-new')).toBe(GENERIC_OPERATOR_ICON);
  });
});
