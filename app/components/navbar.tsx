'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getAuthToken } from '@/lib/api/client';
import { useToast } from '@/lib/notifications/ToastProvider';
import { detectMobilePlatform } from '@/lib/qr/eventQr';
import { getDashboardUrlWithToken } from '@/lib/utils/dashboard-url';
import { locales, type Locale } from '../../i18n';
import { useAuth } from '../providers/AuthProvider';
import { useLanguage } from '../providers/LanguageProvider';
import { loadMessages } from '@/lib/i18n/loadLocale';
import { localPath } from '@/lib/i18n/paths';
import LangFlag from './LangFlag';
import LiveCapsule from './LiveCapsule';
import { useSiteCopy } from './siteCopy';
import { StoreBadges } from './StoreBadges';
import { ThemeButton, ThemeRow } from './ThemeSwitch';
import { useNavData } from './useNavData';
import './sizes.css';
import './navbar.css';

const GetAppModal = dynamic(() => import('./GetAppModal'), { ssr: false });

type Menu = 'photographers' | 'events' | 'more';
const LANGUAGE: Record<string, string> = { en: 'English', fr: 'Français', es: 'Español', rw: 'Kinyarwanda', sw: 'Kiswahili' };
/** Pages that open on a full dark picture: the bar is clear over it and turns dark, not white, once the page scrolls. */
const DARK_HERO = ['/user/events/view-event', '/user/events/join-package'];
/** What each page under "More" shows itself: a shot of its film, or its own headline. The Hall of Fame has the cover of Umudende, the event it honours. */
const PAGE: Record<string, string> = {
  '/user/about': '/nav/about.webp', '/user/hall-of-fame': '/nav/hall.webp', '/user/donations': '/nav/donate.webp', '/user/help-center': '/nav/help.webp',
  '/user/photographer-guide': '/nav/guide.webp', '/user/contact_us': '/nav/contact.webp',
};
const title = (s: string) => s.replace(/[-_]+/g, ' ').replace(/(^|\s)\S/g, (l) => l.toUpperCase());

/** {@code themed}: the page has a dark version, so the bar offers the switch. */
export default function Navbar({ themed = false }: { themed?: boolean }) {
  const { nav: c } = useSiteCopy();
  const t = useTranslations('nav');
  const { locale, setLocale } = useLanguage();
  const { user, isAuthenticated, logout } = useAuth();
  const { showBanner } = useToast();
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const { photography, events, next, pictures, read } = useNavData();

  const [menu, setMenu] = useState<Menu | null>(null);
  const [pop, setPop] = useState<'lang' | 'user' | null>(null);
  const [sheet, setSheet] = useState(false);
  const [app, setApp] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [picture, setPicture] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const burger = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const timer = useRef(0);

  const dark = DARK_HERO.some((p) => pathname.startsWith(p));
  const here = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
  const viewer = user?.customerType?.toLowerCase() === 'viewer';

  // A menu opens a moment after the mouse settles and forgives a short slip outside, so crossing the bar does not flash panels.
  const plan = useCallback((next: Menu | null, wait: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setMenu(next); setPicture(null); }, wait);
  }, []);
  const close = useCallback(() => { window.clearTimeout(timer.current); setMenu(null); setPop(null); }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Whoever looks at the languages may choose one: its words are fetched now, so that the page changes at the touch.
  useEffect(() => { if (pop === 'lang' || sheet) (['fr', 'es'] as const).forEach((l) => void loadMessages(l).catch(() => {})); }, [pop, sheet]);
  // Somebody who opens the menu before the first quiet read does not wait for it.
  useEffect(() => { if ((menu === 'events' || sheet) && !events) void read(); }, [menu, sheet, events, read]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > (dark ? 64 : 8));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [dark, pathname]);

  // Going to another page closes everything.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) { setLastPath(pathname); setMenu(null); setPop(null); setSheet(false); }

  useEffect(() => {
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) close(); else if (!(e.target as Element).closest('[data-pop]')) setPop(null); };
    const keys = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const opener = root.current?.querySelector<HTMLElement>('[aria-expanded="true"]');
      if (!opener) return;
      close();
      setSheet(false);
      opener.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', keys); };
  }, [close]);

  // The phone menu covers the page: the page stays still behind it, and Tab stays inside it.
  useEffect(() => {
    if (!sheet) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const wide = window.matchMedia('(min-width: 1180px)');
    const shut = () => { if (wide.matches) setSheet(false); };
    wide.addEventListener('change', shut);
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const inside = [burger.current!, ...sheetRef.current!.querySelectorAll<HTMLElement>('a[href], button')].filter((el) => el.offsetParent !== null || el === burger.current);
      const at = inside.indexOf(document.activeElement as HTMLElement), last = inside.length - 1;
      if (at === -1 || (e.shiftKey ? at === 0 : at === last)) { e.preventDefault(); inside[e.shiftKey && at !== -1 ? last : 0].focus(); }
    };
    document.addEventListener('keydown', trap);
    return () => { document.body.style.overflow = before; wide.removeEventListener('change', shut); document.removeEventListener('keydown', trap); };
  }, [sheet]);

  const kindName = (value: string, scope: 'photographerCategories' | 'eventCategories') => {
    const key = value.toLowerCase();
    return c.kinds[key] ?? (t.has(`${scope}.${key}` as never) ? t(`${scope}.${key}` as never).replace(/^For /, '') : title(value));
  };
  const leave = () => { close(); setSheet(false); logout(); showBanner(c.loggedOut, '#DC2626'); router.push('/'); };
  const dashboard = getDashboardUrlWithToken(user?.customerType, (isAuthenticated && getAuthToken()) || undefined) || '/user/photographers';
  const login = `/user/auth/login?redirect=${encodeURIComponent(pathname)}`;
  const signup = `/user/auth/signup?redirect=${encodeURIComponent(pathname)}`;
  const more: [string, string][] = [
    ['/user/about', c.links.about], ['/user/hall-of-fame', c.links.hall], ['/user/donations', c.links.donate],
    ['/user/help-center', c.links.help], ['/user/photographer-guide', c.links.guide], ['/user/contact_us', c.links.contact],
  ];

  const works = photography.map((k) => ({ key: k, href: `/user/photographers?category=${encodeURIComponent(k.toLowerCase())}`, name: kindName(k, 'photographerCategories'), live: false, photo: pictures?.works?.[k.toLowerCase()] ?? null }));
  // Kinds of event when they are known, otherwise the next events by name.
  const shows = events && !events.length ? next.map((e) => ({ key: e.id, href: `/user/events/view-event?id=${encodeURIComponent(e.id)}`, name: e.title, live: false, photo: e.photo })) : (events ?? []).map((k) => ({ key: k.value, href: `/user/events?category=${encodeURIComponent(k.value)}`, name: kindName(k.value, 'eventCategories'), live: k.live, photo: k.photo }));

  const avatar = (
    <span className="nv-face">
      {!viewer && user?.profilePicture ? <img src={user.profilePicture} alt="" width={36} height={36} />
        : !viewer && user?.firstName ? `${user.firstName[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase()
          : <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><circle cx="9" cy="5.6" r="3.6" /><path d="M1.8 17a7.2 7.2 0 0 1 14.4 0z" /></svg>}
    </span>
  );

  /** A link with its own panel. The word goes to the page; the arrow (or resting the mouse on it) opens the panel. */
  const top = (id: Menu, name: string, href?: string) => (
    <div className="nv-top" onPointerEnter={(e) => { if (e.pointerType === 'mouse') plan(id, menu ? 60 : 130); }}>
      {href ? <Link href={href} className="nv-link" aria-current={here(href) ? 'page' : undefined}>{name}</Link> : null}
      <button
        type="button"
        className={href ? 'nv-arrow' : 'nv-link nv-link-btn'}
        aria-expanded={menu === id}
        aria-controls="nv-panel"
        aria-label={href ? c.open(name) : undefined}
        onClick={() => { window.clearTimeout(timer.current); setPop(null); setPicture(null); setMenu(menu === id ? null : id); }}
      >
        {href ? null : name}<Arrow />
      </button>
    </div>
  );

  const kinds = (list: typeof works) => (
    <ul className="nv-kinds">
      {list.map((k) => (
        <li key={k.key}>
          <Link href={k.href} onClick={close} onPointerEnter={() => setPicture(k.photo)} onFocus={() => setPicture(k.photo)}>
            {k.name}{k.live && <em className="nv-live">{c.live}</em>}
          </Link>
        </li>
      ))}
    </ul>
  );
  const pageOf = (href: string) => PAGE[href] ?? null;
  // Before a link is pointed at, the first one that has a picture.
  const shown = picture ?? (menu === 'more' ? pageOf(more[0][0]) : (menu === 'events' ? shows : works).find((k) => k.photo)?.photo);

  return (
    <>
      <nav
        ref={root}
        className="nv"
        aria-label={c.label}
        data-no-translate=""
        data-theme={dark ? 'dark' : 'light'}
        data-solid={scrolled || !!menu || sheet || undefined}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse' && menu) plan(null, 220); }}
        // The menu can run under fixed things on some phones when a style sheet is late, so its place is also written here.
        style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: sheet ? 10000 : 50 }}
      >
        <div className="nv-bar">
          <Link href={localPath('/', locale)} className="nv-logo" aria-label={c.home} onClick={close}>
            <img src="/logo-192.png" width={40} height={40} alt="" />
            <span>Connekyt</span>
          </Link>
          <LiveCapsule onOpen={() => { close(); setSheet(false); }} />

          <div className="nv-links">
            <div className="nv-top" onPointerEnter={() => { if (menu) plan(null, 60); }}>
              <Link href="/user/find-my-photos" className="nv-link" aria-current={here('/user/find-my-photos') ? 'page' : undefined}>{c.find}</Link>
            </div>
            {top('photographers', c.photographers, '/user/photographers')}
            {top('events', c.events, '/user/events')}
            <div className="nv-top" onPointerEnter={() => { if (menu) plan(null, 60); }}>
              <Link href="/explore" className="nv-link" aria-current={here('/explore') ? 'page' : undefined}>{c.explore}</Link>
            </div>
            {top('more', c.more)}
          </div>

          <div className="nv-tools" onPointerEnter={() => { if (menu) plan(null, 120); }}>
            <button type="button" className="nv-tool nv-wide" aria-label={c.appLong} onClick={() => { close(); setApp(true); }}>
              <svg width="15" height="18" viewBox="0 0 15 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="1.5" y="1" width="12" height="16" rx="2.5" /><path d="M6 14h3" /></svg>
              {c.app}
            </button>
            <div className="nv-hold nv-wide" data-pop="">
              <button type="button" className="nv-tool" aria-expanded={pop === 'lang'} aria-label={`${c.language}: ${LANGUAGE[locale]}`} onClick={() => { setMenu(null); setPop(pop === 'lang' ? null : 'lang'); }}>
                {locale.toUpperCase()}<Arrow />
              </button>
              {pop === 'lang' && (
                <div className="nv-pop">
                  {locales.map((l) => (
                    <button key={l} type="button" lang={l} aria-pressed={locale === l} onClick={() => { setLocale(l as Locale); setPop(null); }}><LangFlag code={l} />{LANGUAGE[l]}</button>
                  ))}
                </div>
              )}
            </div>
            {themed && <ThemeButton />}
            {isAuthenticated && user ? (
              <div className="nv-hold nv-wide" data-pop="">
                <button type="button" className="nv-me" aria-expanded={pop === 'user'} aria-label={c.account} onClick={() => { setMenu(null); setPop(pop === 'user' ? null : 'user'); }}>{avatar}</button>
                {pop === 'user' && (
                  <div className="nv-pop nv-pop-me">
                    <p><b>{user.firstName} {user.lastName}</b><span>{user.email}</span></p>
                    {!viewer && <a href={dashboard} target="_blank" rel="noopener noreferrer">{c.dashboard}</a>}
                    <button type="button" onClick={leave}>{c.logout}</button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link href={login} className="nv-login" data-loginbtn="">{c.login}</Link>
                <Link href={signup} className="nv-signup">{c.signup}</Link>
              </>
            )}
            <button ref={burger} type="button" className="nv-burger" aria-expanded={sheet} aria-controls="nv-sheet" aria-label={sheet ? c.close : c.menu} onClick={() => setSheet(!sheet)}><i /><i /></button>
          </div>
        </div>

        <div id="nv-panel" className="nv-panel" data-open={menu ? '' : undefined} inert={!menu} onPointerEnter={() => window.clearTimeout(timer.current)}>
          {menu && (
            <div className="nv-panel-in" key={menu}>
              <p className="nv-panel-title">{menu === 'photographers' ? c.photographersTitle : menu === 'events' ? c.eventsTitle : c.moreTitle}</p>
              {menu === 'photographers' && kinds(works)}
              {menu === 'events' && (shows.length ? kinds(shows) : events && <p className="nv-none">{c.eventsNone}</p>)}
              {menu === 'more' && (
                <ul className="nv-kinds">{more.map(([href, name]) => <li key={href}><Link href={href} prefetch={false} onClick={close} onPointerEnter={() => setPicture(pageOf(href))} onFocus={() => setPicture(pageOf(href))} aria-current={here(href) ? 'page' : undefined}>{name}</Link></li>)}</ul>
              )}
              <div className="nv-panel-go">
                {menu === 'photographers' && <><Link href="/user/photographers" onClick={close}>{c.photographersAll}</Link><Link href="/user/auth/signup?userType=Photographer" onClick={close}>{c.join}</Link></>}
                {menu === 'events' && <Link href="/user/events" onClick={close}>{c.eventsAll}</Link>}
              </div>
              {shown && <div className="nv-pic" aria-hidden="true"><Image key={shown} src={shown} alt="" fill sizes="220px" /></div>}
            </div>
          )}
        </div>

        <div id="nv-sheet" ref={sheetRef} className="nv-sheet" data-open={sheet || undefined} inert={!sheet}
          // A link closes the phone menu at the touch, not when the page has come: on a slow line that is seconds, and a link to the page
          // one is on never brings another. Going.tsx says where they are going meanwhile.
          onClick={(e) => { const a = (e.target as Element).closest('a'); if (a && a.target !== '_blank' && !e.metaKey && !e.ctrlKey && !e.shiftKey) setSheet(false); }}>
          <div className="nv-sheet-scroll">
            <Link href="/user/find-my-photos" className="nv-sheet-find"><b>{c.find}</b><span>{c.findNote}</span></Link>
            <Fold name={c.photographers} label={c.open(c.photographers)} href="/user/photographers" all={c.photographersAll} list={works} />
            <Fold name={c.events} label={c.open(c.events)} href="/user/events" all={c.eventsAll} list={shows} live={c.live} />
            <Link href="/explore" className="nv-sheet-big" aria-current={here('/explore') ? 'page' : undefined}>{c.explore}</Link>
            <ul className="nv-sheet-more">{more.map(([href, name]) => <li key={href}><Link href={href} prefetch={false} aria-current={here(href) ? 'page' : undefined}>{name}</Link></li>)}</ul>
            <div className="nv-sheet-lang" role="group" aria-label={c.language}>
              {locales.map((l) => <button key={l} type="button" lang={l} aria-pressed={locale === l} onClick={() => setLocale(l as Locale)}>{LANGUAGE[l]}</button>)}
            </div>
            {themed && <ThemeRow />}
            <StoreBadges size="sm" first={sheet && detectMobilePlatform() === 'android' ? 'android' : 'ios'} />
          </div>
          <div className="nv-sheet-end">
            {isAuthenticated && user ? (
              <>
                <p className="nv-sheet-me">{avatar}<span><b>{user.firstName} {user.lastName}</b><small>{user.email}</small></span></p>
                {!viewer && <a href={dashboard} target="_blank" rel="noopener noreferrer" className="nv-signup">{c.dashboard}</a>}
                <button type="button" className="nv-login" onClick={leave}>{c.logout}</button>
              </>
            ) : (
              <><Link href={login} className="nv-login">{c.login}</Link><Link href={signup} className="nv-signup">{c.signup}</Link></>
            )}
          </div>
        </div>
      </nav>
      {app && <GetAppModal isOpen onClose={() => setApp(false)} userPlatform={detectMobilePlatform()} />}
      <div className="nv-space" style={{ height: 64, background: dark ? '#07132b' : undefined }} />
    </>
  );
}

function Arrow() {
  return <svg className="nv-chev" width="10" height="7" viewBox="0 0 10 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m1 1 4 4 4-4" /></svg>;
}

/** One line of the phone menu that opens in place. */
function Fold({ name, label, href, all, list, live }: { name: string; label: string; href: string; all: string; list: { key: string; href: string; name: string; live: boolean }[]; live?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="nv-fold" data-open={open || undefined}>
      <div className="nv-fold-top">
        <Link href={href} className="nv-sheet-big">{name}</Link>
        <button type="button" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}><Arrow /></button>
      </div>
      <div className="nv-fold-in" inert={!open}>
        <ul>
          {list.map((k) => <li key={k.key}><Link href={k.href}>{k.name}{k.live && <em className="nv-live">{live}</em>}</Link></li>)}
          <li><Link href={href}>{all}</Link></li>
        </ul>
      </div>
    </div>
  );
}
