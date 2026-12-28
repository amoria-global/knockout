'use client';

import { escapeHtml, safeImageUrl } from '@/lib/seo/safeHtml';
import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import 'leaflet/dist/leaflet.css';
import './directBookingMap.css';
import {
  getDirectBookingMap,
  type DirectBookingMapData,
  type NearbyPhotographerMapItem,
} from '@/lib/APIs/public';

declare global {
  interface Window {
    L: any;
  }
}

// CARTO draws an "API KEY REQUIRED" watermark on keyless tiles. The key is public by design and restricted to our own sites.
const CARTO_TILE_KEY = process.env.NEXT_PUBLIC_CARTO_KEY ? `?key=${encodeURIComponent(process.env.NEXT_PUBLIC_CARTO_KEY)}` : '';
const BRAND = '#083A85';
const BRAND_PINK = '#F20C8F';
const RADIUS_OPTIONS = [5, 10, 25, 50] as const;

interface DirectBookingMapViewProps {
  initialSpecialty?: string;
  initialSearch?: string;
  initialRadiusKm?: number;
  initialDate?: string;
  onBookPhotographer?: (photographerId: string) => void;
  className?: string;
  words?: MapWords;
}

/** Initials on brand blue for somebody without a picture. It used to be a stock photo of a stranger. */
export function initialsAvatar(name: string): string {
  const letters = (name || '').trim().split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0] ?? '').join('').toUpperCase() || '?';
  const safe = letters.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#083A85"/><text x="40" y="51" font-family="sans-serif" font-size="30" font-weight="700" fill="#fff" text-anchor="middle">${safe}</text></svg>`)}`;
}
/** Its own words, so that the page around it can bring them in the visitor's language. */
export const MAP_WORDS = {
  looking: 'Looking around you...', near: (n: number) => (n === 1 ? '1 photographer near' : `${n} photographers near`), radius: 'How far', here: 'Back to where you are', close: 'Close',
  you: 'You are here', from: (price: string) => `from ${price}`, ask: 'Price on request', book: 'Book', profile: 'See profile',
};
export type MapWords = typeof MAP_WORDS;

export default function DirectBookingMapView({
  initialSpecialty = 'all',
  initialSearch = '',
  initialRadiusKm = 25,
  initialDate = '',
  onBookPhotographer,
  className = '',
  words: w = MAP_WORDS,
}: DirectBookingMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersGroupRef = useRef<any>(null);
  const circleRef = useRef<any>(null);
  const clientMarkerRef = useRef<any>(null);
  const introduced = useRef(false);

  const [leafletLoaded, setLeafletLoaded] = useState(false);
  const [mapData, setMapData] = useState<DirectBookingMapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [radiusKm, setRadiusKm] = useState<number>(initialRadiusKm);
  const [specialty, setSpecialty] = useState<string>(initialSpecialty);
  const [search, setSearch] = useState<string>(initialSearch);
  const [eventDate, setEventDate] = useState<string>(initialDate);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedPhotographer, setSelectedPhotographer] =
    useState<NearbyPhotographerMapItem | null>(null);

  // Leaflet ships with the app. It used to come from unpkg, which the page's Content-Security-Policy refuses for scripts and
  // styles, so the map never started and the box stayed empty.
  useEffect(() => {
    let cancelled = false;
    import('leaflet')
      .then((mod) => {
        if (cancelled) return;
        window.L = (mod as { default?: unknown }).default ?? mod;
        setLeafletLoaded(true);
      })
      .catch(() => {
        // The map stays empty; the list view and the cards still work.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Detect client position via HTML5 Geolocation
  useEffect(() => {
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => {
          // Geolocation denied or unavailable; backend fallback applies
        },
        { timeout: 8000, enableHighAccuracy: true }
      );
    }
  }, []);

  // Fetch Direct Booking Map data
  const fetchMap = useCallback(async () => {
    setLoading(true);
    let photographers: NearbyPhotographerMapItem[] = [];
    let clientLat = userCoords?.lat ?? -1.9441;
    let clientLng = userCoords?.lng ?? 30.0619;
    let city = 'Kigali';
    let message = 'You are here';
    let detectedFrom = 'DEFAULT_LOCATION';

    try {
      const res = await getDirectBookingMap({
        lat: userCoords?.lat,
        lng: userCoords?.lng,
        radiusKm,
        specialty: specialty === 'all' ? undefined : specialty,
        search: search.trim() || undefined,
        eventDate: eventDate || undefined,
      });

      const data = res?.data;
      if (data && Array.isArray(data.photographers) && data.photographers.length > 0) {
        photographers = data.photographers;
        clientLat = data.clientLocation?.latitude ?? clientLat;
        clientLng = data.clientLocation?.longitude ?? clientLng;
        city = data.clientLocation?.city ?? city;
        message = data.clientLocation?.message ?? message;
        detectedFrom = data.clientLocation?.detectedFrom ?? detectedFrom;
      }
    } catch {
      // Continue to fallback
    }

    // Nobody nearby is shown as nobody nearby. Photographers used to be placed at invented spots with invented ratings here.
    const normalized: DirectBookingMapData = {
      clientLocation: {
        latitude: clientLat,
        longitude: clientLng,
        city,
        country: 'Rwanda',
        message,
        detectedFrom,
        isCurrentLocation: true,
      },
      radiusKm,
      totalNearby: photographers.length,
      totalFound: photographers.length,
      photographers,
    };

    setMapData(normalized);
    // The nearest one is introduced once. It used to come back whenever its card was closed, because closing asked the server again.
    if (photographers.length > 0 && !introduced.current) { introduced.current = true; setSelectedPhotographer(photographers[0]); }
    setLoading(false);
  }, [userCoords, radiusKm, specialty, search, eventDate]);

  useEffect(() => {
    fetchMap();
  }, [fetchMap]);

  // Initialize & update Leaflet Map
  useEffect(() => {
    if (!leafletLoaded || !mapContainerRef.current || !mapData) return;
    const L = window.L;
    if (!L) return;

    const client = mapData.clientLocation;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([client.latitude, client.longitude], 13);

      L.tileLayer(`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png${CARTO_TILE_KEY}`, {
        maxZoom: 19,
        subdomains: 'abcd',
      }).addTo(map);

      // Zoom control in bottom right
      L.control.zoom({ position: 'bottomright' }).addTo(map);

      mapInstanceRef.current = map;
      markersGroupRef.current = L.featureGroup().addTo(map);
    }

    const map = mapInstanceRef.current;
    const markersGroup = markersGroupRef.current;
    markersGroup.clearLayers();

    // 1. "You are here" Radar Marker
    const radarHtml = `
      <div class="radar-marker-wrap">
        <div class="radar-ripple"></div>
        <div class="radar-dot"></div>
        <div class="radar-badge">${escapeHtml(w.you)}</div>
      </div>
    `;

    const radarIcon = L.divIcon({
      className: '',
      html: radarHtml,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });

    clientMarkerRef.current = L.marker([client.latitude, client.longitude], {
      icon: radarIcon,
      zIndexOffset: 1000,
    }).addTo(markersGroup);

    // 2. Translucent Radius Circle
    if (circleRef.current) {
      circleRef.current.remove();
    }
    circleRef.current = L.circle([client.latitude, client.longitude], {
      radius: (mapData.radiusKm || radiusKm) * 1000,
      color: '#F20C8F',
      fillColor: '#F20C8F',
      fillOpacity: 0.06,
      weight: 1.5,
      dashArray: '5, 5',
    }).addTo(map);

    // 3. Creator Price Pills
    const bounds = L.latLngBounds([ [client.latitude, client.longitude] ]);

    mapData.photographers.forEach((p) => {
      // No priced package means no price to show. An invented "from 100,000" fallback used to stand in (BKG-09).
      const priceText = p.startingPrice ? w.from(`${p.currency || 'RWF'} ${p.startingPrice.toLocaleString('en-US')}`) : w.ask;
      const avatarSrc = safeImageUrl(p.profilePicture, initialsAvatar(p.fullName));
      const isSelected = selectedPhotographer?.photographerId === p.photographerId;

      const markerHtml = `
        <div class="creator-map-pill ${isSelected ? 'is-selected' : ''}" data-id="${escapeHtml(p.photographerId)}">
          <div class="creator-pill-content">
            <img class="creator-pill-avatar" src="${avatarSrc}" alt="${escapeHtml(p.fullName)}" />
            <span class="creator-pill-price">${escapeHtml(priceText)}</span>
            ${p.rating && p.reviewCount > 0 ? `<span class="creator-pill-rating">★ ${p.rating.toFixed(1)}</span>` : ''}
          </div>
          <div class="creator-pill-arrow"></div>
        </div>
      `;

      const pIcon = L.divIcon({
        className: '',
        html: markerHtml,
        iconSize: [140, 42],
        iconAnchor: [70, 42],
      });

      const marker = L.marker([p.latitude, p.longitude], { icon: pIcon }).addTo(markersGroup);
      const avatar = marker.getElement()?.querySelector('img');
      avatar?.addEventListener('error', () => { avatar.src = initialsAvatar(p.fullName); }, { once: true });
      bounds.extend([p.latitude, p.longitude]);

      marker.on('click', () => {
        setSelectedPhotographer(p);
        map.panTo([p.latitude, p.longitude], { animate: true, duration: 0.6 });
      });
    });

    if (mapData.photographers.length > 0) {
      map.fitBounds(bounds.pad(0.18));
    }
  }, [leafletLoaded, mapData, radiusKm, selectedPhotographer?.photographerId]);

  const handleRecenter = () => {
    if (!mapInstanceRef.current || !mapData) return;
    const client = mapData.clientLocation;
    mapInstanceRef.current.flyTo([client.latitude, client.longitude], 13, { duration: 0.8 });
  };

  const near = mapData?.totalNearby ?? mapData?.photographers?.length ?? 0;
  const p = selectedPhotographer;
  return (
    <div className={`mv ${className}`}>
      <div ref={mapContainerRef} className="mv-map" />
      <div className="mv-top">
        <p role="status">{loading && !mapData ? w.looking : <><b>{w.near(near)}</b> {mapData?.clientLocation?.city || 'Kigali'}</>}</p>
        <div role="group" aria-label={w.radius}>{RADIUS_OPTIONS.map((r) => <button key={r} type="button" aria-pressed={radiusKm === r} onClick={() => setRadiusKm(r)}>{r} km</button>)}</div>
        <button type="button" className="mv-here" aria-label={w.here} title={w.here} onClick={handleRecenter}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg></button>
      </div>
      {p && (
        <article className="mv-card">
          <button type="button" className="mv-x" aria-label={w.close} onClick={() => setSelectedPhotographer(null)}><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m2 2 12 12M14 2 2 14" /></svg></button>
          <img src={p.profilePicture || initialsAvatar(p.fullName)} alt="" width={92} height={116} onError={(e) => { const f = initialsAvatar(p.fullName); if (e.currentTarget.src !== f) e.currentTarget.src = f; }} />
          <div>
            <h3>{p.fullName}</h3>
            <p>{[p.distanceFormatted || `${p.distanceKm} km`, (p.specialties ?? []).slice(0, 2).join(', ')].filter(Boolean).join(' · ')}</p>
            {p.reviewCount > 0 && <p><b>★ {p.rating.toFixed(1)}</b> ({p.reviewCount})</p>}
            <p className="mv-price">{p.startingPrice ? w.from(`${p.currency || 'RWF'} ${p.startingPrice.toLocaleString('en-US')}`) : w.ask}</p>
            <div><button type="button" className="ln-btn ln-btn-2 ln-btn-pink" onClick={() => onBookPhotographer?.(p.photographerId)}>{w.book}</button><Link className="ln-text" href={`/user/photographers/view-profile?id=${p.photographerId}`}>{w.profile}</Link></div>
          </div>
        </article>
      )}
    </div>
  );
}
