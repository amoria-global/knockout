'use client';
import Studio from '@/app/join/Studio';

/** What a profile is saved from. The studio (app/join) asks for a part of it; the dashboard and the price list fill the rest. */
export interface OnboardingPayload {
  /** Only when the account came without one (signing up with Google or Apple). */
  phone?: string;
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

/** The making of a photographer's profile, wherever it is needed: after signing up, after the code, and for somebody who comes back to finish. */
export default Studio;
