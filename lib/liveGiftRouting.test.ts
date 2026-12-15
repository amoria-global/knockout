import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Two live-page gift bugs came from sending the right data to the wrong place:
 * a signed-in viewer's custom amount went to the ticket endpoint, which ignores the amount and charges the ticket
 * price, and a guest's gift message went under a key the backend never reads.
 */
const src = readFileSync(join(process.cwd(), 'app/pages/events/live-stream.tsx'), 'utf8');

describe('live page gifts', () => {
  it('sends a signed-in custom amount to the gift endpoint, never the ticket endpoint', () => {
    expect(src).not.toMatch(/initiateXentriPayStreaming\s*\(/);
    expect(src).toMatch(/initiateXentriPayGift\(\{\s*eventId: targetEvent\.id,\s*amount: parseInt\(giftAmount\)/);
  });

  it('sends the guest gift message under the key the backend reads', () => {
    expect(src).not.toMatch(/giftMessage: giftMessage\.trim\(\)/);
    expect(src).toMatch(/\{ message: giftMessage\.trim\(\) \}/);
  });
});
