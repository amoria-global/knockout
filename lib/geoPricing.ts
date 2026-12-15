/**
 * Geo-pricing client (public web).
 *
 * Returns the stream price a visitor should see for their location. The
 * visitor's country is resolved server-side from their IP (the /api/remote
 * proxy forwards X-Forwarded-For), so listings and detail pages localize
 * automatically. When an event has no geo-pricing rules the default price is
 * returned unchanged.
 */

import { regionBlockFromPrice, type RegionBlock } from '@/lib/regionBlock';

export type EffectivePrice = {
  eventId: string;
  price: number | null;
  currencyId?: string;
  currencyAbbreviation?: string;
  currencySymbol?: string;
  source?: 'COUNTRY' | 'CONTINENT' | 'DEFAULT';
  country?: string;
  /** Set when the visitor's place is kept out of the event (or could not be confirmed): show the region notice. */
  block?: RegionBlock | null;
};

type Raw = Record<string, unknown>;
const num = (v: unknown): number | null =>
  typeof v === 'number' ? v : v != null && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : null;
const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

function toEffective(d: Raw, fallbackId: string): EffectivePrice {
  return {
    eventId: str(d.eventId) ?? fallbackId,
    price: num(d.price),
    currencyId: str(d.currencyId),
    currencyAbbreviation: str(d.currencyAbbreviation),
    currencySymbol: str(d.currencySymbol),
    source: str(d.source) as EffectivePrice['source'],
    country: str(d.country),
    block: regionBlockFromPrice(d),
  };
}

/** Localized effective price for one event. Returns null on any failure (caller falls back to the default price). */
export async function getEffectivePrice(eventId: string): Promise<EffectivePrice | null> {
  try {
    const res = await fetch(`/api/remote/public/events/${encodeURIComponent(eventId)}/effective-price`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Raw };
    return toEffective(json?.data ?? {}, eventId);
  } catch {
    return null;
  }
}

/** Localized effective price for one photographer package. Returns null on failure (caller uses the default). */
export async function getPackageEffectivePrice(packageId: string): Promise<EffectivePrice | null> {
  try {
    const res = await fetch(`/api/remote/public/packages/${encodeURIComponent(packageId)}/effective-price`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Raw };
    return toEffective(json?.data ?? {}, packageId);
  } catch {
    return null;
  }
}

/** Effective prices for several packages, keyed by packageId. */
export async function getPackageEffectivePrices(packageIds: string[]): Promise<Record<string, EffectivePrice>> {
  const out: Record<string, EffectivePrice> = {};
  const results = await Promise.all(
    packageIds.map(async (id) => [id, await getPackageEffectivePrice(id)] as const),
  );
  for (const [id, e] of results) if (e) out[id] = e;
  return out;
}

/** Batch effective prices for a listing grid, keyed by eventId. Missing ids simply won't appear. */
export async function getEffectivePrices(eventIds: string[]): Promise<Record<string, EffectivePrice>> {
  const out: Record<string, EffectivePrice> = {};
  if (eventIds.length === 0) return out;
  try {
    const res = await fetch(`/api/remote/public/events/effective-prices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ eventIds }),
    });
    if (!res.ok) return out;
    const json = (await res.json()) as { data?: Raw[] };
    for (const row of json?.data ?? []) {
      const e = toEffective(row, '');
      if (e.eventId) out[e.eventId] = e;
    }
  } catch {
    /* fall back to default prices */
  }
  return out;
}

/**
 * The price to show for an event, and whether it is paid. The server's resolved price for the visitor's place is the
 * truth whenever the lookup answered, and that includes 0: a region the host set to free is free, and a region with a
 * price on an event whose default is free is paid. The event's own default fee is only the fallback when the lookup did
 * not answer (no price came back), so a failed lookup never turns a free region into a priced one on screen.
 */
export function displayPriceFor(
  event: { streamFee?: number | null; price?: number | null },
  geo: Pick<EffectivePrice, 'price' | 'block'> | null | undefined,
): { price: number; paid: boolean; fromGeo: boolean } {
  if (geo && !geo.block && geo.price != null) {
    return { price: geo.price, paid: geo.price > 0, fromGeo: true };
  }
  const fallback = event.price || event.streamFee || 0;
  const paid = (event.streamFee || 0) > 0 || (event.price || 0) > 0;
  return { price: fallback, paid, fromGeo: false };
}
