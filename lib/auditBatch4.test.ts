import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

describe('landing audit batch 4', () => {
  it('a legacy paid photo no longer opens the dead Pay and download modal', () => {
    const src = read('app/find-photos/usePhotos.ts');
    const i = src.indexOf('Legacy paid photo (invite-code album');
    expect(i).toBeGreaterThan(0);
    expect(src.slice(i, i + 700)).toContain('album code');
    // The window itself is gone, with its card fields.
    expect(src).not.toContain('setShowDownloadModal');
  });
  it('the wish report reads the envelope and tells the user', () => {
    const src = read('app/pages/events/live-stream.tsx');
    const i = src.indexOf('const lvReport');
    expect(src.slice(i, i + 1400)).toContain('body?.action === 0');
    expect(src.slice(i, i + 1400)).not.toContain('best effort');
  });
  it('blocking in a stream also writes the account-wide block', () => {
    expect(read('app/pages/events/live-stream.tsx')).toContain("'/api/remote/customer/moderation/blocks', { blockedUserId: senderId }");
  });
  it('the group code status path matches the backend route', () => {
    expect(read('lib/api/config.ts')).toContain('/group-code/${code}');
  });
});
