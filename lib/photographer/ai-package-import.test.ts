import { describe, expect, it, vi } from 'vitest';
import { assumedNote, checkPriceListFiles, fitPackagesToTiers, readingStage, scanPriceList, withoutAssumed, type AiExtractedPackage } from './ai-package-import';

const post = vi.fn();
vi.mock('@/lib/api/client', () => ({ apiClient: { post: (...a: unknown[]) => post(...a) } }));

const pkg = (over: Partial<AiExtractedPackage>): AiExtractedPackage => ({
  serviceType: 'OUTDOOR', currencyCode: 'RWF', durationHours: 4, includedPhotos: 100,
  includedVideos: 0, deliveryDays: 7, ingredients: [], ...over,
});

describe('fitPackagesToTiers', () => {
  it('names packages as the dashboard does: priciest is Diamond, then Gold and Silver', () => {
    const r = fitPackagesToTiers([
      pkg({ originalTitle: 'Premium', price: 500000 }),
      pkg({ originalTitle: 'Basic', price: 150000, ingredients: ['Edited photos', 'Online gallery'] }),
      pkg({ originalTitle: 'Standard', price: 300000 }),
    ]);
    expect(r.outdoor.tiers.Diamond?.price).toBe(500000);
    expect(r.outdoor.tiers.Gold?.price).toBe(300000);
    expect(r.outdoor.tiers.Silver?.price).toBe(150000);
    expect(r.outdoor.titles.Silver).toBe('Basic');
    expect(r.outdoor.tiers.Silver?.description).toContain('Includes: Edited photos, Online gallery.');
    expect(r.outdoor.extras).toEqual([]);
    expect(r.studio.tiers).toEqual({});
    expect(r.currencyCode).toBe('RWF');
  });

  it('splits indoor (studio) from outdoor packages', () => {
    const r = fitPackagesToTiers([
      pkg({ price: 200000 }),
      pkg({ serviceType: 'STUDIO', price: 30000, originalTitle: 'Passport' }),
      pkg({ serviceType: 'studio', price: 60000, originalTitle: 'Family' }),
    ]);
    expect(Object.keys(r.outdoor.tiers)).toEqual(['Diamond']);
    expect(r.studio.tiers.Diamond?.price).toBe(60000);
    expect(r.studio.tiers.Gold?.price).toBe(30000);
    expect(r.studio.tiers.Silver).toBeUndefined();
  });

  it('keeps every priced package: past three they become Premium, Basic, then Tier 6', () => {
    const r = fitPackagesToTiers([100, 200, 300, 400, 500, 600].map(p => pkg({ price: p * 1000, originalTitle: `P${p}` })));
    expect([r.outdoor.tiers.Diamond?.price, r.outdoor.tiers.Gold?.price, r.outdoor.tiers.Silver?.price]).toEqual([600000, 500000, 400000]);
    expect(r.outdoor.extras.map(e => [e.name, e.title, e.price, e.serviceType])).toEqual([
      ['Premium', 'P300', 300000, 'OUTDOOR'], ['Basic', 'P200', 200000, 'OUTDOOR'], ['Tier 6', 'P100', 100000, 'OUTDOOR'],
    ]);
    expect(r.outdoor.leftOut).toEqual([]);
  });

  it('never invents a price: unpriced packages are left out, not filled with zero', () => {
    const r = fitPackagesToTiers([pkg({ price: null, originalTitle: 'Ask for quote' }), pkg({ price: '250,000 RWF' })]);
    expect(r.outdoor.tiers.Diamond?.price).toBe(250000);
    expect(r.outdoor.tiers.Gold).toBeUndefined();
    expect(r.outdoor.leftOut).toEqual(['Ask for quote']);
  });

  it('handles an empty or missing result', () => {
    const r = fitPackagesToTiers(undefined as unknown as AiExtractedPackage[]);
    expect(r.found).toBe(0);
    expect(r.outdoor.tiers).toEqual({});
  });

  it('caps long descriptions', () => {
    const r = fitPackagesToTiers([pkg({ price: 1000, description: 'x'.repeat(900) })]);
    expect(r.outdoor.tiers.Diamond!.description.length).toBeLessThanOrEqual(500);
  });
});

describe('checkPriceListFiles', () => {
  const file = (name: string, type: string, size = 1000) => {
    const f = new File(['x'], name, { type });
    Object.defineProperty(f, 'size', { value: size });
    return f;
  };
  it('accepts PDFs, Word documents and photos', () => {
    expect(checkPriceListFiles([file('menu.pdf', 'application/pdf'), file('menu.jpg', 'image/jpeg'),
      file('menu.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')])).toBeNull();
  });
  it('refuses other files, too many files and very large files', () => {
    expect(checkPriceListFiles([])).toMatch(/Choose/);
    expect(checkPriceListFiles([file('menu.xlsx', 'application/vnd.ms-excel')])).toMatch(/not a PDF/);
    expect(checkPriceListFiles(Array.from({ length: 6 }, (_, i) => file(`${i}.jpg`, 'image/jpeg')))).toMatch(/at most 5/);
    expect(checkPriceListFiles([file('big.pdf', 'application/pdf', 20 * 1024 * 1024)])).toMatch(/15 MB/);
  });
});

describe('scanPriceList', () => {
  const menu = [new File(['x'], 'menu.jpg', { type: 'image/jpeg' })];
  it('returns the packages priciest first, unlabelled ones in the chosen session', async () => {
    post.mockResolvedValueOnce({ success: true, data: { extractedPackages: [
      { originalTitle: 'Basic', price: 100, serviceType: null },
      { originalTitle: 'Premium', price: 900, serviceType: 'studio' },
    ] } });
    const drafts = await scanPriceList(menu, 'OUTDOOR');
    expect(drafts.map(d => d.originalTitle)).toEqual(['Premium', 'Basic']);
    expect(drafts.map(d => d.serviceType)).toEqual(['STUDIO', 'OUTDOOR']);
    expect(new Set(drafts.map(d => d.tempId)).size).toBe(2);
  });
  it('passes on the server message when reading fails, and refuses an empty result', async () => {
    post.mockResolvedValueOnce({ success: false, error: 'Reading price lists automatically is not available right now.' });
    await expect(scanPriceList(menu, 'OUTDOOR')).rejects.toThrow(/not available/);
    post.mockResolvedValueOnce({ success: true, data: { extractedPackages: [] } });
    await expect(scanPriceList(menu, 'OUTDOOR')).rejects.toThrow(/No packages were found/);
    post.mockResolvedValueOnce({ success: false, statusCode: 504, error: 'The server took too long to answer. Please try again.' });
    await expect(scanPriceList(menu, 'OUTDOOR')).rejects.toThrow(/took too long/);
    post.mockResolvedValueOnce({ success: false, error: 'This operation was aborted' });
    await expect(scanPriceList(menu, 'OUTDOOR')).rejects.toThrow(/took too long/);
  });
});

describe('detectedPackages', () => {
  it('returns only what the document has: two indoor packages and nothing outdoor', async () => {
    const { detectedPackages } = await import('./ai-package-import');
    const list = detectedPackages([
      pkg({ serviceType: 'STUDIO', price: 30000, originalTitle: 'Passport' }),
      pkg({ serviceType: 'STUDIO', price: 80000, originalTitle: 'Family' }),
      pkg({ price: null, originalTitle: 'Quote only' }),
    ]);
    expect(list.map(p => [p.name, p.title, p.price, p.serviceType])).toEqual([
      ['Diamond', 'Family', 80000, 'STUDIO'], ['Gold', 'Passport', 30000, 'STUDIO'],
    ]);
  });
  it('names outdoor and indoor separately, past three as Premium and Basic', async () => {
    const { detectedPackages } = await import('./ai-package-import');
    const list = detectedPackages([1, 2, 3, 4].map(n => pkg({ price: n * 1000, originalTitle: `O${n}` }))
      .concat([pkg({ serviceType: 'STUDIO', price: 500, originalTitle: 'S1' })]));
    expect(list.map(p => `${p.serviceType}:${p.name}:${p.title}`)).toEqual([
      'OUTDOOR:Diamond:O4', 'OUTDOOR:Gold:O3', 'OUTDOOR:Silver:O2', 'OUTDOOR:Premium:O1', 'STUDIO:Diamond:S1',
    ]);
  });
});

describe('numbers the reader filled in', () => {
  it('says which ones in plain words, and nothing when none', () => {
    expect(assumedNote(undefined)).toBe('');
    expect(assumedNote(['bogus'])).toBe('');
    expect(assumedNote(['durationHours'])).toContain('the hours,');
    expect(assumedNote(['durationHours', 'includedPhotos', 'deliveryDays'])).toContain('hours, photos and delivery days');
  });

  it('stops flagging a number once the photographer changes it', () => {
    const d = pkg({ assumedFields: ['durationHours', 'includedPhotos'] });
    expect(withoutAssumed(d, { includedPhotos: 80 }).assumedFields).toEqual(['durationHours']);
    expect(withoutAssumed(d, { price: 5 })).toEqual({ price: 5 });
  });

  it('keeps the flags through scanning so the review can show them', async () => {
    post.mockResolvedValueOnce({ success: true, data: { extractedPackages: [pkg({ price: 100, assumedFields: ['includedPhotos'] })] } });
    const out = await scanPriceList([new File(['x'], 'a.pdf', { type: 'application/pdf' })], 'OUTDOOR');
    expect(out[0].assumedFields).toEqual(['includedPhotos']);
  });

  it('words the wait by how long it has been', () => {
    expect(readingStage(0)).toMatch(/Preparing/);
    expect(readingStage(10)).toMatch(/Reading/);
    expect(readingStage(25)).toMatch(/Still reading/);
    expect(readingStage(50)).toMatch(/Almost/);
  });
});
