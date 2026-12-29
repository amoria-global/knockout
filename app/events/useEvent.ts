'use client';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getPublicEventById, type PublicEvent } from '@/lib/APIs/public';
import { registerAnonymousViewer } from '@/lib/APIs/streams/anonymous-viewer';
import { setAppTarget } from '@/lib/appInstall/target';
import { showVerifyAccess } from '@/lib/events/verifyAccess';
import { getDeviceId } from '@/lib/fingerprint';
import { displayPriceFor, getEffectivePrice, type EffectivePrice } from '@/lib/geoPricing';
import { useLive } from '@/lib/live/liveNow';
import { regionBlockFromEvent } from '@/lib/regionBlock';
import { classifyEventLoadError, type EventLoadFailure } from '../user/events/view-event/loadError';
import type { EventCopy } from './eventCopy';
import { needsCode, photosOf, stateOf } from './facts';

export interface GroupPassInfo { code: string; viewerCount?: number; usedSlots?: number; remainingSlots?: number; expiresAt?: string; emailRestricted?: boolean; invitedViewers?: { email: string; name?: string | null; status: string }[] }
/** Which window is open. */
export type Open = null | 'paid' | 'code' | 'who' | 'pass' | 'reserved' | 'place';
const api = () => (process.env.NODE_ENV === 'production' ? '/api/proxy' : process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com');
const kept = (key: string) => { try { return localStorage.getItem(key) || ''; } catch { return ''; } };
const keep = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* private mode: the address of the stream carries it */ } };
const post = (path: string, body: unknown) => fetch(`${api()}/api/remote/public/streams/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const roomOf = (id: string, viewer = kept(`anonymousViewer_${id}`)) => `/user/events/live-stream?eventId=${id}${viewer ? `&viewerId=${viewer}` : ''}`;

/**
 * Everything the page of one event knows and does: the event and its price for this visitor, whether they have a seat, and the ways in
 * (free, with a pass, with a pass bought before, with the code of a group). The rules are those of the page before it:
 *  - a seat needs proof on this device besides the server's word, since that word can be stale for somebody who is signed in;
 *  - a place that is kept out sees no price and no way to pay, but somebody who paid before the limit is let in by the server;
 *  - somebody with a seat is led into a live event after five seconds, unless they want to stay.
 */
export function useEvent(id: string | null, initial: PublicEvent | null, c: EventCopy) {
  const query = useSearchParams(), live = useLive();
  const [e, setE] = useState<PublicEvent | null>(initial), [failure, setFailure] = useState<EventLoadFailure | null>(id ? null : 'not-found'), [geo, setGeo] = useState<EffectivePrice | null>(null);
  // The event comes with the page, but only this browser can ask whether its visitor has paid. Until then nothing on the page can be
  // pressed, so that nobody who has a pass is sold another one.
  const [checked, setChecked] = useState(!initial);
  const [place, setPlace] = useState<{ allowed: boolean; where: string } | null>(null), [open, setOpen] = useState<Open>(null), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [good, setGood] = useState('');
  const [proof, setProof] = useState(false), [code, setCode] = useState(''), [group, setGroup] = useState<{ restricted: boolean; mail: string }>({ restricted: false, mail: '' }), [pass, setPass] = useState<GroupPassInfo | null>(null), [left, setLeft] = useState<number | null>(null);

  useEffect(() => { setAppTarget(id ? `scan/${encodeURIComponent(id)}` : null); return () => setAppTarget(null); }, [id]);
  const load = useCallback(async () => {
    if (!id) return;
    // The device's own mark lets the server see that a guest has paid.
    const r = await getPublicEventById(id, await getDeviceId().catch(() => undefined)).catch(() => null);
    if (r?.success && r.data) { setE(r.data); setFailure(null); } else if (!initial) setFailure(classifyEventLoadError(r?.error, !r).kind);
    setChecked(true);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!id) return;
    void load();
    let gone = false;
    getEffectivePrice(id).then((x) => { if (!gone) setGeo(x); }).catch(() => {});
    fetch(`${(process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/$/, '')}/api/remote/events/${id}/geo-check`).then((r) => (r.ok ? r.json() : null)).then((x) => {
      if (gone || !x) return;
      const land = String(x.userCountry ?? ''), name = /^[A-Za-z]{2}$/.test(land) ? new Intl.DisplayNames(['en'], { type: 'region' }).of(land.toUpperCase()) ?? land : land;
      setPlace({ allowed: x.allowed !== false, where: [x.userCity !== 'Unknown' && x.userCity, name].filter(Boolean).join(', ') });
    }).catch(() => { /* without an answer nobody is kept out here; the server still decides at the payment */ });
    return () => { gone = true; };
  }, [id, load]);
  // An event that begins, or ends, while somebody has the page open changes the page.
  const fresh = live.events?.find((x) => x.id === id), was = e && stateOf(e), is = fresh && stateOf(fresh);
  useEffect(() => { if (is && was && is !== was) void load(); }, [is, was, load]);
  // On a slow line the list is often here before the event itself: what it knows is shown meanwhile.
  useEffect(() => { if (fresh) setE((x) => x ?? fresh); }, [fresh]);
  // A visit that expired in the background makes somebody a guest; it does not take the page away from them.
  useEffect(() => { const stop = (x: Event) => x.preventDefault(); window.addEventListener('auth:session-expired', stop); return () => window.removeEventListener('auth:session-expired', stop); }, []);
  useEffect(() => { if (e?.id) setProof(['anonymousViewer_', 'groupCode_', 'connekyt:purchased_'].some((k) => !!kept(k + e.id))); }, [e?.id]);

  const state = e ? stateOf(e) : null, price = e ? displayPriceFor(e, geo) : null, paid = !!price?.paid, currency = geo?.currencyAbbreviation || e?.streamFeeCurrencyAbbreviation || 'RWF';
  const seat = !!e?.hasPurchasedAccess && proof, shut = place?.allowed === false && state === 'UPCOMING', block = e ? regionBlockFromEvent(e) : null;
  useEffect(() => { if (shut) setOpen((o) => o ?? 'place'); }, [shut]);
  /** True, with the reason on the screen, when this place is kept out. */
  const kept_out = () => { if (shut) setOpen('place'); return shut; };
  const show = (o: Open) => { setWrong(''); setGood(''); if ((o === 'paid' || o === 'code') && kept_out()) return; setOpen(o); };

  // Back from paying: ?reserved=1. The mark leaves the address when the window closes, so that a reload does not celebrate again.
  const asked = query.toString(), first = useRef(true);
  useEffect(() => { if (new URLSearchParams(asked).get('reserved') === '1') setOpen('reserved'); }, [asked]);
  const close = () => {
    if (busy) return;
    if (open === 'reserved') { const u = new URL(window.location.href); u.searchParams.delete('reserved'); u.searchParams.delete('group'); window.history.replaceState(window.history.state, '', u); }
    setOpen(null); setWrong(''); setGood('');
  };

  const readPass = useCallback(async () => {
    const viewer = kept(`anonymousViewer_${id}`);
    if (!id || !viewer) return;
    const r = await fetch(`${api()}/api/remote/public/streams/${id}/group-access/my-code?viewerId=${encodeURIComponent(viewer)}&deviceFingerprint=${encodeURIComponent(await getDeviceId())}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (r?.action === 1 && r.data?.code) setPass(r.data);
  }, [id]);
  useEffect(() => { if (e?.hasPurchasedAccess) void readPass(); }, [e?.hasPurchasedAccess, readPass]);

  /** Runs one question to the server with the window held, and says so when nobody answers. */
  const hold = async (job: () => Promise<void>) => { setBusy(true); setWrong(''); try { await job(); } catch { setWrong(c.offline); } finally { setBusy(false); } };
  const enter = (viewer: string | undefined, name: string) => {
    if (viewer) { keep(`anonymousViewer_${id}`, viewer); keep(`anonymousViewerName_${id}`, name); }
    window.location.href = roomOf(id!, viewer ?? '');
  };

  /** Somebody who paid before, on another device or in another browser. */
  const claim = (name: string, mail: string, phone: string) => {
    if (!name) { setWrong(c.needName); return; }
    if (!mail && !phone) { setWrong(c.needContact); return; }
    if (mail && !MAIL.test(mail)) { setWrong(c.badMail); return; }
    void hold(async () => {
      const r = await registerAnonymousViewer(id!, { name, email: mail || `placeholder-${Date.now()}@noemail.local`, phone: phone || '0000000000', deviceFingerprint: await getDeviceId() });
      const d = r.data as { status?: string; viewerId?: string } | undefined;
      if (!r.success) setWrong(r.error || c.fail);
      else if (['ACCESS_GRANTED', 'DEVICE_CONFLICT', 'DEVICE_MISMATCH'].includes(d?.status ?? '')) enter(d?.viewerId, name);
      else setWrong(c.noPayment);
    });
  };
  /** The code of a group: first whether it is good, then who comes. */
  const useCode = useCallback((typed: string) => {
    const t = typed.trim();
    if (!t) { setWrong(c.needCode); return; }
    setCode(t);
    void hold(async () => {
      const r = await post(`${id}/validate-group-code`, { inviteCode: t }), m = String(r.message ?? '');
      if (r.action !== 1) { setWrong(/not shared with/.test(m) ? c.codeOther : /viewer limit/.test(m) ? c.codeFull : /expired/.test(m) ? c.codeOld : /Invalid/.test(m) || !m ? c.codeBad : m); setOpen('code'); return; }
      setGroup({ restricted: r.data?.emailRestricted === true, mail: r.data?.authorizedEmail || '' });
      setOpen('who');
    });
  }, [id, c]); // eslint-disable-line react-hooks/exhaustive-deps
  const join = (name: string, mail: string) => {
    if (!name) { setWrong(c.needName); return; }
    if (!MAIL.test(mail)) { setWrong(mail ? c.badMail : c.needMail); return; }
    void hold(async () => {
      const r = await post(`${id}/identify-group-viewer`, { inviteCode: code, name, email: mail, deviceFingerprint: await getDeviceId() }), m = String(r.message ?? '');
      if (r.action === 1 && r.status === 'ACCESS_GRANTED') enter(r.viewerId, name);
      else setWrong(/different email/.test(m) ? c.codeOther : /viewer limit/.test(m) ? c.codeFull : /expired|Invalid/.test(m) ? c.codeOld : m || c.fail);
    });
  };
  // The link in an invitation carries the code: ?groupCode=...
  const invited = query.get('groupCode');
  useEffect(() => { if (invited && e && first.current) { first.current = false; useCode(invited); } }, [invited, e, useCode]);
  const invite = (mail: string) => {
    const viewer = kept(`anonymousViewer_${id}`);
    if (!MAIL.test(mail)) { setWrong(c.badMail); return; }
    if (!viewer) { setWrong(c.fail); return; }
    setGood('');
    void hold(async () => {
      const r = await post(`${id}/group-access/invite`, { viewerId: viewer, deviceFingerprint: await getDeviceId(), email: mail });
      if (r.action !== 1) { setWrong(r.message || c.fail); return; }
      setGood(c.invited(mail)); void readPass();
    });
  };

  // Led in. Five seconds, on the wall, with a way to stay.
  const ready = state === 'LIVE' && seat, stayed = useRef(false);
  useEffect(() => { setLeft(ready && !stayed.current ? 5 : null); }, [ready]);
  useEffect(() => {
    if (left === null) return;
    if (left <= 0) { window.location.href = roomOf(id!); return; }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left, id]);

  /** The one thing to do here. */
  const way: { say: string; href: string } | 'remind' | 'seat' | null = !e || !id ? null
    : state === 'CANCELLED' ? null : state === 'ENDED' ? { say: c.photos, href: photosOf(e) }
      : state === 'LIVE' ? (!paid ? { say: c.watchFree, href: needsCode(e) ? `/user/events/join-event?id=${id}` : roomOf(id) } : seat ? { say: c.enter, href: roomOf(id) } : { say: c.buyLive, href: `/user/events/join-package?id=${id}` })
        : !paid ? 'remind' : seat ? 'seat' : { say: c.reserve, href: `/user/events/join-package?id=${id}` };
  const go = (href: string) => { if (state !== 'ENDED' && kept_out()) return; window.location.href = href; };

  return {
    e, state, checked, coded: !!e && !paid && needsCode(e), failure, retry: () => { setFailure(null); void load(); }, block, place, price: price?.price ?? 0, paid, currency, seat, way, go, viewers: id ? live.viewers[id] : undefined, others: (live.events ?? []).filter((x) => x.id !== id),
    open, show, close, busy, wrong, setWrong, good, code, group, pass, claim, useCode, join, invite, wasGroup: query.get('group') === '1', wishes: query.get('tab') === 'wishes',
    left, stay: () => { stayed.current = true; setLeft(null); }, mayClaim: !!e && showVerifyAccess({ isPaid: paid, hasPurchasedAccess: seat, isCompleted: state === 'ENDED', isCancelled: state === 'CANCELLED' }),
  };
}
export type OneEvent = ReturnType<typeof useEvent>;
