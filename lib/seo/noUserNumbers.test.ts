import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';

/** How many photographers there are is told nowhere on the public pages (the owner's decision, 2026-12-29). Other numbers, like the people watching a live event, stay. */
const FILES = ['app/landing/copy.ts', 'app/user/photographers/copy.ts', 'app/booking/copy.ts', 'app/wedding-photographers-in-kigali/copy.ts', 'app/components/DirectBookingMapView.tsx', 'lib/seo/facts.ts'];
describe('the number of photographers', () => {
  it.each(FILES)('is not in %s', (f) => {
    expect((readFileSync(f, 'utf8').match(/(\$\{[^}]*\}|\b\d+) (approved |wedding |more |other |autres ){0,2}(photogr|videogr|fot[oó]gr|filmmaker|people\b(?! watching))/gi) ?? []).filter((x) => !x.startsWith('40 '))).toEqual([]); // 40: the example of a guest list
  });
});
