/**
 * Public Album API
 * GET /api/remote/public/albums?code={inviteCode}
 * No authentication required - open to all visitors with a valid invite code
 */

import { apiClient } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/config';
import type { ApiResponse } from '@/lib/api/types';

export interface AlbumPhoto {
  id: string;
  url: string;
  thumbnailUrl?: string;
  price?: number;
  alt?: string;
  eventTitle?: string;
  /** For sale and not paid for: the server put the photographer's name into the picture, so the page does not. */
  signed?: boolean;
  /** The same for the large view. */
  previewUrl?: string;
  width?: number;
  height?: number;
}

export interface AlbumPricing {
  pricePerImage?: number;
  currencyId?: string;
  currencySymbol?: string;
  currencyAbbreviation?: string;
}

export interface AlbumData {
  albumId: string;
  eventId?: string;
  title?: string;
  eventTitle?: string;
  pricePerPhoto?: number;
  pricing?: AlbumPricing | null;
  albumType?: 'event' | 'free' | 'paid' | string;
  /** Free albums only: PUBLIC opens with the link alone, PRIVATE needs the access code. */
  accessMode?: 'PUBLIC' | 'PRIVATE' | string;
  photographerName?: string;
  photos: AlbumPhoto[];
}

/**
 * Fetch all photos in a published album by invite code.
 * Public endpoint - no auth needed.
 */
export async function getAlbumByCode(inviteCode: string): Promise<ApiResponse<AlbumData>> {
  return apiClient.get<AlbumData>(
    `${API_ENDPOINTS.PUBLIC.ALBUM_BY_CODE}?code=${encodeURIComponent(inviteCode)}`,
    { retries: 1, skipAuth: true }
  );
}
