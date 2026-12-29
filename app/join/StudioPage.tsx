'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { persistPhotographerProfile } from '@/lib/photographer/persist-profile';
import { getDashboardUrlWithToken } from '@/lib/utils/dashboard-url';
import { useAuth } from '../providers/AuthProvider';
import Studio from './Studio';

/** The studio at an address of its own, for the dashboard, the app and the mails: whoever is signed in goes on where they stopped, and back to the dashboard after it. */
export default function StudioPage() {
  const { user, isAuthenticated, isLoading } = useAuth(), router = useRouter(), kind = (user?.customerType ?? '').toLowerCase(), mine = kind === 'photographer' || kind === 'videographer';
  const home = () => { window.location.href = getDashboardUrlWithToken(user?.customerType) || '/user/photographers'; };
  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) router.replace(`/user/auth/login?redirect=${encodeURIComponent('/user/studio')}`); else if (!mine) router.replace('/user/photographers');
  }, [isLoading, isAuthenticated, mine, router]);
  if (isLoading || !user || !mine) return <div className="ln" style={{ minHeight: '100svh', background: '#0b0508' }} role="status" />;
  const who = { firstName: user.firstName, lastName: user.lastName, phone: user.phone ?? '' };
  return <Studio isOpen onClose={home} onComplete={home} onFinalize={(p) => persistPhotographerProfile(p, who)} {...who} prefillFromServer serverSync />;
}
