'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getCurrencies, getPublicEventById, type PublicEvent } from '@/lib/APIs/public';
import { anonymousDeviceCheck, checkAnonymousAccessStatus, confirmAnonymousPayment, registerAnonymousViewer } from '@/lib/APIs/streams/anonymous-viewer';
import { generateGroupAccess, redeemGroupCode } from '@/lib/APIs/streams/route';
import { getDeviceId } from '@/lib/fingerprint';
import { displayPriceFor, getEffectivePrice, type EffectivePrice } from '@/lib/geoPricing';
import { useAuth } from '../providers/AuthProvider';
import { classifyEventLoadError, type EventLoadFailure } from '../user/events/view-event/loadError';
import { needsCode, stateOf } from './facts';
import type { PassCopy } from './passCopy';

const RWF = '490c5ab1-a150-459e-be6b-d45131a1e13a', MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export interface GroupCode { code: string; until: string | null; people: number; refid: string | null; left: number; invited: string[] }
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode or full: the server knows */ } };

/**
 * Buying a pass. The rules, each of them learnt the hard way:
 *  - a guest is registered before they pay, so the payment belongs to a viewer, and whoever paid before is let in instead of paying again;
 *  - a group is always paid for as a viewer, also by somebody who is signed in: only that way counts the seats. The way for accounts charges
 *    one seat whatever was chosen, and the code of the group is refused afterwards;
 *  - the price of a group is worked out again by the server from the number of people; what stands here is only what it will say;
 *  - after paying, this device keeps the proof the event's page asks for, and only an event that is live now leads into the room;
 *  - the code of a group comes from the server alone. When it does not come at once it can be asked for again with the same payment.
 */
export function usePass(id: string | null, c: PassCopy) {
  const query = useSearchParams(), router = useRouter(), { isAuthenticated } = useAuth(), token = query.get('inviteToken') || '';
  const [e, setE] = useState<PublicEvent | null>(null), [failure, setFailure] = useState<EventLoadFailure | null>(id ? null : 'not-found'), [geo, setGeo] = useState<EffectivePrice | null>(null), [priced, setPriced] = useState(false);
  const [people, setPeople] = useState(1), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [note, setNote] = useState(''), [asGuest, setAsGuest] = useState(false);
  const [viewer, setViewer] = useState(''), [paying, setPaying] = useState(false), [gift, setGift] = useState(0), [open, setOpen] = useState<null | 'taken' | 'group' | 'code'>(null), [group, setGroup] = useState<GroupCode | null>(null), [due, setDue] = useState<{ refid: string; people: number } | null>(null), [currencyIds, setCurrencyIds] = useState<Record<string, string>>({});
  const guest = !isAuthenticated || asGuest, mail = useRef('');

  const load = useCallback(async () => {
    if (!id) return;
    setFailure(null);
    const [r, g] = await Promise.all([getPublicEventById(id).catch(() => null), getEffectivePrice(id).catch(() => null)]);
    setGeo(g); setPriced(true);
    if (r?.success && r.data) setE(r.data); else setFailure(classifyEventLoadError(r?.error, !r).kind);
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { getCurrencies().then((r) => { if (r.success && r.data) setCurrencyIds(Object.fromEntries(r.data.map((x) => [x.code, x.id]))); }).catch(() => {}); }, []);
  // Somebody whose visit expired while they were choosing goes on as a guest; nothing they chose is lost.
  useEffect(() => { const stop = (x: Event) => { x.preventDefault(); setPaying(false); setAsGuest(true); setNote(c.expired); }; window.addEventListener('auth:session-expired', stop); return () => window.removeEventListener('auth:session-expired', stop); }, [c]);

  const state = e ? stateOf(e) : null, live = state === 'LIVE', fee = e ? displayPriceFor(e, geo) : null, off = e?.groupDiscountPercentage || 0;
  const currency = geo?.currencyAbbreviation || e?.streamFeeCurrencyAbbreviation || (e as { packageCurrencyAbbreviation?: string } | null)?.packageCurrencyAbbreviation || 'RWF';
  const each = fee?.price ?? 0, amount = people > 1 ? Math.round(each * (1 - off / 100) * people) : each, saved = people > 1 ? Math.max(0, each * people - amount) : 0;
  const room = useCallback((more = '') => `/user/events/live-stream?eventId=${id}${more}`, [id]), page = `/user/events/view-event?id=${id}`;

  // What is over, cancelled or free is not sold here.
  useEffect(() => {
    if (!e || !priced || !state || geo?.block) return;
    if (state === 'ENDED' || state === 'CANCELLED') { router.replace(page); return; }
    if (fee?.paid) return;
    if (!token) { router.replace(live ? (needsCode(e) ? `/user/events/join-event?id=${id}` : room()) : page); return; }
    // An invitation to a free event. A guest gives their name on the event's page; somebody who is signed in goes straight in.
    if (guest) { router.replace(`${page}&groupCode=${encodeURIComponent(token)}`); return; }
    let name = 'Viewer';
    try { const u = JSON.parse(read('authUser') || '{}'); name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || name; } catch { /* it stays "Viewer" */ }
    redeemGroupCode(id!, { inviteCode: token, viewerUsername: name }).then((r) => { router.replace(r.success && r.data ? room(`&inviteToken=${encodeURIComponent(token)}`) : `${page}&groupCode=${encodeURIComponent(token)}`); }).catch(() => router.replace(page));
  }, [e, priced, state, geo, guest]); // eslint-disable-line react-hooks/exhaustive-deps

  // Somebody who has a pass on this device does not stand here a second time.
  useEffect(() => {
    if (!e || !guest) return;
    const known = read(`anonymousViewer_${e.id}`);
    if (!known) return;
    let gone = false;
    getDeviceId().then((f) => checkAnonymousAccessStatus(e.id, f, known)).then((r) => { if (!gone && r.success && r.data?.hasAccess) router.push(stateOf(e) === 'LIVE' ? room() : page); }).catch(() => { /* unknown: they can still buy, and the server says so if they have one */ });
    return () => { gone = true; };
  }, [e, guest]); // eslint-disable-line react-hooks/exhaustive-deps
  // A group code that was bought on this device and still has seats.
  useEffect(() => {
    if (!id) return;
    try {
      const g = JSON.parse(read(`groupCode_${id}`) || 'null');
      if (g && g.expiry && new Date(g.expiry) > new Date()) { const left = g.remainingInvites ?? Math.max(0, (g.people || 0) - 1); setGroup({ code: g.code, until: g.expiry, people: g.people, refid: g.refid ?? null, left, invited: g.invitedEmails || [] }); if (left > 0) setOpen('group'); }
      else if (g) localStorage.removeItem(`groupCode_${id}`);
      const d = JSON.parse(read(`groupDue_${id}`) || 'null');
      if (d?.refid && !g) { setDue(d); setOpen('code'); }
    } catch { /* what cannot be read is not used */ }
  }, [id]);

  const start = async (name: string, address: string) => {
    if (!e || busy) return;
    setWrong('');
    if (!guest && people < 2) { setGift(0); setPaying(true); return; }
    if (!guest) {
      try { const u = JSON.parse(read('authUser') || '{}'); name = `${u.firstName || ''} ${u.lastName || ''}`.trim(); address = String(u.email || '').trim().toLowerCase(); } catch { /* asked for below */ }
      if (!name || !MAIL.test(address)) { setAsGuest(true); setNote(c.whoGroup); return; }
    }
    if (!name) { setWrong(c.needName); return; }
    if (!MAIL.test(address)) { setWrong(c.badMail); return; }
    setBusy(true); mail.current = address;
    try {
      const r = await registerAnonymousViewer(e.id, { name, email: address, deviceFingerprint: await getDeviceId() }), d = r.data as { status?: string; viewerId?: string } | undefined;
      if (!r.success) { setWrong(r.error || c.fail); return; }
      if (d?.viewerId) { setViewer(d.viewerId); write(`anonymousViewer_${e.id}`, d.viewerId); write(`anonymousViewerName_${e.id}`, name); }
      if (d?.status === 'ACCESS_GRANTED') router.push(live ? room() : page);
      else if (d?.status === 'DEVICE_CONFLICT') setOpen('taken');
      else { setGift(0); setPaying(true); }
    } catch { setWrong(c.offline); } finally { setBusy(false); }
  };
  /** The seat is free once the other device has been quiet for a minute; the server decides. */
  const again = async () => {
    if (!e || !viewer) return;
    setBusy(true); setWrong('');
    try { const r = await anonymousDeviceCheck(e.id, viewer, await getDeviceId()); if (r.success) router.push(live ? room() : page); else setWrong(c.taken.still); } catch { setWrong(c.offline); } finally { setBusy(false); }
  };

  const fetchCode = async (refid: string, n: number) => {
    let who = mail.current;
    try { who = who || JSON.parse(read('authUser') || '{}').email || ''; } catch { /* the server knows the payer */ }
    const r = await generateGroupAccess(e!.id, { paymentRefId: refid, viewerCount: n, purchaserEmail: who }).catch(() => null), d = r?.data as { inviteCode?: string; expiresAt?: string; maxViewers?: number; authorizedEmails?: string[] } | undefined;
    if (!r?.success || !d?.inviteCode) return false;
    const max = d.maxViewers || n, g: GroupCode = { code: d.inviteCode, until: d.expiresAt ?? null, people: max, refid, left: Math.max(0, max - 1), invited: d.authorizedEmails || [] };
    write(`groupCode_${e!.id}`, JSON.stringify({ code: g.code, expiry: g.until ?? new Date(Date.now() + 864e5).toISOString(), people: max, refid, eventId: e!.id, eventTitle: e!.title, remainingInvites: g.left, invitedEmails: g.invited }));
    try { localStorage.removeItem(`groupDue_${e!.id}`); } catch { /* nothing was kept */ }
    setGroup(g); setDue(null); setOpen('group');
    return true;
  };
  const askCode = async () => { if (!due) return; setBusy(true); setWrong(''); if (!(await fetchCode(due.refid, due.people))) setWrong(c.code.still); setBusy(false); };

  const paid = async (refid: string) => {
    setPaying(false);
    if (!e) return;
    write(`connekyt:purchased_${e.id}`, JSON.stringify({ refid, at: Date.now(), pkg: people > 1 ? 'group' : 'individual' }));
    if (people > 1) {
      write(`groupDue_${e.id}`, JSON.stringify({ refid, people }));
      setBusy(true);
      const got = await fetchCode(refid, people) || await new Promise<void>((r) => setTimeout(r, 2500)).then(() => fetchCode(refid, people));
      setBusy(false);
      if (!got) { setDue({ refid, people }); setOpen('code'); }
      return;
    }
    // Told twice when the first try is lost; after that the server matches the payment by its number.
    if (guest && viewer) await confirmAnonymousPayment(e.id, viewer, refid).catch(() => confirmAnonymousPayment(e.id, viewer, refid)).catch(() => {});
    if (!live) { router.push(`${page}&reserved=1`); return; }
    if (token && !guest) {
      let name = 'Viewer';
      try { const u = JSON.parse(read('authUser') || '{}'); name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || name; } catch { /* it stays "Viewer" */ }
      await redeemGroupCode(e.id, { inviteCode: token, viewerUsername: name }).catch(() => null);
    }
    router.push(room(`${token ? `&inviteToken=${encodeURIComponent(token)}` : ''}${guest && viewer ? `&viewerId=${viewer}` : ''}`));
  };

  const invite = async (address: string) => {
    if (!group || !e) return;
    if (!MAIL.test(address)) { setWrong(c.badMail); return; }
    setBusy(true); setWrong(''); setNote('');
    try {
      const auth = read('authToken');
      const r = await fetch(`/api/proxy/api/remote/public/streams/${e.id}/group-access/${group.code}/invite`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth}` } : {}) }, body: JSON.stringify({ email: address }) }).then((x) => x.json());
      if (r.action !== 1) { setWrong(r.message || c.fail); return; }
      const g = { ...group, invited: r.data?.authorizedEmails || [...group.invited, address], left: r.data?.remainingInvites ?? Math.max(0, group.left - 1) };
      setGroup(g); setNote(address);
      try { const was = JSON.parse(read(`groupCode_${e.id}`) || '{}'); write(`groupCode_${e.id}`, JSON.stringify({ ...was, invitedEmails: g.invited, remainingInvites: g.left })); } catch { /* the server has it */ }
      return true;
    } catch { setWrong(c.offline); } finally { setBusy(false); }
  };

  return {
    e, state, live, failure, retry: load, block: geo?.block ?? null, ready: !!e && priced && !!fee?.paid && (state === 'LIVE' || state === 'UPCOMING'), guest, people, setPeople: (n: number) => setPeople(Math.max(1, Math.min(999, Math.floor(n) || 1))), each, off, amount, saved, currency,
    currencyId: geo?.currencyId || currencyIds[currency] || currencyIds.RWF || RWF, start, busy, wrong, setWrong, note, /** Set when the payment belongs to a viewer and not to an account. */ viewer: guest || people > 1 ? viewer : '', paying, stop: () => { setPaying(false); setGift(0); }, gift, setGift, paid, open, setOpen, group, due, askCode, again, invite, page,
    enter: () => router.push(live && group ? room(`&inviteToken=${encodeURIComponent(group.code)}`) : page),
  };
}
