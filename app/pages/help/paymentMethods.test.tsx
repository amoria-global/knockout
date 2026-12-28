import fs from 'node:fs';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let answer: unknown = null;
vi.mock('@/lib/payments/usePaymentOptions', () => ({ usePaymentOptions: () => ({ options: answer, loading: false }) }));
vi.mock('../../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en' }) }));
vi.mock('../../components/navbar', () => ({ default: () => null }));
vi.mock('../../components/footer', () => ({ default: () => null }));
import PaymentMethodsHelp from './payment-methods';
import { CHECKOUT, PAY_COPY } from './paymentMethodsCopy';

it('says what the checkout says for a country, not what this page remembers', async () => {
  const host = document.body.appendChild(document.createElement('div')), root = createRoot(host);
  await act(async () => root.render(<PaymentMethodsHelp />));
  expect(host.querySelector('.hp-nets')!.textContent).toContain('MTN Mobile Money');
  answer = { country: 'RW', currency: 'RWF', operators: [{ id: 'AIRTEL', name: 'Airtel Money', iconKey: 'airtel', type: 'MOBILE_MONEY' }] };
  await act(async () => root.render(<PaymentMethodsHelp key="2" />));
  expect(host.querySelector('.hp-nets')!.textContent).not.toContain('MTN');
  await act(async () => root.unmount());
});

it('promises no way to pay that the checkout does not have, on either help page', () => {
  expect(Object.keys(CHECKOUT)).toHaveLength(13);
  for (const l of ['en', 'fr', 'es'] as const) {
    const c = PAY_COPY[l], said = JSON.stringify(c).replace(c.elsewhere, '');
    expect(said).not.toMatch(/american express|discover|paypal|interac\b|maestro|\bpci\b|insur|[–—]/i);
    expect(c.line).toContain('13');
    expect(c.help).toHaveLength(PAY_COPY.en.help.length);
  }
  expect(fs.readFileSync('app/pages/help/payment.tsx', 'utf8')).not.toMatch(/american express|paypal|insurance|100% protection|check by mail|wire transfer|1099|pci/i);
});
