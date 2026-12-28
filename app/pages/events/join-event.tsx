'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Navbar from '../../components/navbar';
import { getPublicEvents, getPublicEventById, type PublicEvent } from '@/lib/APIs/public';
import { validateStreamToken } from '@/lib/APIs/streams/route';

// Event type used by this page's UI
interface EventItem {
  id: string;
  title: string;
  image: string;
  category: string;
  date: string;
  time: string;
  location: string;
  status: string;
  price: string;
  currency: string;
  attendees: number;
}

function formatTime12h(t: string): string {
  const [h, m] = t.split(':');
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 || 12;
  return `${h12}:${m} ${ampm}`;
}

// Map API PublicEvent to local EventItem
function mapPublicEvent(e: PublicEvent): EventItem {
  const price = e.price && e.price > 0 ? `${e.price.toLocaleString()} ${e.streamFeeCurrencyAbbreviation || 'RWF'}` : 'Free';
  const start = e.startTime ? formatTime12h(e.startTime) : null;
  const end = e.endTime ? formatTime12h(e.endTime) : null;
  const time = start ? (end ? `${start} - ${end}` : start) : 'TBD';
  return {
    id: e.id,
    title: e.title,
    image: e.eventPhoto || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=500&q=80',
    category: e.eventCategory?.name || e.eventTags?.split(',')[0] || 'Event',
    date: e.eventDate || '',
    time,
    location: e.location || 'TBD',
    status: e.eventStatus || 'UPCOMING',
    price,
    currency: e.streamFeeCurrencyAbbreviation || 'RWF',
    attendees: 0,
  };
}

// Placeholder shown while loading (first item only, for structure)
const placeholderEvent: EventItem = {
  id: '0',
  title: 'Loading events...',
  image: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?w=500&q=80',
  category: 'Sports',
  date: '',
  time: '',
  location: '',
  status: 'UPCOMING',
  price: 'Free',
  currency: 'RWF',
  attendees: 0,
};
// eventsData removed - replaced by real API calls

const invite = (token: string | null) => (token ? `&inviteToken=${encodeURIComponent(token)}` : '');
const passPage = (id: string, token: string | null) => `/user/events/join-package?id=${encodeURIComponent(id)}${invite(token)}`;
const streamPage = (id: string, token: string | null) => `/user/events/live-stream?eventId=${encodeURIComponent(id)}${invite(token)}`;

// Helper to parse price string to number (e.g., "15,000 RWF" -> 15000)
const parsePrice = (priceStr: string): number => {
  if (priceStr.toLowerCase() === 'free') return 0;
  const numStr = priceStr.replace(/[^0-9]/g, '');
  return parseInt(numStr, 10) || 0;
};

export default function JoinEvent() {
  const [eventLink, setEventLink] = useState('');
  const [isMobile, setIsMobile] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  // True when arriving with an event and a package: the page only passes them on.
  const [leaving, setLeaving] = useState(!!(searchParams.get('id') && searchParams.get('package')));

  // True when arriving from view-event for a free LIVE event (id present, no package param)
  const freeEventId = (!searchParams.get('package') && searchParams.get('id')) ? searchParams.get('id') : null;

  // Free event token flow state
  const [streamToken, setStreamToken] = useState('');
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [freeEventCover, setFreeEventCover] = useState<string | null>(null);
  const [freeEventTitle, setFreeEventTitle] = useState<string | null>(null);

  // Real events from API
  const [eventsData, setEventsData] = useState<EventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);

  // Detect screen size for responsive adjustments
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    handleResize(); // Initial check
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fetch cover image for free event flow
  useEffect(() => {
    if (!freeEventId) return;
    getPublicEventById(freeEventId).then(res => {
      if (res.success && res.data) {
        setFreeEventCover(res.data.eventPhoto || null);
        setFreeEventTitle(res.data.title || null);
      }
    }).catch(() => {});
  }, [freeEventId]);

  // Fetch real events from API
  useEffect(() => {
    const fetchEvents = async () => {
      setEventsLoading(true);
      try {
        const response = await getPublicEvents({ size: 50, sortDirection: 'desc' });
        if (response.success && response.data) {
          const data = response.data as unknown as Record<string, unknown>;
          const content = data?.content
            ? (data.content as PublicEvent[])
            : [];
          setEventsData(content.map(mapPublicEvent));
        }
      } catch {
        // Failed to fetch - eventsData stays empty
      } finally {
        setEventsLoading(false);
      }
    };
    fetchEvents();
  }, []);

  // Somebody who comes with an event and a package goes straight on: to the stream when it is free, and when it costs something to the
  // page that sells the pass, with the payment window every other payment uses. This page used to show a payment form of its own that
  // asked for a number and a network and then sent neither, so nobody could pay on it.
  useEffect(() => {
    const id = searchParams.get('id');
    if (!id || !searchParams.get('package')) return;
    let gone = false;
    getPublicEventById(id).then((res) => {
      if (gone) return;
      if (!res.success || !res.data) { setLeaving(false); return; }
      router.replace((res.data.price ?? 0) > 0 ? passPage(id, searchParams.get('inviteToken')) : streamPage(id, searchParams.get('inviteToken')));
    }).catch(() => { if (!gone) setLeaving(false); });
    return () => { gone = true; };
  }, [searchParams, router]);

  const handleTokenJoin = async () => {
    if (!streamToken.trim() || !freeEventId) return;
    setTokenLoading(true);
    setTokenError('');
    try {
      const res = await validateStreamToken(freeEventId, streamToken.trim());
      if (res.success) {
        router.push(`/user/events/live-stream?eventId=${freeEventId}&inviteToken=${encodeURIComponent(streamToken.trim())}`);
      } else {
        setTokenError(res.error || 'Invalid token. Please check your invite code and try again.');
      }
    } catch {
      setTokenError('Something went wrong. Please try again.');
    } finally {
      setTokenLoading(false);
    }
  };

  const handleJoin = () => {
    // Only proceed if event link is filled in
    if (eventLink.trim()) {
      // Try to find event by ID or by title match
      const inputValue = eventLink.trim();

      // Find event by ID or by partial title match
      const event = eventsData.find(e =>
        e.id === inputValue ||
        e.title.toLowerCase().includes(inputValue.toLowerCase())
      );

      if (event) {
        const fee = parsePrice(event.price);
        router.push(event.status.toUpperCase() === 'ONGOING' && fee > 0 ? passPage(event.id, null) : streamPage(event.id, null));
      } else {
        // Event not found - proceed directly
        router.push('/user/events/live-stream');
      }
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        position: 'relative',
        overflowX: 'hidden',
        overflowY: 'auto',
      }}
    >
      {/* Background image */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: freeEventCover ? `url(${encodeURI(freeEventCover)})` : 'url(/arms.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          filter: freeEventCover ? undefined : 'brightness(0.2)',
        }}
      />
      {/* Cinematic gradient overlay - top to bottom */}
      {freeEventCover && (
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(14,14,16,0.92) 0%, rgba(14,14,16,0.82) 25%, rgba(14,14,16,0.7) 50%, rgba(14,14,16,0.88) 74%, rgba(14,14,16,0.96) 88%, #0e0e10 100%)' }} />
      )}
      {/* Dark overlay for fallback /arms.png */}
      {!freeEventCover && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)' }} />}

      {/* Content container */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Navbar */}
        <Navbar />

        {/* Main content - centered */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isMobile ? '24px 16px' : '48px 16px',
          }}
        >
          {leaving ? (
            /* On the way to the stream, or to the page that sells the pass */
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '300px',
              gap: '16px',
            }}>
              <div style={{
                width: '52px',
                height: '52px',
                border: '4px solid rgba(255,255,255,0.1)',
                borderTop: '4px solid #10b981',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
              }} />
              <p style={{ color: '#9ca3af', fontSize: '16px', margin: 0 }}>
                One moment...
              </p>
            </div>
          ) : (
            /* ORIGINAL CONTENT for UPCOMING/free/small events */
            <div
              style={{
                width: '100%',
                maxWidth: isMobile ? '100%' : '576px',
                textAlign: 'center',
                padding: isMobile ? '0 8px' : '0',
              }}
            >
              {/* Main heading */}
              <h1
                style={{
                  fontSize: isMobile ? 'clamp(1.75rem, 8vw, 2.5rem)' : '3rem',
                  fontWeight: 'bold',
                  color: 'white',
                  marginBottom: freeEventTitle ? '8px' : isMobile ? '16px' : '24px',
                  lineHeight: '1.2',
                  fontFamily: "'Pragati Narrow', sans-serif",
                }}
              >
                {freeEventTitle ?? 'Live Moments, Shared Instantly'}
              </h1>
              {freeEventTitle && (
                <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: isMobile ? '0.875rem' : '1rem', marginBottom: isMobile ? '24px' : '36px', fontFamily: "'Pragati Narrow', sans-serif" }}>
                  Enter the invite token shared by your host to join the live stream
                </p>
              )}

              {/* Description */}
              <div
                style={{
                  color: 'white',
                  fontSize: isMobile ? '0.875rem' : '1rem',
                  marginBottom: isMobile ? '32px' : '48px',
                  fontFamily: "'Pragati Narrow', sans-serif",
                }}
              >
                <p style={{ marginBottom: '4px' }}>
                  Stream Your Event In Real-Time And Let Remote Guests Celebrate With You
                </p>
                <p>Through Reactions, Wishes, And Gifts, No Matter Where They Are.</p>
              </div>

              {/* Join section */}
              <div style={{ marginTop: isMobile ? '8px' : '16px' }}>
                <h2
                  style={{
                    fontSize: isMobile ? 'clamp(1.375rem, 6vw, 1.875rem)' : '1.875rem',
                    fontWeight: '600',
                    color: 'white',
                    marginBottom: isMobile ? '16px' : '24px',
                    fontFamily: "'Pragati Narrow', sans-serif",
                  }}
                >
                  {freeEventId ? 'Enter Your Stream Invite Token' : 'Join Live Now'}
                </h2>

                {/* Error message for token validation */}
                {freeEventId && tokenError && (
                  <p style={{ color: '#f87171', fontSize: '14px', marginBottom: '12px', textAlign: 'center' }}>
                    <i className="bi bi-exclamation-circle-fill" style={{ marginRight: 6 }}></i>{tokenError}
                  </p>
                )}

                {/* Input field */}
                <input
                  type="text"
                  placeholder={freeEventId ? 'Enter invite token from your host' : 'Enter Event Link or Host ID from your event host'}
                  value={freeEventId ? streamToken : eventLink}
                  onChange={(e) => freeEventId ? setStreamToken(e.target.value) : setEventLink(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && freeEventId) handleTokenJoin(); }}
                  style={{
                    width: '100%',
                    padding: isMobile ? '10px 16px' : '12px 20px',
                    borderRadius: isMobile ? '12px' : '16px',
                    color: '#000000',
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    border: 'none',
                    textAlign: 'center',
                    fontSize: isMobile ? '0.875rem' : '1.1rem',
                    marginBottom: isMobile ? '12px' : '16px',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                    outline: 'none',
                    fontFamily: "'Pragati Narrow', sans-serif",
                    boxSizing: 'border-box',
                  }}
                />

                {/* Terms text */}
                <p
                  style={{
                    color: 'white',
                    fontSize: isMobile ? '0.75rem' : '0.9rem',
                    paddingTop: isMobile ? '6px' : '8px',
                    paddingBottom: isMobile ? '6px' : '8px',
                    marginBottom: isMobile ? '12px' : '16px',
                    fontFamily: "'Pragati Narrow', sans-serif",
                    lineHeight: '1.4',
                  }}
                >
                  By clicking "Join", you agree to our{' '}
                  <a
                    href="/user/terms-of-service"
                    style={{
                      textDecoration: 'underline',
                      color: 'white',
                    }}
                  >
                    Terms of Service
                  </a>
                  {' '}and{' '}
                  <a
                    href="/user/privacy-policy"
                    style={{
                      textDecoration: 'underline',
                      color: 'white',
                    }}
                  >
                    Privacy Statement
                  </a>
                </p>

                {/* Join button */}
                <button
                  onClick={freeEventId ? handleTokenJoin : handleJoin}
                  disabled={freeEventId ? tokenLoading : false}
                  style={{
                    width: '100%',
                    maxWidth: isMobile ? '100%' : '384px',
                    margin: '0 auto',
                    display: 'block',
                    backgroundColor: (freeEventId ? streamToken : eventLink) ? '#039130' : 'white',
                    color: (freeEventId ? streamToken : eventLink) ? '#FFFFFF' : '#374151',
                    fontWeight: '600',
                    padding: isMobile ? '10px 24px' : '12px 32px',
                    borderRadius: isMobile ? '12px' : '16px',
                    border: 'none',
                    cursor: tokenLoading ? 'not-allowed' : 'pointer',
                    fontSize: isMobile ? '0.9375rem' : '1rem',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                    transition: 'all 0.3s ease',
                    fontFamily: "'Pragati Narrow', sans-serif",
                    boxSizing: 'border-box',
                    opacity: tokenLoading ? 0.7 : 1,
                  }}
                  onMouseEnter={(e) => {
                    if (freeEventId ? streamToken : eventLink) {
                      e.currentTarget.style.backgroundColor = '#027a28';
                    } else {
                      e.currentTarget.style.backgroundColor = '#f3f4f6';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (freeEventId ? streamToken : eventLink) {
                      e.currentTarget.style.backgroundColor = '#039130';
                    } else {
                      e.currentTarget.style.backgroundColor = 'white';
                    }
                  }}
                >
                  {tokenLoading ? 'Verifying...' : (freeEventId ? 'Join Stream' : 'Join')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CSS Keyframes for animations */}
      <style jsx>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
        @keyframes discountBadgeBounce {
          0%, 100% {
            transform: rotate(0deg) scale(1);
          }
          12% {
            transform: rotate(-4deg) scale(1.4);
          }
          24% {
            transform: rotate(4deg) scale(1.3);
          }
          36% {
            transform: rotate(-3deg) scale(1.35);
          }
          48% {
            transform: rotate(3deg) scale(1.25);
          }
          60%, 100% {
            transform: rotate(0deg) scale(1);
          }
        }
        .discount-badge-bounce {
          animation: discountBadgeBounce 1.8s ease-in-out infinite;
          transform-origin: center center;
        }
      `}</style>

    </div>
  );
}
