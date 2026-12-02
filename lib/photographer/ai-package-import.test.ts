import { describe, expect, it, vi } from 'vitest';
import { checkPriceListFiles, fitPackagesToTiers, scanPriceList, type AiExtractedPackage } from './ai-package-import';

const post = vi.fn();
vi.mock('@/lib/api/client', () => ({ apiClient: { post: (...a: unknown[]) => post(...a) } }));

const pkg = (over: Partial<AiExtractedPackage>): AiExtractedPackage => ({
  serviceType: 'OUTDOOR', currencyCode: 'RWF', durationHours: 4, includedPhotos: 100,
  includedVideos: 0, deliveryDays: 7, ingredients: [], ...over,
});

describe('fitPackagesToTiers', () => {
  it('maps three outdoor packages from cheapest to dearest onto Silver, Gold and Diamond', () => {
    const r = fitPackagesToTiers([
      pkg({ originalTitle: 'Premium', price: 500000 }),
      pkg({ originalTitle: 'Basic', price: 150000, ingredients: ['Edited photos', 'Online gallery'] }),
      pkg({ originalTitle: 'Standard', price: 300000 }),
    ]);
    expect(r.outdoor.tiers.Silver?.price).toBe(150000);
    expect(r.outdoor.tiers.Gold?.price).toBe(300000);
    expect(r.outdoor.tiers.Diamond?.price).toBe(500000);
    expect(r.outdoor.tiers.Silver?.description).toContain('Includes: Edited photos, Online gallery.');
    expect(r.outdoor.leftOut).toEqual([]);
    expect(r.studio.tiers).toEqual({});
    expect(r.currencyCode).toBe('RWF');
  });

  it('splits indoor (studio) from outdoor packages', () => {
    const r = fitPackagesToTiers([
      pkg({ price: 200000 }),
      pkg({ serviceType: 'STUDIO', price: 30000, originalTitle: 'Passport' }),
      pkg({ serviceType: 'studio', price: 60000, originalTitle: 'Family' }),
    ]);
    expect(Object.keys(r.outdoor.tiers)).toEqual(['Silver']);
    expect(r.studio.tiers.Silver?.price).toBe(30000);
    expect(r.studio.tiers.Gold?.price).toBe(60000);
    expect(r.studio.tiers.Diamond).toBeUndefined();
  });

  it('keeps the cheapest, middle and dearest of more than three and reports the rest', () => {
    const r = fitPackagesToTiers([100, 200, 300, 400, 500].map(p => pkg({ price: p * 1000, originalTitle: `P${p}` })));
    expect(r.outdoor.tiers.Silver?.price).toBe(100000);
    expect(r.outdoor.tiers.Gold?.price).toBe(300000);
    expect(r.outdoor.tiers.Diamond?.price).toBe(500000);
    expect(r.outdoor.leftOut).toEqual(['P200', 'P400']);
  });

  it('never invents a price: unpriced packages are left out, not filled with zero', () => {
    const r = fitPackagesToTiers([pkg({ price: null, originalTitle: 'Ask for quote' }), pkg({ price: '250,000 RWF' })]);
    expect(r.outdoor.tiers.Silver?.price).toBe(250000);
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
    expect(r.outdoor.tiers.Silver!.description.length).toBeLessThanOrEqual(500);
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
  });
});
