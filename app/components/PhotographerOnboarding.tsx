'use client';

import React, { useState, useEffect, useMemo, useReducer, useRef, useCallback } from 'react';
import PriceListImport from './PriceListImport';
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

// ─── Styles ───

const PINK = '#F20C8F';
// Small pink text on white measured 4.0:1; this shade of the same pink is 5.6:1 (WCAG AA needs 4.5:1).
const PINK_TEXT = '#C70874';
const BRAND_GRADIENT = 'linear-gradient(135deg, #083A85 0%, #F20C8F 130%)';
const BRAND_STRIPE = 'linear-gradient(90deg, #083A85 0%, #F20C8F 100%)';
const BRAND_SHADOW = '0 8px 22px -6px rgba(242,12,143,0.42)';
const INPUT_BG = '#f9fafb';
const INPUT_BORDER = '#e5e7eb';
const TEXT_PRIMARY = '#111827';
const TEXT_SECONDARY = '#40444d';
const TEXT_MUTED = '#6b7280';

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '11px 14px', background: INPUT_BG,
  border: `1.5px solid ${INPUT_BORDER}`, borderRadius: 11, color: TEXT_PRIMARY,
  fontSize: 14, outline: 'none', boxSizing: 'border-box',
  transition: 'border-color 0.15s, box-shadow 0.15s',
};

const labelStyle: React.CSSProperties = {
  display: 'block', color: PINK_TEXT, fontSize: 11, fontWeight: 700,
  letterSpacing: '0.08em', textTransform: 'uppercase',
  marginBottom: 7,
};

const stepEyebrowStyle: React.CSSProperties = {
  fontSize: 10.5, fontWeight: 700, color: PINK_TEXT, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2,
};

const btnPrimary: React.CSSProperties = {
  width: '100%', padding: '13px',
  background: BRAND_GRADIENT,
  border: 'none', borderRadius: 12, color: '#fff',
  fontSize: 15, fontWeight: 700, letterSpacing: '-0.005em',
  cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  boxShadow: BRAND_SHADOW,
  transition: 'transform 0.15s, box-shadow 0.15s',
};

const backBtnStyle: React.CSSProperties = {
  padding: '7px 13px', background: '#ffffff',
  border: `1.5px solid ${INPUT_BORDER}`, borderRadius: 10,
  color: TEXT_SECONDARY, fontSize: 13, cursor: 'pointer',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  transition: 'border-color 0.15s, color 0.15s',
};

const errorBoxStyle: React.CSSProperties = {
  background: '#FEF2F2', border: '1px solid #FECACA',
  borderRadius: 10, padding: '10px 14px', marginBottom: 14,
  color: '#DC2626', fontSize: 13,
  display: 'flex', alignItems: 'flex-start', gap: 8,
};

// ─── Component ───

const PhotographerOnboarding: React.FC<PhotographerOnboardingProps> = ({
  isOpen, onClose, onComplete, onFinalize, firstName, lastName, phone,
  prefillFromServer = false, serverSync = false, ensureSession,
}) => {
  const [state, dispatch] = useReducer(reducer, initialState);

  const draftStorageKey =
    'connekyt:onb-draft:v1:' + (phone ? phone.replace(/\D/g, '') || 'default' : 'default');
  const draftHydratedRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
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
    ? <p id={`${id}-err`} role="alert" style={{ color: '#B91C1C', fontSize: 12.5, fontWeight: 600, margin: '6px 0 0' }}>{fieldError.message}</p>
    : null);

  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [suggestionsPayload, setSuggestionsPayload] = useState<SuggestionsPayload | null>(null);
  const lastAuto = useRef<Record<string, string>>({});
  const [currencies, setCurrenciesList] = useState<Currency[]>([]);

  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [profilePreview, setProfilePreview] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState('');
  const profileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [projTitle, setProjTitle] = useState('');
  const [projYear, setProjYear] = useState<string>(String(new Date().getFullYear()));
  const [projDescription, setProjDescription] = useState('');
  const [projFile, setProjFile] = useState<File | null>(null);
  const [projPreview, setProjPreview] = useState('');
  const projInputRef = useRef<HTMLInputElement>(null);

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
    if (isOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      return () => {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [isOpen]);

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
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'profile' | 'cover' | 'project') => {
    const file = e.target.files?.[0];
    if (!file) return;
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

  // A modal dialog: Escape closes it, Tab stays inside it, the heading takes focus on each step so a screen reader
  // announces where it is, and focus returns to what opened it.
  useEffect(() => {
    if (!isOpen) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    return () => { returnFocusRef.current?.focus?.(); };
  }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const h = dialogRef.current?.querySelector<HTMLElement>('h3');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }, [isOpen, state.currentSlide]);
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !state.isSubmitting) { onClose(); return; }
      if (e.key !== 'Tab') return;
      const root = dialogRef.current;
      if (!root) return;
      const items = Array.from(root.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
        .filter(el => !el.hasAttribute('disabled') && el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, state.isSubmitting]);

  if (!isOpen) return null;

  if (prefillFromServer && prefillLoading) {
    return (
      <>
        <style>{`@keyframes ck-onb-spin { to { transform: rotate(360deg); } }`}</style>
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9998,
          background: 'rgba(0,0,0,0.50)',
          backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 16,
        }}>
          <div style={{
            background: '#ffffff', borderRadius: 20, padding: '32px 36px',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
            boxShadow: '0 25px 60px -12px rgba(8,58,133,0.32)',
          }}>
            <div style={{
              width: 38, height: 38, borderRadius: '50%',
              border: '3px solid #e2e8f0', borderTopColor: '#083A85',
              animation: 'ck-onb-spin 0.8s linear infinite',
            }} />
            <div style={{ fontSize: 14, color: '#475569', fontWeight: 600 }}>
              Loading your saved details…
            </div>
          </div>
        </div>
      </>
    );
  }

  const currencyCode = currencies.find(c => c.id === pkgCurrencyId)?.code || '';

  const TOTAL_INPUT_SLIDES = 6;

  const isSuccessSlide = state.currentSlide === 7;
  const progressPct = isSuccessSlide
    ? 100
    : Math.min(100, Math.round(((state.currentSlide + 1) / TOTAL_INPUT_SLIDES) * 100));

  return (
    <>
      <style>{`
        @keyframes ck-onboarding-fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes ck-onboarding-card-in {
          from { opacity: 0; transform: translateY(10px) scale(0.985); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          .ck-onb, .ck-onb * { animation: none !important; transition: none !important; }
        }
        .ck-onb button:focus-visible, .ck-onb input:focus-visible, .ck-onb select:focus-visible, .ck-onb textarea:focus-visible {
          outline: 3px solid #083A85; outline-offset: 2px;
        }
      `}</style>
      <div className="ck-onb" style={{
        position: 'fixed', inset: 0, zIndex: 9998,
        background: 'rgba(0,0,0,0.50)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16,
        animation: 'ck-onboarding-fade-in 0.25s ease-out',
      }}>
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Set up your photographer profile" style={{
          width: '100%', maxWidth: 600, maxHeight: '92vh',
          background: '#ffffff',
          border: '1px solid rgba(8,58,133,0.10)',
          borderRadius: 20,
          boxShadow: '0 25px 60px -12px rgba(8,58,133,0.32), 0 12px 28px -8px rgba(242,12,143,0.18)',
          position: 'relative',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          animation: 'ck-onboarding-card-in 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        }}>
          <div role="progressbar" aria-label="Profile setup progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPct} aria-valuetext={isSuccessSlide ? 'Profile sent' : `Step ${Math.min(state.currentSlide + 1, TOTAL_INPUT_SLIDES)} of ${TOTAL_INPUT_SLIDES}`} style={{
            position: 'absolute', top: 0, left: 0, right: 0, height: 4,
            background: 'rgba(8,58,133,0.10)', zIndex: 5,
          }}>
            <div style={{
              height: '100%', width: `${progressPct}%`,
              background: BRAND_STRIPE,
              boxShadow: '0 0 10px rgba(242,12,143,0.45)',
              transition: 'width 0.4s ease',
            }} />
          </div>

          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              position: 'absolute', top: 16, right: 16, zIndex: 10,
              width: 44, height: 44, borderRadius: '50%',
              background: '#ffffff',
              border: '1px solid rgba(8,58,133,0.18)',
              color: PINK_TEXT, fontSize: 13, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 10px -2px rgba(8,58,133,0.18)',
              transition: 'transform 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.08)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
          >
            <i className="bi bi-x-lg"></i>
          </button>

          <div style={{ flex: 1, overflowY: 'auto', padding: '34px 24px 24px' }}>

            {/*
              Save state (CONN-ONB-3). Quiet when things are working - a
              wizard should not shout "Saved" after every keystroke - and
              unmissable when they are not, because the failure mode this
              replaces was a user filling in seven steps that persisted
              nowhere while the UI looked completely normal.
            */}
            {refDataError && (
              <div role="alert" style={{
                display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
                marginBottom: 16, padding: '10px 12px', borderRadius: 10,
                background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E',
                fontSize: 13, lineHeight: 1.45,
              }}>
                <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: 14 }} />
                <span style={{ flex: 1, minWidth: 180 }}>
                  {refDataError === 'both'
                    ? 'We could not load the specialty and currency options.'
                    : refDataError === 'categories'
                      ? 'We could not load the specialty options.'
                      : 'We could not load the currency options.'}
                  {' '}Those selectors will be empty until this loads.
                </span>
                <button
                  type="button"
                  onClick={loadReferenceData}
                  style={{
                    padding: '5px 12px', borderRadius: 999, border: '1px solid #92400E',
                    background: 'transparent', color: '#92400E', fontSize: 12,
                    fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  Reload options
                </button>
              </div>
            )}

            {syncStatus === 'error' ? (
              <div role="alert" style={{
                display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
                marginBottom: 16, padding: '10px 12px', borderRadius: 10,
                background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C',
                fontSize: 13, lineHeight: 1.45,
              }}>
                <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: 14 }} />
                <span style={{ flex: 1, minWidth: 180 }}>
                  {syncErrorKind === 'auth'
                    ? 'Your session expired, so recent changes have not been saved. Sign in again to keep them.'
                    : 'We could not save your latest changes. Check your connection.'}
                </span>
                <button
                  type="button"
                  onClick={() => { void runServerSync(true); }}
                  style={{
                    padding: '5px 12px', borderRadius: 999, border: '1px solid #B91C1C',
                    background: 'transparent', color: '#B91C1C', fontSize: 12,
                    fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  Retry now
                </button>
              </div>
            ) : syncStatus !== 'idle' ? (
              <div aria-live="polite" style={{
                display: 'flex', alignItems: 'center', gap: 6,
                marginBottom: 12, fontSize: 12,
                color: syncStatus === 'saving' ? '#64748b' : '#059669',
              }}>
                <i
                  className={syncStatus === 'saving' ? 'bi bi-arrow-repeat' : 'bi bi-check-circle-fill'}
                  style={{ fontSize: 12 }}
                />
                <span>{syncStatus === 'saving' ? 'Saving…' : 'Saved'}</span>
              </div>
            ) : null}

            {/* ── SLIDE 0 ── */}
            {state.currentSlide === 0 ? (
              <div>
                <div style={{ textAlign: 'center', marginBottom: 22 }}>
                  <div style={{
                    width: 60, height: 60, borderRadius: 18, padding: 2.5,
                    background: BRAND_GRADIENT, margin: '0 auto 14px',
                    boxShadow: '0 12px 26px -6px rgba(242,12,143,0.34)',
                  }}>
                    <div style={{
                      width: '100%', height: '100%', borderRadius: 15,
                      background: 'linear-gradient(135deg, #083A85 0%, #1e4fb8 100%)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <i className="bi bi-geo-alt-fill" style={{ fontSize: 22, color: '#fff' }} />
                    </div>
                  </div>
                  <div style={{
                    fontSize: '0.66rem', fontWeight: 700,
                    color: PINK_TEXT, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 4,
                  }}>Step 1 of 6 · Basics</div>
                  <h3 style={{ color: TEXT_PRIMARY, fontSize: 22, fontWeight: 800, margin: '0 0 6px', letterSpacing: '-0.015em' }}>
                    Welcome, {firstName}!
                  </h3>
                  <p style={{ color: TEXT_MUTED, fontSize: 13.5, margin: 0, lineHeight: 1.5 }}>
                    Let&rsquo;s set up your profile so clients can find you.
                  </p>
                  <p style={{ color: TEXT_MUTED, fontSize: 12.5, margin: '6px 0 0', lineHeight: 1.5 }}>
                    About 3 minutes. Most answers are pre-filled for you to confirm, and your progress is saved, so you can leave and come back.
                  </p>
                </div>

                {slideError && (
                  <div role="alert" style={errorBoxStyle}>
                    <i className="bi bi-exclamation-circle-fill" style={{ fontSize: 14, marginTop: 1, flexShrink: 0 }} />
                    <span>{slideError}</span>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <label htmlFor="onb-city" style={labelStyle}>City you are based in <span style={{ color: '#DC2626' }}>*</span></label>
                    <select id="onb-city" {...errAttrs('onb-city')} value={baseCity} onChange={e => pickCity(e.target.value)} style={{ ...inputStyle, appearance: 'auto' as const }}>
                      <option value="">Choose your city</option>
                      {cityOptions.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    {fieldMsg('onb-city')}
                    <span style={{ fontSize: 12, color: TEXT_MUTED }}>We send you Post My Event opportunities near this city.</span>
                  </div>
                  <SuggestSelect id="onb-address" error={fieldError?.id === 'onb-address' ? fieldError.message : undefined} label="Where do you work?" required value={address} onChange={setAddress}
                    options={workingAreaOptions(baseCity)} placeholder="Choose your working area" typePlaceholder="e.g. Kigali, Rwanda" />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <label htmlFor="onb-instagram" style={{ ...labelStyle, marginBottom: 0 }}>
                        Instagram <span style={{ color: TEXT_MUTED, fontWeight: 500 }}>(optional)</span>
                      </label>
                      <button type="button" onClick={() => setShowIgWhy(v => !v)} aria-expanded={showIgWhy}
                        style={{ background: 'none', border: 'none', color: PINK_TEXT, fontWeight: 700, fontSize: 12, cursor: 'pointer', padding: '10px 4px' }}>
                        Why we ask
                      </button>
                    </div>
                    {showIgWhy && (
                      <div style={{ fontSize: 12.5, color: TEXT_MUTED, lineHeight: 1.5, background: 'rgba(242,12,143,0.06)', borderRadius: 10, padding: '8px 10px', marginBottom: 6 }}>
                        Clients who use Post My Event are matched with photographers automatically, and your public Instagram profile is one of the things that helps us get to know your work.
                        We only look at public profile information. We never post, message you or ask for your password. You can remove it any time.
                      </div>
                    )}
                    <input id="onb-instagram" {...errAttrs('onb-instagram')} autoComplete="off" type="text" value={instagram} onChange={e => setInstagram(e.target.value)}
                      placeholder="@yourstudio or instagram.com/yourstudio" style={inputStyle} autoCapitalize="none" spellCheck={false}
                      onFocus={(e) => { e.currentTarget.style.borderColor = PINK; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(242,12,143,0.12)'; }}
                      onBlur={(e) => { e.currentTarget.style.borderColor = INPUT_BORDER; e.currentTarget.style.boxShadow = 'none'; }}
                    />
                    {fieldMsg('onb-instagram')}
                  </div>
                  <div>
                    <label style={labelStyle}>Business Type <span style={{ color: '#DC2626' }}>*</span></label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {(['Freelancer', 'Registered Company'] as const).map(type => {
                        const sel = businessType === type;
                        const icon = type === 'Freelancer' ? 'bi-person-fill' : 'bi-building-fill';
                        return (
                          <button key={type} type="button" aria-pressed={sel} onClick={() => setBusinessType(type)} style={{
                            position: 'relative', flex: 1, padding: '12px 8px', borderRadius: 12,
                            fontSize: 13.5, fontWeight: 700, letterSpacing: '-0.005em', cursor: 'pointer',
                            background: sel ? 'linear-gradient(135deg, rgba(8,58,133,0.06) 0%, rgba(242,12,143,0.05) 100%)' : '#f9fafb',
                            border: sel ? `1.5px solid ${PINK}` : `1.5px solid ${INPUT_BORDER}`,
                            color: sel ? PINK : TEXT_SECONDARY,
                            boxShadow: sel ? '0 6px 16px -6px rgba(242,12,143,0.30)' : 'none',
                            overflow: 'hidden', transition: 'all 0.15s',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                          }}>
                            {sel && <span aria-hidden style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: BRAND_STRIPE }} />}
                            <i className={`bi ${icon}`} style={{ fontSize: 14, color: sel ? PINK : TEXT_SECONDARY }} />
                            {type}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {businessType === 'Registered Company' && (
                    <>
                      <div>
                        <label htmlFor="onb-company" style={labelStyle}>Company Name <span style={{ color: '#DC2626' }}>*</span></label>
                        <input id="onb-company" {...errAttrs('onb-company')} autoComplete="organization" type="text" value={companyName} onChange={e => setCompanyName(e.target.value)}
                          placeholder="e.g. Studio Kigali Ltd" style={inputStyle}
                          onFocus={(e) => { e.currentTarget.style.borderColor = PINK; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(242,12,143,0.12)'; }}
                          onBlur={(e) => { e.currentTarget.style.borderColor = INPUT_BORDER; e.currentTarget.style.boxShadow = 'none'; }}
                        />
                        {fieldMsg('onb-company')}
                      </div>
                      <div>
                        <label htmlFor="onb-tin" style={labelStyle}>TIN (Tax Identification Number) <span style={{ color: '#DC2626' }}>*</span></label>
                        <input id="onb-tin" {...errAttrs('onb-tin')} inputMode="numeric" autoComplete="off" type="text" value={tin} onChange={e => setTin(e.target.value)}
                          placeholder="e.g. 123456789" style={inputStyle}
                          onFocus={(e) => { e.currentTarget.style.borderColor = PINK; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(242,12,143,0.12)'; }}
                          onBlur={(e) => { e.currentTarget.style.borderColor = INPUT_BORDER; e.currentTarget.style.boxShadow = 'none'; }}
                        />
                        {fieldMsg('onb-tin')}
                      </div>
                    </>
                  )}

                  <button onClick={handleLocationNext} disabled={state.isSubmitting}
                    style={{ ...btnPrimary, marginTop: 8, opacity: state.isSubmitting ? 0.7 : 1, cursor: state.isSubmitting ? 'not-allowed' : 'pointer' }}
                    onMouseEnter={(e) => { if (!state.isSubmitting) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 12px 28px -6px rgba(242,12,143,0.55)'; }}}
                    onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = BRAND_SHADOW; }}>
                    {state.isSubmitting ? 'Saving…' : <>Continue <i className="bi bi-arrow-right"></i></>}
                  </button>
                </div>
              </div>

            /* ── SLIDE 1 ── */
            ) : state.currentSlide === 1 ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <button onClick={() => dispatch({ type: 'SET_SLIDE', slide: 0 })} style={backBtnStyle}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = PINK; e.currentTarget.style.color = PINK; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = INPUT_BORDER; e.currentTarget.style.color = TEXT_SECONDARY; }}>
                    <i className="bi bi-arrow-left"></i>
                  </button>
                  <div>
                    <div style={stepEyebrowStyle}>Step 2 of 6 · Specialties</div>
                    <h3 style={{ color: TEXT_PRIMARY, fontSize: 19, fontWeight: 800, margin: 0, letterSpacing: '-0.015em' }}>Your Specialties</h3>
                    <p style={{ color: TEXT_MUTED, fontSize: 12, margin: 0 }}>Select what you specialize in</p>
                  </div>
                </div>

                {slideError && (
                  <div role="alert" style={errorBoxStyle}>
                    <i className="bi bi-exclamation-circle-fill" style={{ fontSize: 14, marginTop: 1, flexShrink: 0 }} />
                    <span>{slideError}</span>
                  </div>
                )}

                <label style={labelStyle}>Specialties <span style={{ color: PINK_TEXT }}>*</span></label>
                <p style={{ color: TEXT_MUTED, fontSize: 12, margin: '0 0 8px' }}>Pick at least two.</p>
                <div id="onb-specialties" role="group" aria-label="Specialties" tabIndex={-1} {...errAttrs('onb-specialties')} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: fieldError?.id === 'onb-specialties' ? 4 : 20, outline: 'none' }}>
                  {categories.map(cat => {
                    const sel = selectedSpecialtyIds.includes(cat.id);
                    return (
                      <button key={cat.id} type="button" aria-pressed={sel}
                        onClick={() => setSelectedSpecialtyIds(prev => sel ? prev.filter(id => id !== cat.id) : [...prev, cat.id])}
                        style={{
                          padding: '8px 14px', borderRadius: 999,
                          fontSize: 13, fontWeight: 700, letterSpacing: '-0.005em', cursor: 'pointer',
                          background: sel ? BRAND_GRADIENT : '#f9fafb',
                          border: sel ? 'none' : `1.5px solid ${INPUT_BORDER}`,
                          color: sel ? '#fff' : TEXT_SECONDARY,
                          boxShadow: sel ? '0 6px 14px -4px rgba(242,12,143,0.36)' : 'none',
                          transition: 'all 0.15s',
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                        }}>
                        {sel && <i className="bi bi-check-circle-fill" style={{ fontSize: 12 }} />}
                        {cat.name}
                      </button>
                    );
                  })}
                  {categories.length === 0 && <p style={{ color: TEXT_MUTED, fontSize: 13 }}>Loading specialties…</p>}
                </div>
                {fieldError?.id === 'onb-specialties' && <div style={{ marginBottom: 16 }}>{fieldMsg('onb-specialties')}</div>}

                <label style={labelStyle}>
                  Languages you speak <span style={{ color: PINK_TEXT }}>*</span>
                </label>
                <p style={{ color: TEXT_MUTED, fontSize: 12, margin: '0 0 8px' }}>
                  Pick at least one. Clients see this on your public profile.
                </p>
                <div id="onb-languages" role="group" aria-label="Languages you speak" tabIndex={-1} {...errAttrs('onb-languages')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: fieldError?.id === 'onb-languages' ? 4 : 18, outline: 'none' }}>
                  {([
                    { code: 'EN', label: 'English' },
                    { code: 'FR', label: 'French' },
                    { code: 'RW', label: 'Kinyarwanda' },
                    { code: 'SWA', label: 'Swahili' },
                    { code: 'SPA', label: 'Spanish' },
                    { code: 'CHI', label: 'Chinese' },
                  ] as { code: string; label: string }[]).map(opt => {
                    const sel = selectedLanguages.includes(opt.code);
                    return (
                      <button type="button" key={opt.code} aria-pressed={sel}
                        onClick={() => setSelectedLanguages(prev => sel ? prev.filter(c => c !== opt.code) : [...prev, opt.code])}
                        style={{
                          padding: '8px 14px', borderRadius: 999,
                          fontSize: 13, fontWeight: 700, letterSpacing: '-0.005em', cursor: 'pointer',
                          background: sel ? BRAND_GRADIENT : '#f9fafb',
                          border: sel ? 'none' : `1.5px solid ${INPUT_BORDER}`,
                          color: sel ? '#fff' : TEXT_SECONDARY,
                          boxShadow: sel ? '0 6px 14px -4px rgba(242,12,143,0.36)' : 'none',
                          transition: 'all 0.15s',
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                        }}>
                        {sel && <i className="bi bi-check-circle-fill" style={{ fontSize: 12 }} />}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {fieldError?.id === 'onb-languages' && <div style={{ marginBottom: 14 }}>{fieldMsg('onb-languages')}</div>}

                <div style={{ marginBottom: 20 }}>
                  <SuggestText label="About you" optional value={about} onChange={setAbout}
                    suggestions={suggestionSet.about} rows={4} placeholder="Tell clients about your experience and style…" />
                </div>

                <button onClick={handleSpecialtiesNext} disabled={state.isSubmitting}
                  style={{ ...btnPrimary, opacity: state.isSubmitting ? 0.7 : 1, cursor: state.isSubmitting ? 'not-allowed' : 'pointer' }}
                  onMouseEnter={(e) => { if (!state.isSubmitting) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 12px 28px -6px rgba(242,12,143,0.55)'; }}}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = BRAND_SHADOW; }}>
                  {state.isSubmitting ? 'Saving...' : <>Continue <i className="bi bi-arrow-right"></i></>}
                </button>
              </div>

            /* ── SLIDE 2 ── */
            ) : state.currentSlide === 2 ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <button onClick={() => dispatch({ type: 'SET_SLIDE', slide: 1 })} style={backBtnStyle}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = PINK; e.currentTarget.style.color = PINK; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = INPUT_BORDER; e.currentTarget.style.color = TEXT_SECONDARY; }}>
                    <i className="bi bi-arrow-left"></i>
                  </button>
                  <div>
                    <div style={stepEyebrowStyle}>Step 3 of 6 · Photos</div>
                    <h3 style={{ color: TEXT_PRIMARY, fontSize: 19, fontWeight: 800, margin: 0, letterSpacing: '-0.015em' }}>Profile Photos</h3>
                    <p style={{ color: TEXT_MUTED, fontSize: 12, margin: 0 }}>Add photos to make your profile stand out</p>
                  </div>
                </div>

                {slideError && (
                  <div role="alert" style={errorBoxStyle}>
                    <i className="bi bi-exclamation-circle-fill" style={{ fontSize: 14, marginTop: 1, flexShrink: 0 }} />
                    <span>{slideError}</span>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 20 }}>
                  <div>
                    <label style={labelStyle}>Profile Photo <span style={{ color: PINK_TEXT }}>*</span></label>
                    <input type="file" ref={profileInputRef} accept="image/*" onChange={e => handleFileSelect(e, 'profile')} style={{ display: 'none' }} />
                    <div id="onb-profile-photo" role="button" tabIndex={0} aria-label="Choose a profile photo" {...errAttrs('onb-profile-photo')}
                      onClick={() => profileInputRef.current?.click()}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); profileInputRef.current?.click(); } }}
                      style={{
                      width: 100, height: 100, borderRadius: '50%',
                      border: `1.5px dashed ${profilePreview ? PINK : 'rgba(8,58,133,0.32)'}`,
                      background: profilePreview ? `url(${profilePreview}) center/cover` : INPUT_BG,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', overflow: 'hidden',
                    }}>
                      {!profilePreview && <i className="bi bi-camera" style={{ fontSize: 24, color: TEXT_MUTED }}></i>}
                    </div>
                    {fieldMsg('onb-profile-photo')}
                  </div>
                  <div>
                    <label style={labelStyle}>Cover Photo <span style={{ color: TEXT_MUTED, fontWeight: 600, textTransform: 'none', letterSpacing: 0 }}>(optional)</span></label>
                    <input type="file" ref={coverInputRef} accept="image/*" onChange={e => handleFileSelect(e, 'cover')} style={{ display: 'none' }} />
                    <div role="button" tabIndex={0} aria-label="Choose a cover photo"
                      onClick={() => coverInputRef.current?.click()}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); coverInputRef.current?.click(); } }}
                      style={{
                      width: '100%', height: 140, borderRadius: 12,
                      border: `1.5px dashed ${coverPreview ? PINK : 'rgba(8,58,133,0.32)'}`,
                      background: coverPreview ? `url(${coverPreview}) center/cover` : INPUT_BG,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', overflow: 'hidden',
                    }}>
                      {!coverPreview && (
                        <div style={{ textAlign: 'center' }}>
                          <i className="bi bi-image" style={{ fontSize: 28, color: TEXT_MUTED }}></i>
                          <p style={{ color: TEXT_MUTED, fontSize: 12, margin: '4px 0 0' }}>Click to upload cover photo</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <button onClick={handlePhotosNext} disabled={state.isSubmitting}
                  style={{ ...btnPrimary, opacity: state.isSubmitting ? 0.7 : 1, cursor: state.isSubmitting ? 'not-allowed' : 'pointer' }}
                  onMouseEnter={(e) => { if (!state.isSubmitting) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 12px 28px -6px rgba(242,12,143,0.55)'; }}}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = BRAND_SHADOW; }}>
                  {state.isSubmitting ? 'Uploading...' : <>Continue <i className="bi bi-arrow-right"></i></>}
                </button>
              </div>

            /* ── SLIDE 3 ── */
            ) : state.currentSlide === 3 ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <button onClick={() => dispatch({ type: 'SET_SLIDE', slide: 2 })} style={backBtnStyle}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = PINK; e.currentTarget.style.color = PINK; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = INPUT_BORDER; e.currentTarget.style.color = TEXT_SECONDARY; }}>
                    <i className="bi bi-arrow-left"></i>
                  </button>
                  <div>
                    <div style={stepEyebrowStyle}>Step 4 of 6 · Portfolio</div>
                    <h3 style={{ color: TEXT_PRIMARY, fontSize: 19, fontWeight: 800, margin: 0, letterSpacing: '-0.015em' }}>Your First Project</h3>
                    <p style={{ color: TEXT_MUTED, fontSize: 12, margin: 0 }}>Add a recent project clients can browse</p>
                  </div>
                </div>

                {slideError && (
                  <div role="alert" style={errorBoxStyle}>
                    <i className="bi bi-exclamation-circle-fill" style={{ fontSize: 14, marginTop: 1, flexShrink: 0 }} />
                    <span>{slideError}</span>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
                  <SuggestSelect id="onb-proj-title" error={fieldError?.id === 'onb-proj-title' ? fieldError.message : undefined} label="Project title" required value={projTitle} onChange={setProjTitle}
                    options={suggestionSet.projectTitles} placeholder="Choose a project" typePlaceholder="e.g. Bella & Eric's Wedding" />
                  <SuggestSelect label="Year" required value={projYear} onChange={setProjYear}
                    options={recentYears()} placeholder="Choose the year" />
                  <SuggestText id="onb-proj-desc" error={fieldError?.id === 'onb-proj-desc' ? fieldError.message : undefined} label="Description" required value={projDescription} onChange={setProjDescription}
                    suggestions={suggestionSet.projectDescriptions} rows={3}
                    placeholder="What was the brief? Where was it? What made it memorable?" />
                  <div>
                    <label style={labelStyle}>Cover Image (optional)</label>
                    <input type="file" ref={projInputRef} accept="image/*" onChange={e => handleFileSelect(e, 'project')} style={{ display: 'none' }} />
                    <div role="button" tabIndex={0} aria-label="Choose a cover image for the project"
                      onClick={() => projInputRef.current?.click()}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); projInputRef.current?.click(); } }}
                      style={{
                      width: '100%', height: 120, borderRadius: 12,
                      border: `1.5px dashed ${projPreview ? PINK : 'rgba(8,58,133,0.32)'}`,
                      background: projPreview ? `url(${projPreview}) center/cover` : INPUT_BG,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', overflow: 'hidden',
                    }}>
                      {!projPreview && (
                        <div style={{ textAlign: 'center' }}>
                          <i className="bi bi-image" style={{ fontSize: 24, color: TEXT_MUTED }}></i>
                          <p style={{ color: TEXT_MUTED, fontSize: 12, margin: '4px 0 0' }}>Click to upload a hero image</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <button onClick={handleProjectNext} disabled={state.isSubmitting}
                  style={{ ...btnPrimary, opacity: state.isSubmitting ? 0.7 : 1, cursor: state.isSubmitting ? 'not-allowed' : 'pointer' }}
                  onMouseEnter={(e) => { if (!state.isSubmitting) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 12px 28px -6px rgba(242,12,143,0.55)'; }}}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = BRAND_SHADOW; }}>
                  {state.isSubmitting ? 'Saving...' : <>Continue <i className="bi bi-arrow-right"></i></>}
                </button>
              </div>

            /* ── SLIDE 4 ── */
            ) : state.currentSlide === 4 ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <button onClick={() => dispatch({ type: 'SET_SLIDE', slide: 3 })} style={backBtnStyle}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = PINK; e.currentTarget.style.color = PINK; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = INPUT_BORDER; e.currentTarget.style.color = TEXT_SECONDARY; }}>
                    <i className="bi bi-arrow-left"></i>
                  </button>
                  <div>
                    <div style={stepEyebrowStyle}>Step 5 of 6 · Experience</div>
                    <h3 style={{ color: TEXT_PRIMARY, fontSize: 19, fontWeight: 800, margin: 0, letterSpacing: '-0.015em' }}>Work Experience</h3>
                    <p style={{ color: TEXT_MUTED, fontSize: 12, margin: 0 }}>Tell clients where you&apos;ve shot before</p>
                  </div>
                </div>

                {slideError && (
                  <div role="alert" style={errorBoxStyle}>
                    <i className="bi bi-exclamation-circle-fill" style={{ fontSize: 14, marginTop: 1, flexShrink: 0 }} />
                    <span>{slideError}</span>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
                  <SuggestSelect id="onb-exp-position" error={fieldError?.id === 'onb-exp-position' ? fieldError.message : undefined} label="Role / position" required value={expPosition} onChange={setExpPosition}
                    options={suggestionSet.experienceRoles} placeholder="Choose your role" typePlaceholder="e.g. Lead Photographer" />
                  <SuggestSelect id="onb-exp-company" error={fieldError?.id === 'onb-exp-company' ? fieldError.message : undefined} label="Company / studio" required value={expCompany} onChange={setExpCompany}
                    options={suggestionsPayload?.experienceCompanies ?? []} placeholder="Choose where you worked" typePlaceholder="e.g. Studio Kigali" />
                  <SuggestSelect label="Location" value={expLocation} onChange={setExpLocation}
                    options={cityOptions} placeholder="Choose a city" typePlaceholder="e.g. Kigali, Rwanda" />
                  <div style={{ display: 'flex', gap: 10 }}>
                    <div style={{ flex: 1 }}>
                      <label style={labelStyle}>Start date</label>
                      <input type="month" value={expStartDate} onChange={e => setExpStartDate(e.target.value)} style={inputStyle} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={labelStyle}>End date</label>
                      <input type="month" value={expEndDate} onChange={e => setExpEndDate(e.target.value)}
                        disabled={expIsCurrent} style={{ ...inputStyle, opacity: expIsCurrent ? 0.5 : 1 }} />
                    </div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: TEXT_SECONDARY, fontSize: 13, cursor: 'pointer' }}>
                    <input type="checkbox" checked={expIsCurrent} onChange={e => setExpIsCurrent(e.target.checked)} />
                    I currently work here
                  </label>
                  <div>
                    <SuggestText id="onb-exp-desc" error={fieldError?.id === 'onb-exp-desc' ? fieldError.message : undefined} label="What did you do?" required value={expDescription} onChange={setExpDescription}
                      suggestions={suggestionSet.experienceDescriptions} rows={4}
                      placeholder="Describe the work, kinds of shoots, scale, results... (50+ characters)" />
                    <p style={{ color: TEXT_MUTED, fontSize: 11, margin: '4px 0 0' }}>{expDescription.length} / 50 minimum</p>
                  </div>
                </div>

                <button onClick={handleExperienceNext} disabled={state.isSubmitting}
                  style={{ ...btnPrimary, opacity: state.isSubmitting ? 0.7 : 1, cursor: state.isSubmitting ? 'not-allowed' : 'pointer' }}
                  onMouseEnter={(e) => { if (!state.isSubmitting) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 12px 28px -6px rgba(242,12,143,0.55)'; }}}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = BRAND_SHADOW; }}>
                  {state.isSubmitting ? 'Saving...' : <>Continue <i className="bi bi-arrow-right"></i></>}
                </button>
              </div>

            /* ── SLIDE 5: Packages, read from the photographer's price list ── */
            ) : state.currentSlide === 5 ? (
              (() => {
                const step = priceListImport.step;
                const nothingYet = step === 1 && priceListImport.files.length === 0;
                const label = state.isSubmitting
                  ? 'Submitting profile…'
                  : step === 2
                    ? 'Continue'
                    : step === 3 && reviewedPackages.length > 0
                      ? `Submit profile with ${reviewedPackages.length} package${reviewedPackages.length === 1 ? '' : 's'}`
                      : savedPackageCount > 0
                        ? 'Submit profile'
                        : 'Submit profile without packages';
                return (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
                      <button onClick={() => dispatch({ type: 'SET_SLIDE', slide: 4 })} style={backBtnStyle}
                        onMouseEnter={(e) => { e.currentTarget.style.borderColor = PINK; e.currentTarget.style.color = PINK; }}
                        onMouseLeave={(e) => { e.currentTarget.style.borderColor = INPUT_BORDER; e.currentTarget.style.color = TEXT_SECONDARY; }}>
                        <i className="bi bi-arrow-left"></i>
                      </button>
                      <div>
                        <div style={stepEyebrowStyle}>Step 6 of 6 · Packages</div>
                        <h3 style={{ color: TEXT_PRIMARY, fontSize: 19, fontWeight: 800, margin: 0, letterSpacing: '-0.015em' }}>Your Packages</h3>
                        <p style={{ color: TEXT_MUTED, fontSize: 12.5, margin: '2px 0 0' }}>
                          Upload your price list: we save the Outdoor (Events) and Indoor (Studio) packages we find in it.
                        </p>
                      </div>
                    </div>

                    {slideError && (
                      <div role="alert" style={errorBoxStyle}>
                        <i className="bi bi-exclamation-circle-fill" style={{ fontSize: 14, marginTop: 1, flexShrink: 0 }} />
                        <span>{slideError}</span>
                      </div>
                    )}

                    {savedPackageCount > 0 && nothingYet && (
                      <div role="status" style={{ fontSize: 12.5, color: TEXT_SECONDARY, marginBottom: 12, lineHeight: 1.45 }}>
                        <i className="bi bi-info-circle-fill" style={{ color: PINK, marginRight: 6 }} />
                        You already have {savedPackageCount} package{savedPackageCount === 1 ? '' : 's'} saved. Upload a price list to add or update them, or submit as they are.
                      </div>
                    )}

                    <PriceListImport
                      state={priceListImport}
                      onStateChange={setPriceListImport}
                      ensureSession={ensureSessionOnce}
                    />

                    {nothingYet && savedPackageCount === 0 && (
                      <div style={{ fontSize: 12, color: TEXT_MUTED, marginTop: 12, lineHeight: 1.45 }}>
                        No price list at hand? You can submit now and add your packages later from your dashboard.
                      </div>
                    )}

                    <button onClick={handlePackagesContinue} disabled={state.isSubmitting}
                      style={{ ...btnPrimary, width: '100%', marginTop: 18, opacity: state.isSubmitting ? 0.7 : 1, cursor: state.isSubmitting ? 'not-allowed' : 'pointer' }}
                      onMouseEnter={(e) => { if (!state.isSubmitting) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 12px 28px -6px rgba(242,12,143,0.55)'; }}}
                      onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = BRAND_SHADOW; }}>
                      {label} {!state.isSubmitting && <i className="bi bi-arrow-right"></i>}
                    </button>
                  </div>
                );
              })()

            /* ── SLIDE 7: Success ── */
            ) : state.currentSlide === 7 ? (
              <div style={{ textAlign: 'center', padding: '40px 20px' }}>
                <div style={{
                  width: 72, height: 72, borderRadius: 22, padding: 3,
                  background: 'linear-gradient(135deg, #10b981 0%, #F20C8F 130%)',
                  margin: '0 auto 20px',
                  boxShadow: '0 14px 30px -6px rgba(16,185,129,0.36)',
                }}>
                  <div style={{
                    width: '100%', height: '100%', borderRadius: 19,
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <i className="bi bi-check-lg" style={{ fontSize: 34, color: '#fff' }} />
                  </div>
                </div>
                <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#10b981', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 4 }}>All done</div>
                <h2 style={{ color: TEXT_PRIMARY, fontSize: 24, fontWeight: 800, margin: '0 0 10px', letterSpacing: '-0.015em' }}>Profile Submitted!</h2>
                <p style={{ color: TEXT_SECONDARY, fontSize: 14, margin: '0 0 6px', lineHeight: 1.5 }}>
                  {reviewedPackages.length > 0 ? (
                    <>Your <strong>{reviewedPackages.length}</strong> package{reviewedPackages.length === 1 ? '' : 's'}
                      {currencyCode ? <> (from <strong>{currencyCode} {Math.min(...reviewedPackages.map(p => p.price)).toLocaleString()}</strong>)</> : null} have been saved.</>
                  ) : savedPackageCount > 0 ? (
                    <>Your packages are saved.</>
                  ) : (
                    <>Add your packages from your dashboard so clients can book you.</>
                  )}
                </p>
                <p style={{ color: TEXT_MUTED, fontSize: 13, margin: '0 auto 24px', lineHeight: 1.55, maxWidth: 360 }}>
                  Your profile is now under review. Once approved, clients will be able to find and book you.
                </p>
                <button onClick={onComplete} style={btnPrimary}
                  onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 12px 28px -6px rgba(242,12,143,0.55)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = BRAND_SHADOW; }}>
                  Continue to Dashboard <i className="bi bi-arrow-right"></i>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
};

export default PhotographerOnboarding;