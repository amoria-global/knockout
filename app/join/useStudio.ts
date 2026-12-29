'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCurrencies, type Currency } from '@/lib/APIs/public';
import { getProfileSummary } from '@/lib/APIs/photographers/update-profile/route';
import { apiClient } from '@/lib/api/client';
import { detectedPackages, fitPackagesToTiers, initialPriceListImportState, type PriceListDraft, type PriceListImportState } from '@/lib/photographer/ai-package-import';
import { getJourney, type Need } from '@/lib/photographer/journey';
import { parseSuggestions, setFor, workingAreaOptions, type SuggestionsPayload } from '@/lib/photographer/suggestions';
import { initialSyncState, syncPhotographerProfile, type SyncState } from '@/lib/photographer/sync-profile';
import type { OnboardingPayload } from '../components/PhotographerOnboarding';

export type Step = 'kinds' | 'place' | 'langs' | 'years' | 'contact' | 'face' | 'work' | 'prices' | 'send';
export type Bad = 'kinds' | 'place' | 'langs' | 'face' | 'image' | 'big' | 'phone' | 'net' | 'out' | 'load' | 'send' | 'price';
export interface Props {
  isOpen: boolean; onClose: () => void; onComplete: () => void; onFinalize: (payload: OnboardingPayload) => Promise<void>;
  firstName: string; lastName: string; phone: string; /** The name clients see, when it is not the first and last name. */ publicName?: string;
  prefillFromServer?: boolean; serverSync?: boolean; ensureSession?: () => Promise<{ success: boolean; error?: string }>;
  /** What comes after sending: the code from the email (a new account) or the dashboard. */ then?: 'code' | 'dash';
}

const MAX = 20 * 1024 * 1024, NOW = () => new Date().getFullYear();
/** What most people come for stands first. */
const FIRST = ['wedding', 'portrait', 'fashion', 'commercial', 'product'], inOrder = <T extends { name: string }>(l: T[]) => [...l].sort((x, y) => { const at = (k: T) => { const n = FIRST.findIndex((w) => k.name.toLowerCase().includes(w)); return n < 0 ? 99 : n; }; return at(x) - at(y); });
const MANY: Record<string, string> = { Wedding: 'weddings', Portrait: 'portraits', Fashion: 'fashion', Product: 'products', Commercial: 'companies' };
const inWords = (l: string[]) => { const w = l.map((n) => MANY[n] ?? n.toLowerCase()); return w.length < 2 ? w[0] ?? 'photography' : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`; };
interface Answers { kinds: string[]; city: string; address: string; langs: string[]; since: string; title: string; year: string; phone: string }
const EMPTY: Answers = { kinds: [], city: '', address: '', langs: [], since: '', title: '', year: '', phone: '' };

/**
 * Everything the studio knows and does. The questions are only what a profile needs to be reviewed (a specialty, a place, a photo, one picture
 * of the work) and two that take one tap. Every answer is saved as it is given, on this device at once and on the server behind it, so
 * leaving is never losing. Nothing is written for the photographer that they did not say: a piece of work is only sent with its picture.
 */
export function useStudio(p: Props) {
  const { isOpen, prefillFromServer = false, serverSync = false, ensureSession, onFinalize, firstName, lastName } = p;
  const [a, setA] = useState<Answers>({ ...EMPTY, phone: p.phone }), [face, setFace] = useState<File | null>(null), [faceUrl, setFaceUrl] = useState(''), [work, setWork] = useState<File | null>(null), [workUrl, setWorkUrl] = useState('');
  const [has, setHas] = useState({ profilePhoto: false, coverPhoto: false, project: false, workExp: false, pkg: false }), [packs, setPacks] = useState(0), [list, setList] = useState<PriceListImportState>(() => initialPriceListImportState('OUTDOOR')), [money, setMoney] = useState('');
  const [kinds, setKinds] = useState<{ id: string; name: string }[]>([]), [cities, setCities] = useState<string[]>([]), [ideas, setIdeas] = useState<SuggestionsPayload | null>(null), [currencies, setCurrencies] = useState<Currency[]>([]);
  const [step, setStep] = useState<Step>('kinds'), [ready, setReady] = useState(!prefillFromServer), [back, setBack] = useState(false), [bad, setBad] = useState<Bad | ''>(''), [saving, setSaving] = useState<'' | 'saving' | 'saved'>(''), [sending, setSending] = useState(false), [sent, setSent] = useState(false), [asked, setAsked] = useState('');
  const key = `connekyt:studio:v1:${p.phone.replace(/\D/g, '') || 'me'}`, kept = useRef(false), over = useRef(false), sync = useRef<SyncState>(initialSyncState()), session = useRef<Promise<{ success: boolean; error?: string }> | null>(null), flying = useRef<Promise<void> | null>(null), needPhone = useRef(!p.phone);
  /** What they wrote before the studio opened. It goes back exactly as it was: the studio does not ask for it, so it must not change it. */
  const theirs = useRef<{ about: string; businessType: 'Freelancer' | 'Registered Company'; company: string; tin: string; instagram?: string; work: boolean; piece: boolean }>({ about: '', businessType: 'Freelancer', company: '', tin: '', work: false, piece: false });
  const put = useCallback((x: Partial<Answers>) => { setBad(''); setA((was) => ({ ...was, ...x })); }, []);

  // The choices.
  const load = useCallback(() => {
    setBad((b) => (b === 'load' ? '' : b));
    void apiClient.get<{ data?: { id: string; name: string }[] }>('/api/remote/photographer-categories', { skipAuth: true, retries: 2 }).then((r) => { const l = Array.isArray(r.data) ? r.data : r.data?.data; if (r.success && Array.isArray(l) && l.length) setKinds(inOrder(l as { id: string; name: string }[])); else setBad('load'); }).catch(() => setBad('load'));
    void apiClient.get<{ cities?: { name: string }[]; data?: { cities?: { name: string }[] } }>('/api/remote/public/hybrid/options').then((r) => { const l = r.success ? r.data?.cities ?? r.data?.data?.cities : undefined; if (l) setCities(l.map((x) => x.name)); }).catch(() => { /* the place can be written */ });
    void apiClient.get<unknown>('/api/remote/photographer-categories/suggestions', { skipAuth: true, retries: 2 }).then((r) => { if (r.success) setIdeas(parseSuggestions(r.data)); }).catch(() => {});
    void getCurrencies().then((r) => { if (r.success && Array.isArray(r.data)) { setCurrencies(r.data); setMoney((m) => m || (r.data!.find((x) => x.code === 'RWF') ?? r.data![0])?.id || ''); } }).catch(() => {});
  }, []);
  useEffect(() => { if (isOpen) load(); }, [isOpen, load]);

  // What was answered before: on this device first, then what the server has.
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(key) || 'null') as { a?: Partial<Answers>; step?: Step; drafts?: PriceListDraft[]; at?: 1 | 2 | 3 } | null;
      if (d?.a) { setA((was) => ({ ...was, ...d.a, phone: was.phone || d.a!.phone || '' })); if (d.a.kinds?.length) setBack(true); if (d.step && !['face', 'work', 'prices', 'send'].includes(d.step)) setStep(d.step); else if (d.step) setStep('face'); }
      if (d?.drafts?.length) setList((l) => ({ ...l, drafts: d.drafts!, step: d.at === 3 ? 3 : 2 }));
    } catch { /* a fresh sheet */ }
    kept.current = true;
  }, [key]);
  useEffect(() => { if (!kept.current || over.current) return; try { localStorage.setItem(key, JSON.stringify({ a, step, drafts: list.drafts, at: list.step })); } catch { /* the server has it */ } }, [key, a, step, list.drafts, list.step]);
  useEffect(() => {
    if (!prefillFromServer || !isOpen) return;
    let gone = false;
    void Promise.all([getProfileSummary().catch(() => null), getJourney()]).then(([r, j]) => {
      const s = r?.success ? r.data?.data : undefined;
      if (gone) return;
      if (s) {
        const x = s as unknown as { city?: string; spokenLanguages?: string[]; phone?: string }, ids = (s.specialties ?? []).map((k) => k.id).filter(Boolean), done = s.projects?.find((q) => q.projectImage) ?? s.projects?.[0], exp = s.workExperiences?.[0], began = exp?.startDate?.slice(0, 4) ?? '';
        const phone = p.phone || x.phone || '';
        needPhone.current = !phone;
        const w = s as unknown as { about?: string; businessType?: string; organizationName?: string; taxId?: string; instagramHandle?: string };
        theirs.current = { about: w.about ?? '', businessType: w.businessType === 'Registered Company' ? 'Registered Company' : 'Freelancer', company: w.organizationName ?? '', tin: w.taxId ?? '', instagram: w.instagramHandle || undefined, work: !!s.workExperiences?.length, piece: !!s.projects?.some((q) => q.projectImage) };
        setA((was) => ({ kinds: ids.length ? ids : was.kinds, city: x.city || was.city, address: s.address || was.address, langs: x.spokenLanguages?.length ? x.spokenLanguages : was.langs, since: began || was.since, title: done?.title || was.title, year: done?.year ? String(done.year) : was.year, phone }));
        setHas({ profilePhoto: !!s.profilePicture, coverPhoto: !!s.coverPicture, project: !!s.projects?.some((q) => q.projectImage), workExp: !!s.workExperiences?.length, pkg: !!s.packages?.length }); setPacks(s.packages?.length ?? 0);
        if (s.profilePicture) setFaceUrl(s.profilePicture);
        if (done?.projectImage) setWorkUrl(done.projectImage);
        const cur = s.packages?.find((k) => k.currencyId)?.currencyId; if (cur) setMoney(cur);
        // Only what is missing is asked again.
        const need: Need[] = j?.needs ?? [], first: Step = !ids.length || need.includes('SPECIALTY') ? 'kinds' : !s.address || need.includes('PLACE') ? 'place' : !x.spokenLanguages?.length ? 'langs' : !phone ? 'contact' : !s.profilePicture ? 'face' : need.includes('WORK') || !s.projects?.some((q) => q.projectImage) ? 'work' : 'send';
        setStep(first); if (ids.length || s.address || s.profilePicture) setBack(true);
        if (j?.stage === 'CHANGES' && j.comment) setAsked(j.comment);
      }
      setReady(true);
    });
    return () => { gone = true; };
  }, [prefillFromServer, isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const names = useMemo(() => a.kinds.map((id) => kinds.find((k) => k.id === id)?.name).filter((n): n is string => !!n), [a.kinds, kinds]);
  const steps = useMemo<Step[]>(() => ['kinds', 'place', 'langs', ...(theirs.current.work ? [] : (['years'] as Step[])), ...(needPhone.current ? (['contact'] as Step[]) : []), 'face', 'work', 'prices', 'send'], [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const drafts = useMemo(() => (list.step === 3 ? detectedPackages(list.drafts) : []), [list.step, list.drafts]);
  const answered = (s: Step): boolean => ({ kinds: a.kinds.length > 0, place: !!a.address, langs: a.langs.length > 0, years: !!a.since, contact: a.phone.length > 7, face: !!faceUrl, work: !!workUrl, prices: packs + drafts.length > 0, send: false })[s];
  /** How light the room is, from the questions that matter. */
  const must: Step[] = (['kinds', 'place', 'langs', 'contact', 'face', 'work'] as Step[]).filter((s) => steps.includes(s)), open = must.filter((s) => !answered(s)), light = sent ? 1 : (must.length - open.length) / (must.length + 0.6);

  const place = a.city || a.address.split(',')[0];
  const payload = useCallback((): OnboardingPayload => {
    const set = setFor(ideas, names), year = parseInt(a.year, 10) || NOW(), first = names[0] ?? 'Photography', where = a.city || a.address, withWork = !!work, since = theirs.current.work ? '' : a.since, t = theirs.current;
    return {
      phone: a.phone || undefined, address: a.address.trim(), city: cities.includes(a.city) ? a.city : undefined, about: t.about, businessType: t.businessType, companyName: t.company, tin: t.tin, instagramHandle: t.instagram, specialtyIds: a.kinds, spokenLanguages: a.langs, profileFile: face, coverFile: null,
      projTitle: withWork ? a.title.trim() || `${first} in ${where}` : '', projYear: year, projDescription: withWork ? `${a.title.trim() || `${first} in ${where}`}, ${year}.` : '', projFile: work,
      // Their own answer in a sentence: what, where and since when.
      expPosition: since ? set.experienceRoles[0] ?? 'Photographer' : '', expCompany: since ? 'My own studio' : '', expLocation: since ? a.city || '' : '', expStartDate: since ? `${since}-01` : '', expEndDate: '', expDescription: since ? `Taking photos for clients since ${since}: ${inWords(names)}, based in ${where}.` : '',
      pkgCurrencyId: money, packages: drafts.map((k) => ({ tier: k.name, price: k.price, duration: k.duration, photos: k.photos, videos: k.videos, delivery: k.delivery, description: k.description, features: [], serviceType: k.serviceType })),
    };
  }, [a, names, ideas, face, work, cities, money, drafts]);

  const enter = useCallback(async () => {
    if (!ensureSession) return { success: true } as { success: boolean; error?: string };
    session.current ??= ensureSession();
    const r = await session.current.catch((e: unknown) => ({ success: false, error: e instanceof Error ? e.message : '' }));
    if (!r.success) session.current = null;
    return r;
  }, [ensureSession]);
  const latest = useRef({ payload, who: { firstName, lastName, phone: a.phone } });
  latest.current = { payload, who: { firstName, lastName, phone: a.phone } };
  /** Saves behind the questions. A second save waits for the first, because a piece of work or a year must never be written twice. */
  const save = useCallback(async () => {
    if (!serverSync || over.current) return;
    if (flying.current) await flying.current;
    const run = (async () => {
      const s = await enter();
      if (!s.success) { setBad('out'); return; }
      setSaving('saving');
      try {
        const r = await syncPhotographerProfile(latest.current.payload(), latest.current.who, sync.current);
        sync.current = r.state; setHas((was) => ({ ...r.presence, project: r.presence.project && (was.project || !!r.state.uploadedProjFile) })); setSaving('saved'); setBad((b) => (b === 'net' || b === 'out' ? '' : b));
      } catch (e) { const st = (e as { status?: number }).status; setSaving(''); setBad(st === 401 || st === 403 ? 'out' : 'net'); }
    })();
    flying.current = run.finally(() => { flying.current = null; });
    await flying.current;
  }, [serverSync, enter]);
  // A moment after the last answer, and whenever a question is left.
  useEffect(() => { if (!isOpen || !ready || sent) return; const t = setTimeout(() => void save(), 1500); return () => clearTimeout(t); }, [isOpen, ready, sent, a, face, work, drafts, save]);

  const go = useCallback((s: Step) => { setBad(''); setStep(s); }, []);
  const at = steps.indexOf(step), next = useCallback(() => { const open2 = steps.slice(at + 1); setBad(''); setStep(open2[0] ?? 'send'); }, [steps, at]);
  const need = (s: Step): Bad | '' => (s === 'kinds' && !a.kinds.length ? 'kinds' : s === 'place' && !a.address.trim() ? 'place' : s === 'langs' && !a.langs.length ? 'langs' : s === 'contact' && a.phone.length < 8 ? 'phone' : s === 'face' && !faceUrl ? 'face' : '');
  const on = () => { const w = need(step); if (w) { setBad(w); return false; } next(); return true; };
  const picture = (f: File | undefined, what: 'face' | 'work'): boolean => {
    if (!f) return false;
    if (!f.type.startsWith('image/') && !/\.(heic|heif|jpe?g|png|webp)$/i.test(f.name)) { setBad('image'); return false; }
    if (f.size > MAX) { setBad('big'); return false; }
    setBad(''); const url = URL.createObjectURL(f);
    if (what === 'face') { setFace(f); setFaceUrl(url); } else { setWork(f); setWorkUrl(url); }
    return true;
  };
  /** The list that was read becomes packages: first sorted by the photographer, then taken over with the currency it names. */
  const usePrices = () => {
    if (list.step === 2 && list.drafts.length) {
      const fit = fitPackagesToTiers(list.drafts), cur = currencies.find((x) => x.id === fit.currencyId) ?? currencies.find((x) => fit.currencyCode && x.code?.toUpperCase() === fit.currencyCode);
      if (cur?.id || fit.currencyId) setMoney(cur?.id ?? fit.currencyId!);
      setList((l) => ({ ...l, step: 3 })); return;
    }
    if (drafts.length && !money) { setBad('price'); return; }
    next();
  };
  const send = async () => {
    if (sending) return;
    if (open.length) { go(open[0]); return; }
    setSending(true); setBad('');
    try {
      const s = await enter();
      if (!s.success) { setBad('out'); return; }
      await save();
      await onFinalize({ ...latest.current.payload(), profileFile: sync.current.uploadedProfileFile === face ? null : face, existing: { profilePhoto: has.profilePhoto || !!sync.current.uploadedProfileFile, coverPhoto: has.coverPhoto, project: sync.current.created.project || has.project, workExp: sync.current.created.workExp || has.workExp, pkg: sync.current.created.pkg || has.pkg } });
      over.current = true; try { localStorage.removeItem(key); } catch { /* it is done */ }
      setSent(true);
    } catch { setBad('send'); } finally { setSending(false); }
  };
  return { a, put, names, kinds, cities, areas: workingAreaOptions(cities.includes(a.city) ? a.city : ''), place, faceUrl, workUrl, picture, list, setList, drafts, packs, usePrices, enter, step, steps, at, go, on, next, open, light, answered, bad, setBad, load, saving, save, ready, back, sending, sent, send, asked };
}
export type Studio = ReturnType<typeof useStudio>;
