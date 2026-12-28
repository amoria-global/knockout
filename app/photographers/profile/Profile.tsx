'use client';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { getPhotographerById, getReviewerName, getReviewText, type Photographer } from '@/lib/APIs/public';
import type { PhotographerCard, PhotographerPackage } from '@/lib/APIs/public/get-photographers/route';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import { displayName, realNameBelowUsername } from '@/lib/utils/publicName';
import Navbar from '../../components/navbar';
import { niceName } from '../../explore/exploreTitles';
import Icon from '../../explore/Icon';
import Title from '../../landing/Title';
import { cutTo, faceOf, groundOf, sized } from '../../user/photographers/crop';
import { readKept, writeKept } from '../../user/photographers/kept';
import { inPen } from '../../user/photographers/roster';
import { useProfileCopy, type ProfileCopy } from './copy';
import Days from './Days';
import Large, { type Shot } from './Large';
import Pile from './Pile';
import { wallOf } from './wall';
import '../../components/sizes.css';
import '../../styles/base.css';
import './profile.css';

const Footer = dynamic(() => import('../../components/footer'));
const Booking = dynamic(() => import('../../booking/Booking'), { ssr: false });
const real = (u?: string | null) => (u && !u.includes('/null') ? u : null);
/** The backend sends these two with a package; the shared type does not name them yet. */
type Pack = PhotographerPackage & { deliveryDays?: number | null; hasLiveStream?: boolean };
type Learned = { id?: string; degree?: string; title?: string; name?: string; institution?: string; issuer?: string; issuingOrganization?: string; endYear?: number; year?: string; yearObtained?: string };

const Shell = ({ children }: { children: ReactNode }) => <div className="ln pr" data-no-translate=""><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /><Navbar />{children}<Footer /></div>;
/** Nothing to show, and why. The way on is always the others. */
function Nothing({ title, line, again, c }: { title: string; line: string; again?: () => void; c: ProfileCopy }) {
  return <main className="pr-none"><h1>{title}</h1><p>{line}</p><div>{again && <button type="button" className="ln-btn ln-btn-pink" onClick={again}>{c.again}</button>}<a className="ln-btn ln-btn-navy" href="/user/photographers">{c.all}</a></div></main>;
}
export function ProfilePendingScreen() {
  useThemedPage();
  const { c } = useProfileCopy();
  return <Shell><Nothing title={c.pending} line={c.pendingLine} c={c} /></Shell>;
}

/**
 * A photographer's own page: their name in their hand, their portrait and their prints on the table, the work, what can be booked, the free
 * days and who they are. What a photographer has not told us leaves no empty box behind, and what we do not know is not claimed: nobody is
 * called verified here. Prices stand in the booking window, not on this page (product policy).
 */
export default function Profile({ photographerId, initial = null, card = null, small = {}, others = [] }: { photographerId?: string; initial?: Photographer | null; /** The same person in the directory, with small pictures. */ card?: PhotographerCard | null; /** The small picture of each of their photos, by the address of the original. */ small?: Record<string, string>; others?: PhotographerCard[] }) {
  useThemedPage();
  const { c, kind, locale } = useProfileCopy(), asked = useSearchParams().get('id'), id = photographerId || asked || '';
  const [who, setWho] = useState<Photographer | null>(initial), [state, setState] = useState<'ready' | 'loading' | 'lost' | 'gone' | 'pending'>(initial ? 'ready' : id ? 'loading' : 'gone'), [tries, setTries] = useState(0);
  const [large, setLarge] = useState<number | null>(null), [booking, setBooking] = useState<{ pack?: string; day?: string } | null>(null), [kept, setKept] = useState(false), [told, setTold] = useState('');
  const [open, setOpen] = useState<{ phone?: boolean; email?: boolean }>({});

  useEffect(() => {
    if (!id || initial?.id === id) return;
    let on = true;
    setState('loading');
    getPhotographerById(id).then((r) => {
      if (!on) return;
      const raw = r.data as unknown as { data?: Photographer } | undefined;
      if (r.success && raw) { setWho(raw.data ?? (raw as unknown as Photographer)); setState('ready'); }
      // This address is asked without a session, so 403 only ever means "still being reviewed".
      else setState(r.statusCode === 403 ? 'pending' : r.statusCode === 404 || r.statusCode === 400 ? 'gone' : 'lost');
    }).catch(() => { if (on) setState('lost'); });
    return () => { on = false; };
  }, [id, initial, tries]);
  // Old links to the booking page, from emails and the app, come here with ?book=1.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('book') !== '1') return;
    setBooking({ pack: q.get('package') ?? undefined });
    q.delete('book'); q.delete('package');
    window.history.replaceState(null, '', window.location.pathname + (q.size ? `?${q}` : ''));
  }, []);
  useEffect(() => { setKept(readKept().some((k) => k.id === id)); }, [id]);

  const shots = useMemo<Shot[]>(() => {
    const list = (who?.projects ?? []).map((p): Shot => ({ src: real(p.projectImage) ?? real(p.images?.[0]) ?? '', title: p.title?.trim() || c.untitled, text: p.description?.trim() && p.description.trim() !== p.title?.trim() ? p.description.trim() : undefined, year: p.year ? String(p.year) : undefined })).filter((s) => s.src);
    const cover = real(who?.coverPicture);
    if (cover && !list.some((s) => s.src === cover)) list.push({ src: cover, title: c.untitled });
    return list;
  }, [who, c]);

  if (state === 'loading') return <Shell><main className="pr-hero ln-in" aria-busy="true"><div className="pr-say"><i className="pr-wait" style={{ width: '80%', height: 90 }} /><i className="pr-wait" style={{ width: '55%' }} /><i className="pr-wait" style={{ width: '40%' }} /></div><div className="pr-scene"><i className="pr-wait pr-portrait" /></div></main></Shell>;
  if (state !== 'ready' || !who) return <Shell>{state === 'pending' ? <Nothing title={c.pending} line={c.pendingLine} c={c} /> : state === 'lost' ? <Nothing title={c.lost} line={c.lostLine} again={() => setTries((n) => n + 1)} c={c} /> : <Nothing title={c.gone} line={c.goneLine} c={c} />}</Shell>;

  const name = inPen(niceName(displayName(who))), below = realNameBelowUsername(who), face = real(card?.avatar) ?? real(who.profilePicture), f = faceOf(face), ground = groundOf(face);
  const kinds = (who.specialties ?? []).map((s) => (typeof s === 'string' ? s : s.name)), speaks = (who.spokenLanguages ?? []).map((l) => c.langs[l.toUpperCase()] ?? l);
  const month = (d?: string | null) => { const t = d ? new Date(d) : null; return t && !Number.isNaN(t.getTime()) ? new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(t) : ''; };
  const list = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} ${c.and} ${x[x.length - 1]}`);
  // The small pictures are quick; the originals are several megabytes.
  const each = shots.map((s, at) => ({ at, src: sized(small[s.src] ?? s.src, 640), title: s.title, quick: !!small[s.src] })), prints = (each.some((p) => p.quick) ? each.filter((p) => p.quick) : each).slice(0, 6), wall = wallOf(shots.length);
  const packs = ((who.packages ?? []) as Pack[]).filter((p) => p.isActive), reviews = who.reviews ?? [], path = (who.workExperiences ?? []).filter((x, i, a) => a.findIndex((y) => y.position === x.position && y.company === x.company && y.description === x.description) === i), about = who.about?.trim() || who.professionalPhilosophy?.trim();
  const learned = [...(who.educationLevels ?? []), ...(who.certifications ?? []).filter((x) => !who.educationLevels?.some((e) => e.id === x.id))] as Learned[];
  const keep = () => {
    const was = readKept(), next = was.some((k) => k.id === who.id) ? was.filter((k) => k.id !== who.id) : [{ id: who.id, name, face, city: who.city ?? '', kinds, href: window.location.pathname.startsWith('/photographers/') ? window.location.pathname : `/user/photographers/view-profile?id=${encodeURIComponent(who.id)}` }, ...was];
    writeKept(next); setKept(next.some((k) => k.id === who.id));
  };
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ url, title: name }); } catch { /* closed again */ } return; }
    try { await navigator.clipboard.writeText(url); setTold(c.copied); } catch { setTold(c.notCopied); }
    setTimeout(() => setTold(''), 2600);
  };

  return (
    <Shell>
      <main>
        <section className="pr-hero ln-in" data-alone={prints.length ? undefined : ''}>
          <div className="pr-say">
            <a className="pr-back" href="/user/photographers"><Icon name="left" size={18} />{c.back}</a>
            <h1 style={{ '--long': Math.max(...name.split(/\s+/).map((w) => w.length), 6) } as CSSProperties}>{name}</h1>
            {below && <p className="pr-below">{below}</p>}
            {kinds.length > 0 && <p className="pr-kinds">{list(kinds.map(kind))}</p>}
            <ul>
              {who.city && <li><Icon name="pin" size={20} />{who.city}</li>}
              {speaks.length > 0 && <li>{c.speaks} {list(speaks)}</li>}
              {!!who.rating && reviews.length > 0 && <li>{c.rated(who.rating.toFixed(1), reviews.length)}</li>}
              {!!who.completedEvents && <li>{c.jobs(who.completedEvents)}</li>}
              {month(who.joinedFrom) && <li>{c.from(month(who.joinedFrom))}</li>}
              {who.currentStatus === 'booked' && <li className="pr-busy">{c.booked}{who.nextAvailableDate ? `, ${c.next(new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(new Date(`${who.nextAvailableDate.slice(0, 10)}T12:00:00`)))}` : ''}</li>}
            </ul>
            <div className="pr-acts"><button type="button" className="ln-btn ln-btn-pink" onClick={() => setBooking({})}>{c.book}</button><button type="button" className="ln-btn ln-btn-line" aria-pressed={kept} onClick={keep}><Icon name="heart" size={18} solid={kept} />{kept ? c.saved : c.save}</button><button type="button" className="ln-btn ln-btn-line" onClick={() => { void share(); }}><Icon name="share" size={18} />{c.share}</button></div>
            <p className="pr-told" role="status">{told}</p>
          </div>
          <div className="pr-scene">
            <div className="pr-portrait" data-logo={ground ? '' : undefined} style={ground ? { background: ground } : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {face ? <img src={sized(face, 828)} alt={c.portrait(name)} style={f ? cutTo(f, 0.8, 0.3, 0.38) : undefined} fetchPriority="high" onError={(e) => { const i = e.currentTarget; if (i.src === face) i.style.visibility = 'hidden'; else i.src = face; }} /> : <span aria-hidden="true">{name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('')}</span>}
            </div>
            {prints.length > 0 && <Pile prints={prints} onOpen={(i) => setLarge(prints[i].at)} c={c} />}
          </div>
        </section>

        {shots.length > 0 && (
          <section className="pr-work ln-in" aria-labelledby="pr-work">
            <Title id="pr-work" text={c.work} /><p className="pr-line">{c.workLine(shots.length)}</p>
            <div className="pr-wall">
              {shots.map((s, i) => (
                <button key={s.src} type="button" className="ck-keep-radius" aria-label={c.look(s.title)} style={{ '--w': wall[i][0], '--h': wall[i][1] } as CSSProperties} onClick={() => setLarge(i)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {small[s.src] && <img src={sized(small[s.src], 640)} alt="" loading="lazy" />}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={sized(s.src, wall[i][0] > 1 ? 1200 : 828)} alt="" loading="lazy" onError={(e) => { if (e.currentTarget.src !== s.src) e.currentTarget.src = s.src; }} />
                  {s.title !== c.untitled && <span><b>{s.title}</b></span>}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="pr-offer" aria-labelledby="pr-offer"><div className="ln-in">
          <Title id="pr-offer" text={c.offer} />{packs.length > 0 && <p className="pr-line">{c.offerLine}</p>}
          <div className="pr-packs">
            {packs.map((p) => {
              const facts = [p.durationHours ? c.hours(p.durationHours) : '', p.includedPhotos ? c.photos(p.includedPhotos) : '', p.includedVideos ? c.videos(p.includedVideos) : '', p.deliveryDays ? c.ready(p.deliveryDays) : ''].filter(Boolean), parts = [...(p.features ?? [])].filter((x) => x.isIncluded).sort((a, b) => a.displayOrder - b.displayOrder), tags = [p.serviceType === 'STUDIO' && c.studio, p.hasLiveStream && c.live].filter(Boolean);
              return (
                <article key={p.id}>
                  <h3>{p.packageName}</h3>{tags.length > 0 && <p className="pr-tag">{tags.join(', ')}</p>}<p>{facts.join(' · ')}</p>
                  {parts.length > 0 && <ul>{parts.slice(0, 5).map((x, i) => <li key={i}><Icon name="check" size={17} />{x.featureName}</li>)}{parts.length > 5 && <li>{c.more(parts.length - 5)}</li>}</ul>}
                  <button type="button" className="ln-btn ln-btn-navy" aria-label={c.seeWho(p.packageName)} onClick={() => setBooking({ pack: p.id })}>{c.see}</button>
                </article>
              );
            })}
            <article className="pr-own"><h3>{c.ask}</h3><p>{c.askLine}</p><button type="button" className="ln-btn ln-btn-line" onClick={() => setBooking({})}>{c.bookWho(name)}</button></article>
          </div>
        </div></section>

        <section className="pr-free ln-in" aria-labelledby="pr-free"><div><Title id="pr-free" text={c.free} /><p className="pr-line">{c.freeLine}</p></div><Days id={who.id} onDay={(day) => setBooking({ day })} c={c} locale={locale} /></section>

        {(about || path.length > 0 || learned.length > 0 || who.phone || who.email) && (
          <section className="pr-story ln-in" aria-labelledby="pr-story">
            <div><Title id="pr-story" text={c.story} />{about && <p className="pr-about">{about}</p>}
              {(who.phone || who.email) && <p className="pr-contact"><b>{c.contact}</b>{who.phone && (open.phone ? <a href={`tel:${who.phone}`}>{who.phone}</a> : <button type="button" className="ln-text" onClick={() => setOpen((o) => ({ ...o, phone: true }))}>{c.show} {who.phone.slice(0, 4)}...</button>)}{who.email && (open.email ? <a href={`mailto:${who.email}`}>{who.email}</a> : <button type="button" className="ln-text" onClick={() => setOpen((o) => ({ ...o, email: true }))}>{c.show} {who.email.slice(0, 2)}...</button>)}</p>}</div>
            <div>
              {path.length > 0 && <><h3>{c.path}</h3><ol className="pr-path">{path.map((x) => <li key={x.id}><span>{[x.startDate?.slice(0, 4), x.endDate ? x.endDate.slice(0, 4) : x.startDate && c.since].filter((v, i, a) => v && a.indexOf(v) === i).join(' - ')}</span><div><b>{x.position}</b>{[x.company, x.location].filter(Boolean).join(', ')}{x.description && <p>{x.description}</p>}</div></li>)}</ol></>}
              {learned.length > 0 && <><h3>{c.learned}</h3><ol className="pr-path">{learned.map((x, i) => <li key={x.id ?? i}><span>{x.endYear ?? x.year ?? x.yearObtained ?? ''}</span><div><b>{x.degree || x.title || x.name}</b>{x.institution || x.issuer || x.issuingOrganization}</div></li>)}</ol></>}
            </div>
          </section>
        )}

        {reviews.length > 0 && <section className="pr-said ln-in"><h2>{c.said}</h2><div>{reviews.map((r) => <figure key={r.id}><blockquote>{getReviewText(r)}</blockquote><figcaption><b>{getReviewerName(r.reviewer)}</b> {r.rating}/5{month(r.createdAt) ? `, ${month(r.createdAt)}` : ''}</figcaption></figure>)}</div></section>}

        {others.length > 0 && (
          <section className="pr-others ln-in" aria-labelledby="pr-others">
            <div><div><Title id="pr-others" text={c.others} /><p className="pr-line">{c.othersLine}</p></div><a className="ln-btn ln-btn-navy" href="/user/photographers">{c.all}</a></div>
            <ul>{others.map((o) => {
              const x = faceOf(o.avatar), g = groundOf(o.avatar);
              return (
                <li key={o.id}><a href={`/user/photographers/view-profile?id=${encodeURIComponent(o.id)}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <span style={g ? { background: g } : undefined}>{o.avatar && <img src={sized(o.avatar, 640)} alt="" loading="lazy" data-logo={g ? '' : undefined} style={x ? cutTo(x, 0.8) : undefined} />}</span>
                  <b>{inPen(niceName(o.name))}</b>{[o.city, o.specialties?.[0] && kind(o.specialties[0])].filter(Boolean).join(' · ')}</a></li>
              );
            })}</ul>
          </section>
        )}
        <div className="pr-bar"><span><b>{name}</b>{list(kinds.slice(0, 2).map(kind))}</span><button type="button" className="ln-btn ln-btn-pink" onClick={() => setBooking({})}>{c.book}</button></div>
      </main>
      {large !== null && shots[large] && <Large shots={shots.map((s) => ({ ...s, thumb: small[s.src] && sized(small[s.src], 640) }))} at={large} setAt={setLarge} onClose={() => setLarge(null)} c={c} />}
      {booking && <Booking isOpen onClose={() => setBooking(null)} preselectedPhotographerId={who.id} preselectedPackageId={booking.pack} day={booking.day} known={{ name, face }} />}
    </Shell>
  );
}
