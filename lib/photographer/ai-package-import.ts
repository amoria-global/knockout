/**
 * Reads a photographer's existing price list (PDF, Word document or photo) with the backend's AI
 * reader, the same one the dashboard's package manager uses, and fits the result into the signup
 * wizard's three tiers per session type.
 *
 * The AI call goes through the backend, which holds the OpenAI key and requires the photographer's
 * session, so the signed-out site never exposes a key or lets strangers spend AI credits.
 */

import type { PackageTier } from '@/app/components/PhotographerOnboarding';

export type ImportedTierFields = {
  price: number;
  duration: number;
  photos: number;
  videos: number;
  delivery: number;
  description: string;
};

export type AiExtractedPackage = {
  packageName?: string | null;
  originalTitle?: string | null;
  serviceType?: string | null;
  price?: number | string | null;
  currencyCode?: string | null;
  currencyId?: string | null;
  durationHours?: number | null;
  includedPhotos?: number | null;
  includedVideos?: number | null;
  deliveryDays?: number | null;
  description?: string | null;
  enhancedDescription?: string | null;
  originalDescription?: string | null;
  ingredients?: string[] | null;
};

export type SessionImport = {
  tiers: Partial<Record<PackageTier, ImportedTierFields>>;
  /** Packages found in the document that did not fit in three tiers, by their original titles. */
  leftOut: string[];
};

export type PackageImportResult = {
  outdoor: SessionImport;
  studio: SessionImport;
  currencyCode: string | null;
  currencyId: string | null;
  found: number;
};

export const ACCEPTED_PRICE_LIST_TYPES = '.pdf,.docx,image/*';
export const MAX_PRICE_LIST_FILES = 5;
export const MAX_PRICE_LIST_BYTES = 15 * 1024 * 1024;

const TIER_ORDER: PackageTier[] = ['Silver', 'Gold', 'Diamond'];
const DESCRIPTION_LIMIT = 500;

function toNumber(v: unknown): number {
  const n = typeof v === 'string' ? Number(v.replace(/[^0-9.]/g, '')) : Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function wholeOrZero(v: unknown): number {
  return Math.round(toNumber(v));
}

function describe(p: AiExtractedPackage): string {
  const lead = (p.enhancedDescription || p.description || p.originalDescription || '').trim();
  const items = (p.ingredients || []).map(s => (s || '').trim()).filter(Boolean);
  const title = (p.originalTitle || '').trim();
  const parts: string[] = [];
  if (title && !lead.toLowerCase().includes(title.toLowerCase())) parts.push(title + '.');
  if (lead) parts.push(lead);
  if (items.length > 0) parts.push('Includes: ' + items.join(', ') + '.');
  const text = parts.join(' ').replace(/\s+/g, ' ').trim();
  return text.length > DESCRIPTION_LIMIT ? text.slice(0, DESCRIPTION_LIMIT - 1).trimEnd() + '…' : text;
}

/**
 * Picks which packages become Silver, Gold and Diamond: cheapest to dearest. With more than three,
 * the cheapest, the middle one and the dearest are kept so the range the photographer offers stays
 * visible; the others are reported back so they can be added from the dashboard later.
 */
function fitSession(packages: AiExtractedPackage[]): SessionImport {
  const priced = packages
    .filter(p => toNumber(p.price) > 0)
    .sort((a, b) => toNumber(a.price) - toNumber(b.price));
  let chosen: AiExtractedPackage[];
  if (priced.length <= 3) {
    chosen = priced;
  } else {
    chosen = [priced[0], priced[Math.floor((priced.length - 1) / 2)], priced[priced.length - 1]];
  }
  const tiers: Partial<Record<PackageTier, ImportedTierFields>> = {};
  // One or two packages fill from Silver upwards, so the photographer only has to add the top tiers.
  chosen.forEach((p, i) => {
    tiers[TIER_ORDER[i]] = {
      price: Math.round(toNumber(p.price)),
      duration: wholeOrZero(p.durationHours),
      photos: wholeOrZero(p.includedPhotos),
      videos: wholeOrZero(p.includedVideos),
      delivery: wholeOrZero(p.deliveryDays),
      description: describe(p),
    };
  });
  const leftOut = packages
    .filter(p => !chosen.includes(p))
    .map(p => (p.originalTitle || p.packageName || 'Untitled package').trim());
  return { tiers, leftOut };
}

export function fitPackagesToTiers(extracted: AiExtractedPackage[]): PackageImportResult {
  const list = Array.isArray(extracted) ? extracted : [];
  const isStudio = (p: AiExtractedPackage) => (p.serviceType || '').toUpperCase() === 'STUDIO';
  const firstWithCurrency = list.find(p => toNumber(p.price) > 0 && (p.currencyId || p.currencyCode));
  return {
    outdoor: fitSession(list.filter(p => !isStudio(p))),
    studio: fitSession(list.filter(isStudio)),
    currencyCode: firstWithCurrency?.currencyCode?.trim().toUpperCase() || null,
    currencyId: firstWithCurrency?.currencyId || null,
    found: list.length,
  };
}

/** Returns an error to show, or null when the files can be sent. */
export function checkPriceListFiles(files: File[]): string | null {
  if (files.length === 0) return 'Choose a PDF, Word document or photo of your price list first.';
  if (files.length > MAX_PRICE_LIST_FILES) return `Upload at most ${MAX_PRICE_LIST_FILES} files at a time.`;
  for (const f of files) {
    const name = f.name.toLowerCase();
    const ok = f.type.startsWith('image/') || f.type === 'application/pdf' || name.endsWith('.pdf') || name.endsWith('.docx');
    if (!ok) return `${f.name} is not a PDF, Word document or image.`;
    if (f.size > MAX_PRICE_LIST_BYTES) return `${f.name} is larger than 15 MB. Upload a smaller copy or a photo.`;
  }
  return null;
}

/** A package the AI read, as the photographer organizes it before it fills the tiers. */
export type PriceListDraft = AiExtractedPackage & { tempId: string };

/** Where the photographer is in the upload flow; kept by the wizard so both package steps share it. */
export type PriceListImportState = {
  step: 1 | 2 | 3;
  files: File[];
  defaultSession: 'OUTDOOR' | 'STUDIO';
  drafts: PriceListDraft[];
};

export const initialPriceListImportState = (defaultSession: 'OUTDOOR' | 'STUDIO' = 'OUTDOOR'): PriceListImportState => ({
  step: 1, files: [], defaultSession, drafts: [],
});

/**
 * Sends the files to the backend AI reader and returns the packages it found, priciest first, for the
 * photographer to organize. Throws with a message the photographer can act on.
 */
export async function scanPriceList(files: File[], defaultServiceType: 'OUTDOOR' | 'STUDIO'): Promise<PriceListDraft[]> {
  const { apiClient } = await import('@/lib/api/client');
  const form = new FormData();
  for (const f of files) form.append('files', f, f.name);
  form.append('defaultServiceType', defaultServiceType);
  // Reading a brochure takes the model a while; the default request timeout is too short for it.
  const res = await apiClient.post<{ extractedPackages?: AiExtractedPackage[] }>(
    '/api/remote/photographer/packages/ai-extract', form, { timeout: 120_000, retries: 0 },
  );
  const body = res as unknown as { success: boolean; data?: unknown; error?: string; message?: string };
  if (!body.success) {
    throw new Error(body.error || body.message || 'We could not read that document. Try a clearer photo, or use Manual Upload.');
  }
  // The client unwraps the backend envelope in some versions and not in others: accept both shapes.
  const raw = body.data as { extractedPackages?: AiExtractedPackage[]; data?: { extractedPackages?: AiExtractedPackage[] } } | undefined;
  const packages = raw?.extractedPackages ?? raw?.data?.extractedPackages ?? [];
  if (!Array.isArray(packages) || packages.length === 0) {
    throw new Error('No packages were found in that document. Try a clearer photo, or use Manual Upload.');
  }
  const stamp = Date.now();
  return packages
    .map((p, i) => ({
      ...p,
      serviceType: (p.serviceType || '').toUpperCase() === 'STUDIO' ? 'STUDIO' : (p.serviceType ? 'OUTDOOR' : defaultServiceType),
      tempId: `scan-${stamp}-${i}`,
    }))
    .sort((a, b) => toNumber(b.price) - toNumber(a.price));
}
