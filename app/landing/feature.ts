import sharp from 'sharp';
import { work, type Card } from './cards';

/**
 * Chooses the photographers on the first sheet: people with real photos and prices that start low, middle and high, in turn. The
 * directory itself keeps its own order. Runs on the server when the page is refreshed, every ten minutes; each picture is looked at once.
 */
const looked = new Map<string, boolean>();

/** A logo is a few flat colours; a photo never is. Unsure means photo. */
export function looksLikeLogo(rgb: Uint8Array | Buffer): boolean {
  const seen = new Map<number, number>();
  const n = rgb.length / 3;
  for (let i = 0; i < rgb.length; i += 3) { const k = ((rgb[i] >> 4) << 8) | ((rgb[i + 1] >> 4) << 4) | (rgb[i + 2] >> 4); seen.set(k, (seen.get(k) ?? 0) + 1); }
  const top = [...seen.values()].sort((a, b) => b - a);
  return top[0] / n > 0.42 || (top[0] + (top[1] ?? 0) + (top[2] ?? 0)) / n > 0.7;
}
export async function isPhoto(url: string): Promise<boolean> {
  const known = looked.get(url);
  if (known !== undefined) return known;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    const ok = !looksLikeLogo(await sharp(Buffer.from(await res.arrayBuffer())).resize(40, 40, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer());
    if (looked.size > 600) looked.clear();
    looked.set(url, ok);
    return ok;
  } catch { return true; }
}

const usd = (c: Card) => (c as Card & { startingPriceUsd?: number }).startingPriceUsd ?? 0;
/** Low, middle and high starting prices in turn, so the first person shown is somebody many people can book. */
export function byPrice(cards: Card[]): Card[] {
  // People who photograph events come before those who only do products or advertising.
  cards = [...cards].sort((a, b) => Number(b.specialties?.includes('Wedding') ?? false) - Number(a.specialties?.includes('Wedding') ?? false));
  const tiers = [cards.filter((c) => usd(c) < 100), cards.filter((c) => usd(c) >= 100 && usd(c) < 500), cards.filter((c) => usd(c) >= 500)];
  const out: Card[] = [];
  for (let i = 0; out.length < cards.length; i++) for (const t of tiers) if (t[i]) out.push(t[i]);
  return out;
}
export async function feature(all: Card[], max: number): Promise<Card[]> {
  // A price under ten dollars is a slip of the keyboard, and one over three thousand is not where anybody starts.
  const able = all.filter((c) => (c.pictures?.length ?? 0) >= 3 && usd(c) >= 10 && usd(c) <= 3000);
  const checked = await Promise.all(able.map(async (c) => {
    const good = (await Promise.all(work(c).map(async (u) => ((await isPhoto(u)) ? u : null)))).filter(Boolean) as string[];
    // work() shows the second picture first, so the list is handed back in the order it expects.
    return good.length >= 3 ? { ...c, pictures: [good[good.length - 1], ...good.slice(0, -1)] } : null;
  }));
  return byPrice(checked.filter(Boolean) as Card[]).slice(0, max);
}
