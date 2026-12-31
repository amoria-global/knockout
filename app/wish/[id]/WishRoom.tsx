'use client';
import dynamic from 'next/dynamic';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../../components/navbar';
import { clockIn, dayIn } from '../../events/facts';
import Stage from '../../events/Stage';
import Title from '../../landing/Title';
import { useWishWords } from '../../wishes/copy';
import Table from '../../wishes/Table';
import { useLook } from '@/lib/wishes/Say';
import '../../components/sizes.css';
import '../../styles/base.css';
import '../../events/list.css';
import '../../events/event.css';
import '../../wishes/table.css';

const Footer = dynamic(() => import('../../components/footer'));
export interface Room { id: string; title?: string; photo?: string | null; date?: string; time?: string; from?: string; live?: boolean; /** Without beams and crowd (Stage). */ quiet?: boolean; shut?: 'over' | 'off' | 'gone' }

/** What a shared wish link opens: the hall with this event on its wall, who invited them, and the table where the wish is made. */
export default function WishRoom({ id, title, photo, date, time, from, live, shut, quiet }: Room) {
  useThemedPage();
  const { c, locale } = useWishWords(), look = useLook(), day = dayIn(date, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), when = [live && c.on, day, clockIn(time, locale)].filter(Boolean).join(' · ');
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln ev oe" data-no-translate="">
        <Stage shows={title ? [{ id, title, photo: photo ?? null }] : []} quiet={quiet}>
          {from && !shut && <p className="wr-inv" data-look={look}>{look === 'love' && <i aria-hidden="true" />}{c.invited(from)}</p>}
          {title && <h1 className="oe-title" data-long={title.length > 34 || undefined}>{title}</h1>}
          {when && <p className="ev-line">{when}</p>}
          {!shut && <div className="ln-acts oe-acts"><a className="ln-btn ln-btn-pink" href="#wishes">{c.hero}</a><a className="ln-btn ev-glass" href={`/user/events/view-event?id=${encodeURIComponent(id)}`}>{c.view}</a></div>}
        </Stage>
        {shut ? (
          <section className="ln-in wr-shut" role="status">
            <Title text={shut === 'off' ? c.fail.off : c.closed} />{shut === 'gone' && <p>{c.gone}</p>}
            <div className="ln-acts"><a className="ln-btn ln-btn-pink" href={shut === 'gone' ? '/user/events' : `/user/events/view-event?id=${encodeURIComponent(id)}`}>{shut === 'gone' ? c.browse : c.view}</a></div>
          </section>
        ) : <Table event={{ id, title: title ?? '', photo, day }} via="invite" live={live} />}
      </main>
      <Footer />
    </>
  );
}
