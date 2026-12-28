'use client';

import React, { useState, useEffect, useMemo, useReducer, useRef, useCallback } from 'react';
import PriceListImport from './PriceListImport';
import Window, { Choices } from '@/app/booking/parts';
import { inPen } from '@/app/user/photographers/roster';
import { useWizardCopy, type WizardCopy } from '@/app/sign/wizardCopy';
import './sizes.css';
import '../styles/base.css';
import '../styles/metal.css';
import '../booking/booking.css';
import '../sign/wizard.css';
import { detectedPackages, fitPackagesToTiers, initialPriceListImportState, type PriceListDraft, type PriceListImportState } from '@/lib/photographer/ai-package-import';
import { getCurrencies, type Currency } from '@/lib/APIs/public';
import { apiClient } from '@/lib/api/client';
import { getProfileSummary } from '@/lib/APIs/photographers/update-profile/route';
import { syncPhotographerProfile, initialSyncState, type SyncState } from '@/lib/photographer/sync-profile';
import { shouldAutosave } from '@/lib/photographer/autosave';
import { parseSuggestions, setFor, workingAreaOptions, recentYears, type SuggestionsPayload } from '@/lib/photographer/suggestions';
import { SuggestSelect, SuggestText } from '@/app/components/onboarding/SuggestField';

// ─── Types ───

export interface OnboardingPayload {
  address: string;
  /** Optional. Username or profile link; used for Post My Event matching. */
  instagramHandle?: string;
  /** Base city from the shared list; used for Post My Event matching. */
  city?: string;
  about: string;
  businessType: 'Freelancer' | 'Registered Company';
  companyName: string;
  tin: string;
  specialtyIds: string[];
  spokenLanguages: string[];
  profileFile: File | null;
  coverFile: File | null;
  projTitle: string;
  projYear: number;
  projDescription: string;
  projFile: File | null;
  expPosition: string;
  expCompany: string;
  expLocation: string;
  expStartDate: string;
  expEndDate: string;
  expDescription: string;
  pkgCurrencyId: string;
  packages: PackageEntry[];
  existing?: {
    profilePhoto: boolean;
    coverPhoto: boolean;
    project: boolean;
    workExp: boolean;
    pkg: boolean;
  };
}

export type PackageTier = 'Silver' | 'Gold' | 'Diamond';

export interface PackageEntry {
  /** The package's name as the dashboard names it: Diamond, Gold, Silver, Premium, Basic, "Tier 6"... */
  tier: string;
  price: number;
  duration: number;
  photos: number;
  videos: number;
  delivery: number;
  description: string;
  features: { featureName: string; isIncluded: boolean; displayOrder: number }[];
  serviceType?: 'OUTDOOR' | 'STUDIO';
}

interface PhotographerOnboardingProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
  onFinalize: (payload: OnboardingPayload) => Promise<void>;
  firstName: string;
  lastName: string;
  phone: string;
  /** The name clients see, when it is not the first and last name. */
  publicName?: string;
  prefillFromServer?: boolean;
  serverSync?: boolean;
  ensureSession?: () => Promise<{ success: boolean; error?: string }>;
}

interface OnboardingState {
  currentSlide: number;
  isSubmitting: boolean;
}

type OnboardingAction =
  | { type: 'SET_SLIDE'; slide: number }
  | { type: 'SET_SUBMITTING'; value: boolean }
  | { type: 'RESET' };

const initialState: OnboardingState = { currentSlide: 0, isSubmitting: false };

function reducer(state: OnboardingState, action: OnboardingAction): OnboardingState {
  switch (action.type) {
    case 'SET_SLIDE': return { ...state, currentSlide: action.slide, isSubmitting: false };
    case 'SET_SUBMITTING': return { ...state, isSubmitting: action.value };
    case 'RESET': return initialState;
    default: return state;
  }
}

/** A place for a photo: press it, or drop one on it. */
function Drop({ id, label, note, preview, wrong, onFile, c, wide }: { id: string; label: string; note?: string; preview: string; wrong?: string; onFile: (f: File) => void; c: WizardCopy; wide?: boolean }) {
  const input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false);
  return (
    <div className="wz-field">
      <b>{label}</b>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
      <button id={id} type="button" className="wz-drop ck-keep-radius" data-wide={wide || undefined} data-over={over || undefined} data-full={preview ? '' : undefined} aria-invalid={wrong ? true : undefined} aria-describedby={wrong ? `${id}-err` : undefined} aria-label={`${label}: ${preview ? c.change : c.drop}`}
        onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview ? <><img key={preview} src={preview} alt="" /><span className="wz-change">{c.change}</span></> : <span>{c.drop}</span>}
      </button>
      {note && <p>{note}</p>}{wrong && <p id={`${id}-err`} role="alert" className="wz-wrong">{wrong}</p>}
    </div>
  );
}

// ─── Component ───

const PhotographerOnboarding: React.FC<PhotographerOnboardingProps> = ({
  isOpen, onClose, onComplete, onFinalize, firstName, lastName, phone, publicName,
  prefillFromServer = false, serverSync = false, ensureSession,
}) => {
  const c = useWizardCopy();
  const [state, dispatch] = useReducer(reducer, initialState);

  const draftStorageKey =
    'connekyt:onb-draft:v1:' + (phone ? phone.replace(/\D/g, '') || 'default' : 'default');
  const draftHydratedRef = useRef(false);
  const draftFinalizedRef = useRef(false);

  const [prefillLoading, setPrefillLoading] = useState(prefillFromServer);
  const [serverHas, setServerHas] = useState({
    profilePhoto: false, coverPhoto: false, project: false, workExp: false, pkg: false,
  });

  const syncStateRef = useRef<SyncState>(initialSyncState());
  const sessionPromiseRef = useRef<Promise<{ success: boolean; error?: string }> | null>(null);
  const syncInFlightRef = useRef(false);

  /** Which reference-data list failed to load, if any (CONN-ONB-6). */
  const [refDataError, setRefDataError] = useState<'categories' | 'currencies' | 'both' | null>(null);

  /**
   * Whether the background save to the server is working (CONN-ONB-3).
   *
   * runServerSync used to swallow everything: an early `return` when the
   * session could not be established, and a bare `catch` for every other
   * failure. There was no indicator of any kind in this component, so a user
   * whose token had expired or whose network was down filled in a seven-step
   * wizard while nothing persisted, and the UI looked exactly like success.
   *
   * That failure has already happened in production. The comment on the signup
   * token in AuthController records it: every photographer save 401'd and the
   * whole wizard payload was dropped, leaving new profiles stuck far under 100%
   * with "nothing to finish" in the dashboard. The token was added; the silence
   * that made it invisible was not.
   *
   * 'auth' and 'network' are kept apart because the remedies differ: one needs
   * signing in again, the other just needs retrying.
   */
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [syncErrorKind, setSyncErrorKind] = useState<'auth' | 'network' | null>(null);

  const [address, setAddress] = useState('');
  const [instagram, setInstagram] = useState('');
  const [baseCity, setBaseCity] = useState('');
  const [cityOptions, setCityOptions] = useState<string[]>([]);
  const [showIgWhy, setShowIgWhy] = useState(false);
  useEffect(() => {
    // The client has already unwrapped the envelope, so the cities sit at data.cities. An older read of
    // data.data.cities was always empty, which left this list blank and skipped the required-city check.
    apiClient.get<{ cities?: { name: string }[]; data?: { cities?: { name: string }[] } }>('/api/remote/public/hybrid/options')
      .then((r) => { const list = r.success ? (r.data?.cities ?? r.data?.data?.cities) : undefined; if (list) setCityOptions(list.map((c) => c.name)); })
      .catch(() => { /* the field stays empty; it is optional */ });
  }, []);
  const [about, setAbout] = useState('');
  const [businessType, setBusinessType] = useState<'Freelancer' | 'Registered Company'>('Freelancer');
  const [companyName, setCompanyName] = useState('');
  const [tin, setTin] = useState('');
  const [selectedSpecialtyIds, setSelectedSpecialtyIds] = useState<string[]>([]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [slideError, setSlideError] = useState('');
  // An error tied to one field: shown under it, announced, and the field takes focus. slideError stays for
  // problems that belong to no field (a failed save, a missing price list).
  const [fieldError, setFieldError] = useState<{ id: string; message: string } | null>(null);
  const invalid = (id: string, message: string) => {
    setSlideError('');
    setFieldError({ id, message });
    window.setTimeout(() => document.getElementById(id)?.focus(), 0);
  };
  const errAttrs = (id: string) => (fieldError?.id === id ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-err` } : {});
  const fieldMsg = (id: string) => (fieldError?.id === id
    ? <p id={`${id}-err`} role="alert" className="wz-wrong">{c.say(fieldError.message)}</p>
    : null);

  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [suggestionsPayload, setSuggestionsPayload] = useState<SuggestionsPayload | null>(null);
  const lastAuto = useRef<Record<string, string>>({});
  const [currencies, setCurrenciesList] = useState<Currency[]>([]);

  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [profilePreview, setProfilePreview] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState('');

  const [projTitle, setProjTitle] = useState('');
  const [projYear, setProjYear] = useState<string>(String(new Date().getFullYear()));
  const [projDescription, setProjDescription] = useState('');
  const [projFile, setProjFile] = useState<File | null>(null);
  const [projPreview, setProjPreview] = useState('');

  const [expPosition, setExpPosition] = useState('');
  const [expCompany, setExpCompany] = useState('');
  const [expLocation, setExpLocation] = useState('');
  const [expStartDate, setExpStartDate] = useState('');
  const [expEndDate, setExpEndDate] = useState('');
  const [expIsCurrent, setExpIsCurrent] = useState(false);
  const [expDescription, setExpDescription] = useState('');

  // Packages come only from the photographer's price list: the AI reads it, they organize and review,
  // and exactly the priced packages it found are saved. No tier is required and none is typed by hand.
  const [pkgCurrencyId, setPkgCurrencyId] = useState('');
  const [priceListImport, setPriceListImport] = useState<PriceListImportState>(() => initialPriceListImportState('OUTDOOR'));
  // Packages already on the server (a photographer finishing an existing profile): kept unless replaced.
  const [savedPackageCount, setSavedPackageCount] = useState(0);
  const reviewedPackages = useMemo(
    () => (priceListImport.step === 3 ? detectedPackages(priceListImport.drafts) : []),
    [priceListImport.step, priceListImport.drafts],
  );

  /**
   * Reference data for the specialty and currency selectors (CONN-ONB-6).
   *
   * Both used to end in `.catch(() => {})`. If either request failed the user
   * reached a step with an EMPTY selector, no message and no way to retry -
   * indistinguishable from "there are no options", part-way through onboarding.
   * A failure is now recorded so the step can say so and offer a retry.
   */
  const loadReferenceData = useCallback(() => {
    setRefDataError(null);
    const cats = apiClient
      .get<{ data: { id: string; name: string }[] }>('/api/remote/photographer-categories', { skipAuth: true, retries: 2 })
      .then(r => {
        if (r.success && r.data) {
          const raw = r.data as unknown as Record<string, unknown>;
          const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data as { id: string; name: string }[] : [];
          setCategories(list);
          return true;
        }
        return false;
      })
      .catch(() => false);

    // Suggested wording is a convenience: if it fails the fields are plain typing, so it is not an error.
    apiClient
      .get<unknown>('/api/remote/photographer-categories/suggestions', { skipAuth: true, retries: 2 })
      .then(r => { if (r.success) setSuggestionsPayload(parseSuggestions(r.data)); })
      .catch(() => {});

    const curr = getCurrencies()
      .then(r => {
        if (r.success && Array.isArray(r.data)) {
          const list = r.data;
          setCurrenciesList(list);
          const fallbackId = (list.find(c => c.code === 'RWF') || list[0])?.id;
          if (fallbackId) setPkgCurrencyId(prev => prev || fallbackId);
          return true;
        }
        return false;
      })
      .catch(() => false);

    void Promise.all([cats, curr]).then(([okCats, okCurr]) => {
      if (okCats && okCurr) return;
      setRefDataError(
        !okCats && !okCurr ? 'both'
          : !okCats ? 'categories'
          : 'currencies',
      );
    });
  }, []);

  useEffect(() => { loadReferenceData(); }, [loadReferenceData]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftStorageKey);
      if (raw) {
        const d = JSON.parse(raw) as Record<string, unknown>;
        const s = (k: string) => (typeof d[k] === 'string' ? (d[k] as string) : undefined);

        if (s('address') !== undefined) setAddress(d.address as string);
        if (s('instagram') !== undefined) setInstagram(d.instagram as string);
        if (s('baseCity') !== undefined) setBaseCity(d.baseCity as string);
        if (s('about') !== undefined) setAbout(d.about as string);
        if (d.businessType === 'Freelancer' || d.businessType === 'Registered Company')
          setBusinessType(d.businessType);
        if (s('companyName') !== undefined) setCompanyName(d.companyName as string);
        if (s('tin') !== undefined) setTin(d.tin as string);
        if (Array.isArray(d.selectedSpecialtyIds))
          setSelectedSpecialtyIds((d.selectedSpecialtyIds as unknown[]).filter(x => typeof x === 'string') as string[]);
        if (Array.isArray(d.selectedLanguages))
          setSelectedLanguages((d.selectedLanguages as unknown[]).filter(x => typeof x === 'string') as string[]);

        if (s('projTitle') !== undefined) setProjTitle(d.projTitle as string);
        if (s('projYear') !== undefined) setProjYear(d.projYear as string);
        if (s('projDescription') !== undefined) setProjDescription(d.projDescription as string);

        if (s('expPosition') !== undefined) setExpPosition(d.expPosition as string);
        if (s('expCompany') !== undefined) setExpCompany(d.expCompany as string);
        if (s('expLocation') !== undefined) setExpLocation(d.expLocation as string);
        if (s('expStartDate') !== undefined) setExpStartDate(d.expStartDate as string);
        if (s('expEndDate') !== undefined) setExpEndDate(d.expEndDate as string);
        if (typeof d.expIsCurrent === 'boolean') setExpIsCurrent(d.expIsCurrent);
        if (s('expDescription') !== undefined) setExpDescription(d.expDescription as string);

        if (s('pkgCurrencyId') !== undefined) setPkgCurrencyId(d.pkgCurrencyId as string);
        // The organized packages survive a reload (the uploaded files cannot): back on the Review step.
        if (Array.isArray(d.importDrafts) && d.importDrafts.length > 0) {
          const drafts = (d.importDrafts as PriceListDraft[]).filter(x => x && typeof x.tempId === 'string');
          if (drafts.length > 0) setPriceListImport(prev => ({ ...prev, drafts, step: d.importStep === 3 ? 3 : 2 }));
        }

        // Which of the texts were our suggestions, so that they still follow the specialties after a reload.
        if (d.auto && typeof d.auto === 'object') lastAuto.current = d.auto as Record<string, string>;

        const savedSlide = typeof d.currentSlide === 'number' ? d.currentSlide : 0;
        const restoredSlide = Math.max(0, Math.min(savedSlide, 2));
        if (restoredSlide > 0) dispatch({ type: 'SET_SLIDE', slide: restoredSlide });
      }
    } catch {
      // Corrupt / unavailable storage - start fresh.
    }
    draftHydratedRef.current = true;
  }, [draftStorageKey]);

  useEffect(() => {
    if (!draftHydratedRef.current || draftFinalizedRef.current) return;
    const t = setTimeout(() => {
      try {
        window.localStorage.setItem(draftStorageKey, JSON.stringify({
          address, about, businessType, companyName, tin, instagram, baseCity,
          selectedSpecialtyIds, selectedLanguages,
          projTitle, projYear, projDescription,
          expPosition, expCompany, expLocation, expStartDate, expEndDate,
          expIsCurrent, expDescription,
          pkgCurrencyId,
          importDrafts: priceListImport.drafts, importStep: priceListImport.step,
          currentSlide: state.currentSlide,
          auto: lastAuto.current,
        }));
      } catch {
        // Quota / private-mode - best-effort.
      }
    }, 400);
    return () => clearTimeout(t);
  }, [
    draftStorageKey, address, about, businessType, companyName, tin, instagram, baseCity,
    selectedSpecialtyIds, selectedLanguages, projTitle, projYear, projDescription,
    expPosition, expCompany, expLocation, expStartDate, expEndDate,
    expIsCurrent, expDescription, pkgCurrencyId, priceListImport.drafts, priceListImport.step,
    state.currentSlide,
  ]);

  useEffect(() => {
    if (!prefillFromServer) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await getProfileSummary();
        const p = res.success ? res.data?.data : undefined;
        if (cancelled || !p) return;

        if (p.address) setAddress(p.address);
        const pp = p as unknown as { instagramHandle?: string; city?: string };
        if (pp.instagramHandle) setInstagram(`@${pp.instagramHandle}`);
        if (pp.city) setBaseCity(pp.city);
        if (p.businessType === 'Registered Company') {
          setBusinessType('Registered Company');
          if (p.organizationName) setCompanyName(p.organizationName);
          if (p.taxId) setTin(p.taxId);
        } else if (p.businessType === 'Freelancer') {
          setBusinessType('Freelancer');
        }
        if (Array.isArray(p.specialties) && p.specialties.length > 0) {
          setSelectedSpecialtyIds(p.specialties.map(s => s.id).filter(Boolean));
        }
        const langsFromServer = (p as { spokenLanguages?: string[] }).spokenLanguages;
        if (Array.isArray(langsFromServer) && langsFromServer.length > 0) {
          setSelectedLanguages(langsFromServer);
        }

        const proj = p.projects?.[0];
        if (proj) {
          if (proj.title) setProjTitle(proj.title);
          if (proj.year) setProjYear(String(proj.year));
          if (proj.description) setProjDescription(proj.description);
          if (proj.projectImage) setProjPreview(proj.projectImage);
        }

        const exp = p.workExperiences?.[0];
        if (exp) {
          if (exp.position) setExpPosition(exp.position);
          if (exp.company) setExpCompany(exp.company);
          if (exp.location) setExpLocation(exp.location);
          if (exp.startDate) setExpStartDate(exp.startDate);
          if (exp.endDate) setExpEndDate(exp.endDate);
          setExpIsCurrent(!exp.endDate);
          if (exp.description) setExpDescription(exp.description);
        }

        if (Array.isArray(p.packages) && p.packages.length > 0) {
          setSavedPackageCount(p.packages.length);
          const cid = p.packages.find(pk => pk.currencyId)?.currencyId;
          if (cid) setPkgCurrencyId(cid);
        }

        if (p.profilePicture) setProfilePreview(p.profilePicture);
        if (p.coverPicture) setCoverPreview(p.coverPicture);

        setServerHas({
          profilePhoto: !!p.profilePicture,
          coverPhoto: !!p.coverPicture,
          project: (p.projects?.length ?? 0) > 0,
          workExp: (p.workExperiences?.length ?? 0) > 0,
          pkg: (p.packages?.length ?? 0) > 0,
        });
      } catch {
        // Network hiccup - fall back to blank wizard.
      } finally {
        if (!cancelled) setPrefillLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [prefillFromServer]);

  // The message goes away as soon as the person changes anything or moves to another step.
  useEffect(() => { setFieldError(null); }, [
    state.currentSlide, address, baseCity, instagram, companyName, tin, businessType, selectedSpecialtyIds, selectedLanguages,
    profileFile, projTitle, projDescription, expPosition, expCompany, expDescription,
  ]);

  // Suggested wording for the specialties picked so far.
  const chosenNames = useMemo(
    // In the order the photographer picked them, so the first pick leads the suggestions.
    () => selectedSpecialtyIds.map(id => categories.find(c => c.id === id)?.name).filter((n): n is string => !!n),
    [categories, selectedSpecialtyIds],
  );
  const suggestionSet = useMemo(() => setFor(suggestionsPayload, chosenNames), [suggestionsPayload, chosenNames]);

  // Fill each field with the first suggestion while it is empty or still the
  // untouched earlier suggestion, so changing specialties refreshes the text
  // but never overwrites something the photographer wrote.
  useEffect(() => {
    const fill = (key: string, cur: string, set: (v: string) => void, first: string | undefined) => {
      if (!first) return;
      if (cur === '' || cur === lastAuto.current[key]) {
        if (cur !== first) set(first);
        lastAuto.current[key] = first;
      }
    };
    fill('about', about, setAbout, suggestionSet.about[0]);
    fill('projTitle', projTitle, setProjTitle, suggestionSet.projectTitles[0]);
    fill('projDescription', projDescription, setProjDescription, suggestionSet.projectDescriptions[0]);
    fill('expPosition', expPosition, setExpPosition, suggestionSet.experienceRoles[0]);
    fill('expDescription', expDescription, setExpDescription, suggestionSet.experienceDescriptions[0]);
    fill('expCompany', expCompany, setExpCompany, suggestionsPayload?.experienceCompanies[0]);
    fill('expLocation', expLocation, setExpLocation, baseCity || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestionSet, suggestionsPayload, baseCity]);

  // The working area follows the chosen city until the photographer picks their own.
  const pickCity = (city: string) => {
    setBaseCity(city);
    const stillAuto = address === '' || address === lastAuto.current.address;
    if (stillAuto && city) {
      const next = workingAreaOptions(city)[0];
      setAddress(next);
      lastAuto.current.address = next;
    }
  };

  // ─── SLIDE 0 ───
  const handleLocationNext = () => {
    if (!baseCity && cityOptions.length > 0) { invalid('onb-city', 'Please choose the city you are based in'); return; }
    if (!address.trim()) { invalid('onb-address', 'Please choose where you work'); return; }
    const ig = instagram.trim().replace(/^@/, '');
    if (ig && !/^(https?:\/\/)?(www\.)?(instagram\.com\/)?[A-Za-z0-9._]{1,30}\/?(\?.*)?$/.test(ig)) {
      invalid('onb-instagram', 'That Instagram doesn\u2019t look right. Use @yourname or instagram.com/yourname, or leave it empty.');
      return;
    }
    if (businessType === 'Registered Company') {
      if (!companyName.trim()) { invalid('onb-company', 'Please enter your company name'); return; }
      if (!tin.trim()) { invalid('onb-tin', 'Please enter your TIN number'); return; }
    }
    setSlideError('');
    goToSlide(1);
  };

  /**
   * Moves to a slide and saves what was just filled in right away. The 5 second autosave only runs
   * after the person has stopped, so someone who fills a step and leaves (the common drop off) used
   * to lose it. The slide changes at once; the save runs behind it and never blocks Continue.
   */
  const goToSlide = (slide: number) => {
    dispatch({ type: 'SET_SLIDE', slide });
    if (shouldAutosave({ serverSync, isOpen, finalized: draftFinalizedRef.current, currentSlide: state.currentSlide })) {
      void runServerSync(false);
    }
  };

  // ─── SLIDE 1 ───
  const handleSpecialtiesNext = () => {
    if (selectedSpecialtyIds.length < 2) { invalid('onb-specialties', 'Please select at least two specialties'); return; }
    if (selectedLanguages.length === 0) { invalid('onb-languages', 'Please select at least one spoken language'); return; }
    setSlideError('');
    goToSlide(2);
  };

  // ─── SLIDE 2 ───
  const handleFileSelect = (file: File, type: 'profile' | 'cover' | 'project') => {
    if (!file.type.startsWith('image/')) { setSlideError('Please select an image file'); return; }
    setSlideError('');
    const preview = URL.createObjectURL(file);
    if (type === 'profile') { setProfileFile(file); setProfilePreview(preview); }
    else if (type === 'cover') { setCoverFile(file); setCoverPreview(preview); }
    else { setProjFile(file); setProjPreview(preview); }
  };

  const handlePhotosNext = () => {
    if (!profileFile && !serverHas.profilePhoto) {
      invalid('onb-profile-photo', 'Please upload a profile photo'); return;
    }
    setSlideError('');
    goToSlide(3);
  };

  // ─── SLIDE 3 ───
  const handleProjectNext = () => {
    if (!projTitle.trim()) { invalid('onb-proj-title', 'Please choose or enter a project title'); return; }
    if (!projDescription.trim() || projDescription.trim().length < 10) {
      invalid('onb-proj-desc', 'Please write a short description of the project');
      return;
    }
    setSlideError('');
    goToSlide(4);
  };

  // ─── SLIDE 4 ───
  const handleExperienceNext = () => {
    if (!expPosition.trim()) { invalid('onb-exp-position', 'Please choose or enter your role'); return; }
    if (!expCompany.trim()) { invalid('onb-exp-company', 'Please choose or enter the company or studio'); return; }
    if (expDescription.trim().length < 50) {
      invalid('onb-exp-desc', 'Please write at least a short paragraph (50+ characters) about this role');
      return;
    }
    setSlideError('');
    goToSlide(5);
  };

  // ─── Payload builder ───
  const buildPayload = (): OnboardingPayload => {
    const packages: PackageEntry[] = reviewedPackages.map(pk => ({
      tier: pk.name,
      price: pk.price,
      duration: pk.duration,
      photos: pk.photos,
      videos: pk.videos,
      delivery: pk.delivery,
      description: pk.description,
      features: [],
      serviceType: pk.serviceType,
    }));
    return {
      address: address.trim(),
      instagramHandle: instagram.trim() || undefined,
      city: baseCity || undefined,
      about: about.trim(),
      businessType,
      companyName: companyName.trim(),
      tin: tin.trim(),
      specialtyIds: selectedSpecialtyIds,
      spokenLanguages: selectedLanguages,
      profileFile,
      coverFile,
      projTitle: projTitle.trim(),
      projYear: parseInt(projYear, 10) || new Date().getFullYear(),
      projDescription: projDescription.trim(),
      projFile,
      expPosition: expPosition.trim(),
      expCompany: expCompany.trim(),
      expLocation: expLocation.trim(),
      expStartDate: expStartDate.trim(),
      expEndDate: expIsCurrent ? '' : expEndDate.trim(),
      expDescription: expDescription.trim(),
      pkgCurrencyId,
      packages,
    };
  };

  const who = { firstName, lastName, phone };

  const ensureSessionOnce = async (): Promise<{ success: boolean; error?: string }> => {
    if (!ensureSession) return { success: true };
    if (!sessionPromiseRef.current) sessionPromiseRef.current = ensureSession();
    try {
      const r = await sessionPromiseRef.current;
      if (!r || !r.success) sessionPromiseRef.current = null;
      return r;
    } catch (e) {
      sessionPromiseRef.current = null;
      return { success: false, error: e instanceof Error ? e.message : 'Could not start your session.' };
    }
  };

  const presenceFromRef = () => ({
    profilePhoto: !!syncStateRef.current.uploadedProfileFile || serverHas.profilePhoto,
    coverPhoto: !!syncStateRef.current.uploadedCoverFile || serverHas.coverPhoto,
    project: syncStateRef.current.created.project || serverHas.project,
    workExp: syncStateRef.current.created.workExp || serverHas.workExp,
    pkg: syncStateRef.current.created.pkg || serverHas.pkg,
  });

  const runServerSync = async (flush = false): Promise<void> => {
    if (!serverSync || draftFinalizedRef.current) return;
    const sess = await ensureSessionOnce();
    if (!sess.success) {
      // Was a bare `return`. This is the exact path that dropped a whole
      // wizard's worth of input in production without telling anyone.
      setSyncStatus('error');
      setSyncErrorKind('auth');
      return;
    }
    if (syncInFlightRef.current) {
      if (!flush) return;
      let waited = 0;
      while (syncInFlightRef.current && waited < 12000) {
        await new Promise(r => setTimeout(r, 200)); waited += 200;
      }
      if (syncInFlightRef.current) return;
    }
    syncInFlightRef.current = true;
    setSyncStatus('saving');
    try {
      const { state: nextState, presence } = await syncPhotographerProfile(
        buildPayload(), who, syncStateRef.current
      );
      syncStateRef.current = nextState;
      setServerHas(presence);
      setSyncStatus('saved');
      setSyncErrorKind(null);
    } catch (err) {
      // Still never throws - a background save must not break typing - but it
      // is no longer silent. A 401 here means the session died mid-wizard and
      // re-authenticating is the only fix; anything else is worth a retry.
      const status = (err as { status?: number } | null)?.status;
      setSyncStatus('error');
      setSyncErrorKind(status === 401 || status === 403 ? 'auth' : 'network');
    } finally {
      syncInFlightRef.current = false;
    }
  };

  useEffect(() => {
    if (!shouldAutosave({ serverSync, isOpen, finalized: draftFinalizedRef.current, currentSlide: state.currentSlide })) return;
    const t = setTimeout(() => { void runServerSync(false); }, 5000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    serverSync, isOpen, address, about, businessType, companyName, tin,
    selectedSpecialtyIds, profileFile, coverFile, projTitle, projYear,
    projDescription, projFile, expPosition, expCompany, expLocation,
    expStartDate, expEndDate, expIsCurrent, expDescription,
    pkgCurrencyId, reviewedPackages, state.currentSlide,
  ]);

  // ─── SLIDE 5: Packages, from the price list only ───
  /**
   * The one button of the packages step. On Organize it opens Review; on Review (or with nothing
   * uploaded) it submits the profile with exactly the packages detected. None is required: a
   * photographer whose document has no prices, or who uploads nothing, adds packages later from the
   * dashboard.
   */
  const handlePackagesContinue = async () => {
    const imp = priceListImport;
    if (imp.step === 1 && imp.files.length > 0) {
      setSlideError('Press Scan & Organize Packages to read your price list first.');
      return;
    }
    if (imp.step === 2 && imp.drafts.length > 0) {
      const fitted = fitPackagesToTiers(imp.drafts);
      const currency = currencies.find(c => fitted.currencyId && c.id === fitted.currencyId)
        || currencies.find(c => fitted.currencyCode && c.code?.toUpperCase() === fitted.currencyCode);
      const currencyId = currency?.id || fitted.currencyId;
      if (currencyId) setPkgCurrencyId(currencyId);
      setPriceListImport(prev => ({ ...prev, step: 3 }));
      setSlideError('');
      return;
    }
    if (reviewedPackages.length > 0 && !pkgCurrencyId) {
      setSlideError('We could not tell which currency your prices are in. Upload a price list that shows it.');
      return;
    }
    if (!profileFile && !serverHas.profilePhoto) {
      setSlideError('Profile photo is missing - go back to the Photos step');
      return;
    }
    await handleFinalSubmit();
  };

  const handleFinalSubmit = async () => {
    setSlideError('');
    dispatch({ type: 'SET_SUBMITTING', value: true });
    try {
      if (serverSync) {
        const sess = await ensureSessionOnce();
        if (!sess.success) {
          throw new Error(sess.error || 'Could not start your session. Please try again.');
        }
        await runServerSync(true);
      }

      const payload: OnboardingPayload = {
        ...buildPayload(),
        existing: (serverSync || prefillFromServer) ? presenceFromRef() : undefined,
      };

      await onFinalize(payload);
      draftFinalizedRef.current = true;
      try { window.localStorage.removeItem(draftStorageKey); } catch { /* ignore */ }
      dispatch({ type: 'SET_SLIDE', slide: 7 });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not finalise your profile. Please try again.';
      setSlideError(msg);
      dispatch({ type: 'SET_SUBMITTING', value: false });
    }
  };

  if (!isOpen) return null;

  if (prefillFromServer && prefillLoading) return <div className="ln bk bk-hold" role="status"><p>{c.loading}</p></div>;

  const at = state.currentSlide, done = at === 7, step = Math.min(at + 1, 6), say = (id: string) => (fieldError?.id === id ? c.say(fieldError.message) : undefined);
  const imp = priceListImport.step, nothingYet = imp === 1 && priceListImport.files.length === 0;
  const name = inPen((publicName || `${firstName} ${lastName}`).trim()), kinds = chosenNames.slice(0, 3).map(c.kind).join(', '), prints = [projPreview, coverPreview].filter(Boolean);
  const go = [handleLocationNext, handleSpecialtiesNext, handlePhotosNext, handleProjectNext, handleExperienceNext, () => { void handlePackagesContinue(); }][Math.min(at, 5)];
  const goLabel = state.isSubmitting ? c.sending : at < 5 ? c.next : imp === 2 ? c.sort : imp === 3 && reviewedPackages.length > 0 ? c.sendWith(reviewedPackages.length) : savedPackageCount > 0 ? c.send : c.sendWithout;

  // Beside the questions stands the card clients will meet in the directory, and it fills up with every answer.
  const side = (
    <div className="wz-side">
      <p>{c.card}</p>
      <div className="wz-card">
        <div className="wz-face" data-empty={profilePreview ? undefined : ''}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {profilePreview ? <img key={profilePreview} src={profilePreview} alt="" /> : <span>{c.cardEmpty}</span>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="wz-prints">{prints.map((x) => <img key={x} src={x} alt="" />)}</span>
        </div>
        <p className="wz-name" key={name}>{name || c.cardName}</p>
        <p><span key={baseCity} data-empty={baseCity ? undefined : ''}>{baseCity || c.cardCity}</span></p>
        <p><span key={kinds} data-empty={kinds ? undefined : ''}>{kinds || c.cardKinds}</span></p>
      </div>
    </div>
  );
  // eslint-disable-next-line @next/next/no-img-element
  const band = <>{profilePreview && <img src={profilePreview} alt="" />}<span><b>{name || c.cardName}</b>{[baseCity, kinds].filter(Boolean).join(' · ')}</span></>;
  const win = { label: c.label, side, band, c, onClose, busy: state.isSubmitting, turn: String(at), error: slideError, onErrorSeen: () => setSlideError('') };

  if (done) {
    return (
      <Window {...win} title={c.done} line={c.doneLine} foot={<><p /><button type="button" className="ln-btn ln-btn-pink" onClick={onComplete}>{c.go}</button></>}>
        <p className="bk-tip">{reviewedPackages.length > 0 ? c.donePacks(reviewedPackages.length) : savedPackageCount > 0 ? c.donePacks(savedPackageCount) : c.doneNoPacks}</p>
      </Window>
    );
  }

  return (
    <Window {...win} step={step} steps={c.steps} back={at > 0 ? () => dispatch({ type: 'SET_SLIDE', slide: at - 1 }) : undefined}
      title={[c.hello(inPen(firstName)), c.style, c.photos, c.project, c.exp, c.packs][at]} line={[c.helloLine, undefined, c.photosLine, c.projectLine, undefined, c.packsLine][at]}
      foot={<><p>{syncStatus === 'saving' ? <small role="status">{c.saving}</small> : syncStatus === 'saved' ? <small role="status">{c.saved}</small> : null}</p><button type="button" className="ln-btn ln-btn-pink" disabled={state.isSubmitting} onClick={go}>{goLabel}</button></>}>
      {/* Quiet while things work, impossible to miss when they do not: once a whole wizard was filled in and nothing of it was saved. */}
      {refDataError && <div className="wz-bad" role="alert">{c.noOptions}<button type="button" onClick={loadReferenceData}>{c.reload}</button></div>}
      {syncStatus === 'error' && <div className="wz-bad" role="alert">{syncErrorKind === 'auth' ? c.expired : c.notSaved}<button type="button" onClick={() => { void runServerSync(true); }}>{c.retry}</button></div>}

      {at === 0 && (
        <div className="wz-form">
          <div className="bk-two">
            <div className="wz-field"><label htmlFor="onb-city">{c.city}</label><select id="onb-city" {...errAttrs('onb-city')} value={baseCity} onChange={(e) => pickCity(e.target.value)}><option value="">{c.cityPick}</option>{cityOptions.map((x) => <option key={x} value={x}>{x}</option>)}</select><p>{c.cityNote}</p>{fieldMsg('onb-city')}</div>
            <SuggestSelect id="onb-address" error={say('onb-address')} label={c.area} required value={address} onChange={setAddress} options={workingAreaOptions(baseCity)} placeholder={c.areaPick} typePlaceholder="Kigali, Rwanda" />
          </div>
          <div className="wz-field"><b>{c.work}</b><Choices name={c.work} value={businessType} onPick={setBusinessType} options={(['Freelancer', 'Registered Company'] as const).map((v) => ({ value: v, label: c.kinds[v], note: c.kindNotes[v] }))} /></div>
          {businessType === 'Registered Company' && (
            <div className="bk-two">
              <div className="wz-field"><label htmlFor="onb-company">{c.company}</label><input id="onb-company" {...errAttrs('onb-company')} data-cap="words" autoComplete="organization" type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Studio Kigali Ltd" />{fieldMsg('onb-company')}</div>
              <div className="wz-field"><label htmlFor="onb-tin">{c.tin}</label><input id="onb-tin" {...errAttrs('onb-tin')} inputMode="numeric" autoComplete="off" type="text" value={tin} onChange={(e) => setTin(e.target.value)} placeholder="123456789" />{fieldMsg('onb-tin')}</div>
            </div>
          )}
          <div className="wz-field"><label htmlFor="onb-instagram">{c.insta} <i>{c.optional}</i></label><input id="onb-instagram" {...errAttrs('onb-instagram')} autoComplete="off" type="text" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder={c.instaHint} autoCapitalize="none" spellCheck={false} />{fieldMsg('onb-instagram')}
            <button type="button" className="ln-text" onClick={() => setShowIgWhy((v) => !v)} aria-expanded={showIgWhy}>{c.instaWhy}</button>{showIgWhy && <p>{c.instaBecause}</p>}</div>
        </div>
      )}

      {at === 1 && (
        <div className="wz-form">
          <div className="wz-field"><p>{c.styleNote}</p>
            <div id="onb-specialties" className="ln-chips wz-big" role="group" aria-label={c.style} tabIndex={-1} {...errAttrs('onb-specialties')}>
              {categories.map((k) => { const n = selectedSpecialtyIds.indexOf(k.id); return <button key={k.id} type="button" className="ln-chip" aria-pressed={n >= 0} onClick={() => setSelectedSpecialtyIds((was) => (n >= 0 ? was.filter((x) => x !== k.id) : [...was, k.id]))}>{c.kind(k.name)}</button>; })}
              {!categories.length && !refDataError && <i className="bk-wait" style={{ width: '100%', height: 44 }} />}
            </div>{fieldMsg('onb-specialties')}</div>
          <div className="wz-field"><b>{c.langs}</b><p>{c.langsNote}</p>
            <div id="onb-languages" className="ln-chips" role="group" aria-label={c.langs} tabIndex={-1} {...errAttrs('onb-languages')}>{Object.entries(c.langNames).map(([code, label]) => <button key={code} type="button" className="ln-chip" aria-pressed={selectedLanguages.includes(code)} onClick={() => setSelectedLanguages((was) => (was.includes(code) ? was.filter((x) => x !== code) : [...was, code]))}>{label}</button>)}</div>{fieldMsg('onb-languages')}</div>
          <SuggestText label={c.about} optional value={about} onChange={setAbout} suggestions={suggestionSet.about} rows={4} placeholder={c.aboutHint} />
        </div>
      )}

      {at === 2 && <div className="wz-photos"><Drop id="onb-profile-photo" label={c.face} preview={profilePreview} wrong={say('onb-profile-photo')} onFile={(f) => handleFileSelect(f, 'profile')} c={c} /><Drop id="onb-cover-photo" label={`${c.cover}, ${c.optional}`} note={c.coverNote} preview={coverPreview} onFile={(f) => handleFileSelect(f, 'cover')} c={c} wide /></div>}

      {at === 3 && (
        <div className="wz-form">
          <div className="wz-title"><SuggestSelect id="onb-proj-title" error={say('onb-proj-title')} label={c.projTitle} required value={projTitle} onChange={setProjTitle} options={suggestionSet.projectTitles} placeholder={c.projPick} typePlaceholder={c.projHint} /><SuggestSelect label={c.year} required value={projYear} onChange={setProjYear} options={recentYears()} placeholder={c.yearPick} /></div>
          <SuggestText id="onb-proj-desc" error={say('onb-proj-desc')} label={c.projAbout} required value={projDescription} onChange={setProjDescription} suggestions={suggestionSet.projectDescriptions} rows={3} placeholder={c.projAboutHint} />
          <Drop id="onb-proj-photo" label={`${c.projPhoto}, ${c.optional}`} preview={projPreview} onFile={(f) => handleFileSelect(f, 'project')} c={c} wide />
        </div>
      )}

      {at === 4 && (
        <div className="wz-form">
          <div className="bk-two"><SuggestSelect id="onb-exp-position" error={say('onb-exp-position')} label={c.role} required value={expPosition} onChange={setExpPosition} options={suggestionSet.experienceRoles} placeholder={c.rolePick} typePlaceholder={c.roleHint} /><SuggestSelect id="onb-exp-company" error={say('onb-exp-company')} label={c.studio} required value={expCompany} onChange={setExpCompany} options={suggestionsPayload?.experienceCompanies ?? []} placeholder={c.studioPick} typePlaceholder={c.studioHint} /></div>
          <div className="wz-three"><SuggestSelect label={c.where} value={expLocation} onChange={setExpLocation} options={cityOptions} placeholder={c.cityPick} typePlaceholder="Kigali" />
            <div className="wz-field"><label htmlFor="onb-exp-from">{c.from}</label><input id="onb-exp-from" type="month" value={expStartDate} onChange={(e) => setExpStartDate(e.target.value)} /></div>
            <div className="wz-field"><label htmlFor="onb-exp-until">{c.until}</label><input id="onb-exp-until" type="month" value={expEndDate} disabled={expIsCurrent} onChange={(e) => setExpEndDate(e.target.value)} /></div></div>
          <label className="wz-tick"><input type="checkbox" checked={expIsCurrent} onChange={(e) => setExpIsCurrent(e.target.checked)} />{c.still}</label>
          <SuggestText id="onb-exp-desc" error={say('onb-exp-desc')} label={c.did} required value={expDescription} onChange={setExpDescription} suggestions={suggestionSet.experienceDescriptions} rows={4} placeholder={c.didHint} note={c.chars(expDescription.trim().length)} />
        </div>
      )}

      {at === 5 && (
        <div className="wz-form">
          {nothingYet && <p className="bk-tip">{savedPackageCount > 0 ? c.packsHave(savedPackageCount) : c.packsLater}</p>}
          <PriceListImport state={priceListImport} onStateChange={setPriceListImport} ensureSession={ensureSessionOnce} />
        </div>
      )}
    </Window>
  );
};

export default PhotographerOnboarding;
