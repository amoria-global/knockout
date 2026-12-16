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
  /** Numbers the reader did not find in the document and filled in with a typical value: durationHours, includedPhotos, includedVideos, deliveryDays. */
  assumedFields?: string[] | null;
};

/** A package past the first three, saved under the dashboard's next tier name (Premium, Basic, Tier 6, ...). */
export type ExtraImportedPackage = ImportedTierFields & {
  name: string;
  title: string;
  serviceType: 'OUTDOOR' | 'STUDIO';
};

export type SessionImport = {
  /** Diamond, Gold and Silver: the three tiers the signup form edits. */
  tiers: Partial<Record<PackageTier, ImportedTierFields>>;
  /** The original title of each tier's package, for the review. */
  titles: Partial<Record<PackageTier, string>>;
  /** Further priced packages, saved as well under the dashboard's tier names. */
  extras: ExtraImportedPackage[];
  /** Packages without a price, by title: never saved with an invented one. */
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

/**
 * The dashboard's naming policy (salo-run packagesApi POLICY_PACKAGE_TIERS): the priciest package is
 * Diamond, then Gold, Silver, Premium and Basic; any more are "Tier 6", "Tier 7" and so on.
 */
export const POLICY_TIER_NAMES = ['Diamond', 'Gold', 'Silver', 'Premium', 'Basic'] as const;
const FORM_TIERS: PackageTier[] = ['Diamond', 'Gold', 'Silver'];
export const policyTierName = (rank: number) => (rank < POLICY_TIER_NAMES.length ? POLICY_TIER_NAMES[rank] : `Tier ${rank + 1}`);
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

const toFields = (p: AiExtractedPackage): ImportedTierFields => ({
  price: Math.round(toNumber(p.price)),
  duration: wholeOrZero(p.durationHours),
  photos: wholeOrZero(p.includedPhotos),
  videos: wholeOrZero(p.includedVideos),
  delivery: wholeOrZero(p.deliveryDays),
  description: describe(p),
});

const titleOf = (p: AiExtractedPackage) => (p.originalTitle || p.packageName || 'Untitled package').trim();

/**
 * Names the packages as the dashboard does: priciest first, Diamond, Gold, Silver, then Premium,
 * Basic and "Tier N". Every priced package is kept; the first three fill the signup form.
 */
function fitSession(packages: AiExtractedPackage[], serviceType: 'OUTDOOR' | 'STUDIO'): SessionImport {
  const priced = packages
    .filter(p => toNumber(p.price) > 0)
    .sort((a, b) => toNumber(b.price) - toNumber(a.price));
  const tiers: SessionImport['tiers'] = {};
  const titles: SessionImport['titles'] = {};
  const extras: ExtraImportedPackage[] = [];
  priced.forEach((p, rank) => {
    if (rank < FORM_TIERS.length) {
      tiers[FORM_TIERS[rank]] = toFields(p);
      titles[FORM_TIERS[rank]] = titleOf(p);
    } else {
      extras.push({ ...toFields(p), name: policyTierName(rank), title: titleOf(p), serviceType });
    }
  });
  const leftOut = packages.filter(p => !(toNumber(p.price) > 0)).map(titleOf);
  return { tiers, titles, extras, leftOut };
}

export function fitPackagesToTiers(extracted: AiExtractedPackage[]): PackageImportResult {
  const list = Array.isArray(extracted) ? extracted : [];
  const isStudio = (p: AiExtractedPackage) => (p.serviceType || '').toUpperCase() === 'STUDIO';
  const firstWithCurrency = list.find(p => toNumber(p.price) > 0 && (p.currencyId || p.currencyCode));
  return {
    outdoor: fitSession(list.filter(p => !isStudio(p)), 'OUTDOOR'),
    studio: fitSession(list.filter(isStudio), 'STUDIO'),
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

const MAX_IMAGE_SIDE = 1800;
const SHRINK_ABOVE_BYTES = 0.8 * 1024 * 1024;

/**
 * Makes a large photo or screenshot smaller before it is sent: at most 1800 px on the long side, as
 * JPEG. Prices stay readable, and the upload and the AI reading are much faster. Anything that cannot
 * be shrunk here (a PDF, an old browser, a decode error) is sent as it is.
 */
export async function shrinkImageForUpload(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const longSide = Math.max(bitmap.width, bitmap.height);
    if (longSide <= MAX_IMAGE_SIDE && file.size <= SHRINK_ABOVE_BYTES) { bitmap.close?.(); return file; }
    const scale = Math.min(1, MAX_IMAGE_SIDE / longSide);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) { bitmap.close?.(); return file; }
    ctx.fillStyle = '#ffffff'; // transparent screenshots would turn black as JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

/**
 * Sends the files to the backend AI reader and returns the packages it found, priciest first, for the
 * photographer to organize. Throws with a message the photographer can act on.
 */
export async function scanPriceList(files: File[], defaultServiceType: 'OUTDOOR' | 'STUDIO'): Promise<PriceListDraft[]> {
  const { apiClient } = await import('@/lib/api/client');
  const form = new FormData();
  const ready = await Promise.all(files.map(shrinkImageForUpload));
  for (const f of ready) form.append('files', f, f.name);
  form.append('defaultServiceType', defaultServiceType);
  // Reading a brochure takes the model a while; the default request timeout is too short for it.
  // The site's /api/remote proxy allows this path the same two minutes (lib/api/proxy-timeouts.ts).
  const res = await apiClient.post<{ extractedPackages?: AiExtractedPackage[] }>(
    '/api/remote/photographer/packages/ai-extract', form, { timeout: 120_000, retries: 0 },
  );
  const body = res as unknown as { success: boolean; data?: unknown; error?: string; message?: string; statusCode?: number };
  if (!body.success && (body.statusCode === 504 || body.statusCode === 408 || /timed out|took too long|aborted/i.test(body.error || ''))) {
    throw new Error('Reading your price list took too long. Try again, or upload a clearer photo or a PDF.');
  }
  if (!body.success) {
    throw new Error(body.error || body.message || 'We could not read that document. Try a clearer photo or a PDF.');
  }
  // The client unwraps the backend envelope in some versions and not in others: accept both shapes.
  const raw = body.data as { extractedPackages?: AiExtractedPackage[]; data?: { extractedPackages?: AiExtractedPackage[] } } | undefined;
  const packages = raw?.extractedPackages ?? raw?.data?.extractedPackages ?? [];
  if (!Array.isArray(packages) || packages.length === 0) {
    throw new Error('No packages were found in that document. Try a clearer photo or a PDF.');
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

/** A package detected in the price list, named as the dashboard names it, ready to save. */
export type DetectedPackage = ImportedTierFields & {
  name: string;
  title: string;
  serviceType: 'OUTDOOR' | 'STUDIO';
};

/**
 * Every priced package the photographer kept, Outdoor then Indoor, each session ranked priciest first
 * as Diamond, Gold, Silver, Premium, Basic, Tier 6... Nothing is required: a document with only indoor
 * packages, or only two, gives exactly those.
 */
export function detectedPackages(drafts: AiExtractedPackage[]): DetectedPackage[] {
  const fitted = fitPackagesToTiers(drafts);
  const session = (s: SessionImport, serviceType: 'OUTDOOR' | 'STUDIO'): DetectedPackage[] => [
    ...FORM_TIERS.filter(t => s.tiers[t]).map(t => ({ ...s.tiers[t]!, name: t, title: s.titles[t] || t, serviceType })),
    ...s.extras.map(e => ({ ...e })),
  ];
  return [...session(fitted.outdoor, 'OUTDOOR'), ...session(fitted.studio, 'STUDIO')];
}


const ASSUMED_LABEL: Record<string, string> = {
  durationHours: 'hours',
  includedPhotos: 'photos',
  includedVideos: 'videos',
  deliveryDays: 'delivery days',
};

/** The plain-words warning for numbers the reader filled in itself, or '' when it guessed none. */
export function assumedNote(fields: readonly string[] | null | undefined): string {
  const names = Array.from(new Set((fields ?? []).filter(f => f in ASSUMED_LABEL).map(f => ASSUMED_LABEL[f])));
  if (names.length === 0) return '';
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `Your price list did not say the ${list}, so we filled in typical values. Please check them.`;
}

/** Once the photographer edits a number the reader guessed, it is theirs and stops being flagged. */
export function withoutAssumed(draft: AiExtractedPackage, patch: Partial<AiExtractedPackage>): Partial<AiExtractedPackage> {
  const current = draft.assumedFields ?? [];
  const edited = Object.keys(ASSUMED_LABEL).filter(k => k in patch);
  if (current.length === 0 || edited.length === 0) return patch;
  return { ...patch, assumedFields: current.filter(f => !edited.includes(f)) };
}

/** What to say while the reader works, by seconds elapsed, so the wait is never a silent spinner. */
export function readingStage(seconds: number): string {
  if (seconds < 3) return 'Preparing your file';
  if (seconds < 20) return 'Reading your packages';
  if (seconds < 40) return 'Still reading, long price lists take a little longer';
  return 'Almost there, thank you for waiting';
}
