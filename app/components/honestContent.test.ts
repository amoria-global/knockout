import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyzePackagesForDraft, PRICE_GUIDE } from '@/lib/hybrid/packagePricingAnalyzer';
import { DEFAULT_OFFER_DRAFT } from '@/lib/hybrid/offerBrief';
import { initialsAvatar } from './DirectBookingMapView';

const read = (f: string) => readFileSync(f, 'utf8');

/** What visitors are shown about real people is real: no invented price, rating, studio, place or picture. */
describe('honest content', () => {
  it('an estimate without real packages comes from the price guide and says so, never from an invented studio', () => {
    const a = analyzePackagesForDraft(DEFAULT_OFFER_DRAFT, 480, [], 'RWF');
    expect(a.totalPackagesSearched).toBe(0);
    expect(a.recommended).toBeGreaterThan(0);
    const names = new Set(a.selectedItemsAnalysis.flatMap((i) => i.bestThreePackages.map((b) => b.photographerName)));
    expect([...names]).toEqual([PRICE_GUIDE]);
    expect(read('lib/hybrid/packagePricingAnalyzer.ts')).toContain('if (collected.length > 0) return collected;');
  });

  it('somebody without a picture gets their initials, safely', () => {
    expect(decodeURIComponent(initialsAvatar('Aline Uwase'))).toContain('>AU<');
    expect(decodeURIComponent(initialsAvatar('<b> x'))).not.toContain('<b>');
    expect(decodeURIComponent(initialsAvatar(''))).toContain('>?<');
  });

  it('the map places nobody at an invented spot and gives nobody an invented rating or badge', () => {
    const map = read('app/components/DirectBookingMapView.tsx');
    expect(map).not.toMatch(/KIGALI_OFFSETS|\?\? 4\.8|\?\? true|unsplash/);
    expect(read('app/pages/photographer/photographers.tsx')).toContain('photographer.isVerified === true');
  });
});

describe('links that open', () => {
  it('nothing links to pages that do not exist', () => {
    const uses = (what: string) => spawnSync('git', ['grep', '-lF', what, '--', 'app', 'lib'], { encoding: 'utf8' }).stdout.split('\n').filter((f) => f && !f.includes('.test.'));
    expect(uses('user/photographer/preferences?addReferral').length).toBeGreaterThan(0); // the search itself works
    expect(uses('user/photographer/settings')).toEqual([]);
    expect(uses('router.push(`/user/event/')).toEqual([]);
    expect(read('next.config.ts')).toContain('source: "/help-center", destination: "/user/help-center"');
  });
});
