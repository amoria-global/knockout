/** What a package is made of, by the name the photographer or the price list gave it. Anything else is navy. */
export const metalOf = (name: string): 'silver' | 'gold' | 'diamond' | 'navy' => { const n = name.toLowerCase(); return /diamond|platin|premium|vip/.test(n) ? 'diamond' : /gold|or\b/.test(n) ? 'gold' : /silver|basic|bronze|argent/.test(n) ? 'silver' : 'navy'; };
