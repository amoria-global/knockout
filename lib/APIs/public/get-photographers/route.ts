/**
 * Get Photographers API Route
 * Fetches list of photographers from the backend with pagination and filtering
 */

import { apiClient } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/config';
import type { ApiResponse } from '@/lib/api/types';

/**
 * Photographer data returned from the API
 */
export interface ProfessionalSkill {
  id?: string;
  name: string;
  proficiencyLevel?: number;
  skillPercentage?: number;
}

export interface Specialty {
  id: string;
  name: string;
}

export interface Photographer {
  id: string;
  firstName: string;
  lastName: string;
  preferredUsername?: string | null;
  /** What to show: the photographer's username, or the real name when none is set. */
  displayName?: string | null;
  /** The real full name, for the profile page only. */
  fullName?: string | null;
  email?: string;
  phone?: string;
  customerType?: string;
  profilePicture?: string | null;
  coverPicture?: string | null;
  address?: string | null;
  /** The town or area a photographer works in. The address text is private and no longer sent on public profiles. */
  city?: string | null;
  about?: string | null;
  joinedFrom?: string;
  professionalPhilosophy?: string | null;
  specialties?: Specialty[] | string[];
  rating?: number;
  completedEvents?: number;
  // Admin ordering: 0 = top, ascending; null/undefined = unprioritized.
  priority?: number | null;
  reviews?: Review[];
  availabilities?: Availability[];
  projects?: Project[];
  professionalSkills?: ProfessionalSkill[];
  equipments?: Equipment[];
  educationLevels?: Education[];
  certifications?: Certification[];
  trainings?: Training[];
  packages?: PhotographerPackage[];
  workExperiences?: WorkExperience[];
  isVerified?: boolean;
  currentStatus?: 'available' | 'booked';
  nextAvailableDate?: string | null;
  // Indoor studio rate. Present only when the photographer opted in; absent
  // means they're outdoor/package-only and not offered for studio bookings.
  studioRate?: StudioRate | null;
  // Language codes the photographer speaks (EN, FR, RW, SWA, SPA, CHI).
  // Required on every important-details save going forward; legacy rows
  // may still come back null/empty until the photographer next saves.
  spokenLanguages?: string[];
}

export interface StudioRate {
  id: string;
  pricePerPhoto: number;
  pricePerVideo: number;
  baseSessionFee?: number | null;
  currencyId?: string;
  currencyAbbreviation?: string;
  studioAddress?: string | null;
}

export interface PhotographerPackageFeature {
  featureName: string;
  isIncluded: boolean;
  displayOrder: number;
}

export interface PhotographerPackage {
  id: string;
  packageName: string;
  price: number;
  currencyId?: string;
  currencySymbol?: string;
  currencyAbbreviation?: string;
  currencyName?: string;
  priceUnit: string;
  durationHours: number;
  description: string;
  isActive: boolean;
  includedPhotos?: number | null;
  includedVideos?: number | null;
  extraPhotoPrice?: number;
  extraVideoPrice?: number;
  // "OUTDOOR" (default, event packages) or "STUDIO" (indoor session
  // packages). Missing/unknown → treat as OUTDOOR. Lets the booking
  // wizard split a photographer's packages into the right card grid
  // (outdoor for events; studio for indoor sessions).
  serviceType?: 'OUTDOOR' | 'STUDIO';
  features: PhotographerPackageFeature[];
}

export interface Review {
  id: string;
  rating: number;
  // API returns "review" field per spec, keep "comment" for backward compat
  review?: string;
  comment?: string;
  createdAt?: string;
  images?: string[];
  reviewer?: {
    id?: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    profilePicture?: string;
    customerType?: string;
  };
}

export interface Availability {
  id?: string;
  dayOfWeek: string;
  // API may return {hour, minute} objects or strings
  startTime: string | { hour: number; minute: number };
  endTime: string | { hour: number; minute: number };
  isAvailable?: boolean;
}

export interface Project {
  id?: string;
  title: string;
  description: string;
  year?: number;
  projectImage?: string;
  // Legacy field - API may return either
  images?: string[];
  category?: string;
}

export interface Equipment {
  id?: string;
  name: string;
  type?: string;
  description?: string;
}

export interface Education {
  id?: string;
  // After V248 the educationLevels array carries both Education and
  // Certification rows merged under one umbrella. Education contributes
  // institution + degree; Certification contributes title/name/issuer/year.
  // Anything specific to one shape is optional so the merged list type-checks.
  institution?: string;
  degree?: string;
  fieldOfStudy?: string;
  // Spec uses string dates, legacy uses numbers
  startDate?: string;
  endDate?: string;
  startYear?: number;
  endYear?: number;
  description?: string;
  // Certification-shaped fields
  title?: string;
  name?: string;
  issuer?: string;
  issuingOrganization?: string;
  year?: string;
  yearObtained?: string;
}

export interface Certification {
  id?: string;
  title?: string;
  name?: string;
  issuer?: string;
  institution?: string;
  issuingOrganization?: string;
  year?: string;
  yearObtained?: string;
  issueDate?: string;
  expiryDate?: string;
  description?: string;
}

export interface Training {
  id?: string;
  title?: string;
  name?: string;
  year?: string;
  institution?: string;
  provider?: string;
  yearObtained?: string;
  completionDate?: string;
  description?: string;
}

export interface WorkExperience {
  id: string;
  position: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string | null;
  description: string;
}

/**
 * Paginated response structure from backend
 */
export interface PaginatedPhotographers {
  content: Photographer[];
  pageable: {
    pageNumber: number;
    pageSize: number;
    sort: {
      direction: string;
      property: string;
      ignoreCase: boolean;
      nullHandling: string;
      ascending: boolean;
      descending: boolean;
    }[];
    offset: number;
    paged: boolean;
    unpaged: boolean;
  };
  totalElements: number;
  totalPages: number;
  last: boolean;
  size: number;
  number: number;
  sort: {
    direction: string;
    property: string;
    ignoreCase: boolean;
    nullHandling: string;
    ascending: boolean;
    descending: boolean;
  }[];
  numberOfElements: number;
  first: boolean;
  empty: boolean;
}

/**
 * Request parameters for fetching photographers
 */
export interface GetPhotographersRequest {
  page?: number;
  size?: number;
  sortColumn?: string;
  sortDirection?: 'asc' | 'desc';
  category?: string;
  location?: string;
  search?: string;
  availableOn?: string; // "YYYY-MM-DD" - filter by availability
  service?: string; // "STUDIO" → only photographers offering indoor sessions
}

/**
 * Format "HH:MM:SS" or "HH:MM" string to "H:MM AM/PM"
 */
export function formatTime(timeStr: string): string {
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const displayHour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${displayHour}:${m.toString().padStart(2, '0')} ${period}`;
}

/**
 * Format time from API - handles string "HH:MM:SS", "HH:MM", or {hour, minute} object
 */
export function formatTimeValue(t: string | { hour: number; minute: number }): string {
  if (typeof t === 'string') return formatTime(t);
  const period = t.hour >= 12 ? 'PM' : 'AM';
  const h = t.hour === 0 ? 12 : t.hour > 12 ? t.hour - 12 : t.hour;
  return `${h}:${t.minute.toString().padStart(2, '0')} ${period}`;
}

/**
 * Get specialty display name - handles both string and {id, name} object
 */
export function getSpecialtyName(s: string | { id: string; name: string }): string {
  return typeof s === 'string' ? s : s.name;
}

/**
 * Get reviewer display name - handles both formats
 */
export function getReviewerName(reviewer?: Review['reviewer']): string {
  if (!reviewer) return 'Anonymous';
  if (reviewer.firstName || reviewer.lastName) {
    return `${reviewer.firstName || ''} ${reviewer.lastName || ''}`.trim();
  }
  return reviewer.name || 'Anonymous';
}

/**
 * Get review text - handles both "review" and "comment" field names
 */
export function getReviewText(review: Review): string {
  return review.review || review.comment || '';
}

/**
 * Get project thumbnail - handles both "projectImage" and "images[0]"
 */
export function getProjectImage(project: Project): string | undefined {
  return project.projectImage || project.images?.[0];
}

/**
 * Fetch list of photographers with optional pagination and filtering
 */
export async function getPhotographers(
  params?: GetPhotographersRequest
): Promise<ApiResponse<PaginatedPhotographers>> {
  const queryParams = new URLSearchParams();

  // Set default values
  const page = params?.page ?? 0;
  const size = params?.size ?? 10;
  const sortColumn = params?.sortColumn ?? 'createdAt';
  const sortDirection = params?.sortDirection ?? 'asc';

  queryParams.append('page', page.toString());
  queryParams.append('size', size.toString());
  queryParams.append('sortColumn', sortColumn);
  queryParams.append('sortDirection', sortDirection);

  // Add optional filters
  if (params?.category && params.category !== 'all') {
    queryParams.append('category', params.category);
  }
  if (params?.location && params.location !== 'all') {
    queryParams.append('location', params.location);
  }
  if (params?.search) {
    queryParams.append('search', params.search);
  }
  if (params?.availableOn) {
    queryParams.append('availableOn', params.availableOn);
  }
  if (params?.service) {
    queryParams.append('service', params.service);
  }

  const endpoint = `${API_ENDPOINTS.PUBLIC.PHOTOGRAPHERS_LIST}?${queryParams.toString()}`;

  const response = await apiClient.get<PaginatedPhotographers>(endpoint, {
    skipAuth: true,
    retries: 2,
  });

  return response;
}

/**
 * Fetch a single photographer by ID
 */
export async function getPhotographerById(
  id: string
): Promise<ApiResponse<Photographer>> {
  const endpoint = `${API_ENDPOINTS.PUBLIC.PHOTOGRAPHERS_LIST}/${id}`;

  const response = await apiClient.get<Photographer>(endpoint, {
    skipAuth: true,
    retries: 2,
  });

  return response;
}
