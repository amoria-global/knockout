import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A booker is CHARGED the price for their country, but the window listed the base package price, so the package step and
 * the totals could differ from the amount the booking asked them to pay. Every price the window shows now comes from the
 * same list, which carries the effective price for the booker's country.
 */
const src = readFileSync(path.resolve(__dirname, 'useBooking.ts'), 'utf8').replace(/\r\n/g, '\n');

describe('the package prices', () => {
  it('reads the plan in the currency of the package, not always as francs', () => {
    expect(src).toContain("const packageCurrency = (selectedPkg?.currencyAbbreviation || 'RWF')");
    expect(src).toMatch(/fmtLive = \(val: number\) => formatLive\(val, packageCurrency,/);
  });

  it('asks the server for each package\'s effective price', () => {
    expect(src).toContain("import { getPackageEffectivePrices, type EffectivePrice } from '@/lib/geoPricing'");
    expect(src).toMatch(/getPackageEffectivePrices\(ids\)\.then/);
  });

  it('defines the packages the rest of the window reads as the priced list, not the loaded one', () => {
    expect(src).toMatch(/const \[rawPackages, setPackages\] = useState<PublicPackage\[\]>\(\[\]\);/);
    expect(src).toMatch(/const packages = React\.useMemo\(/);
    expect(src).toMatch(/price: e\.price,\s*currencyAbbreviation: e\.currencyAbbreviation,/);
  });

  it('keeps a package\'s base price when the server has no price for it', () => {
    expect(src).toMatch(/if \(!e \|\| e\.price == null \|\| !e\.currencyAbbreviation\) return pkg;/);
  });
});
