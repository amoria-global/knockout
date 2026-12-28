'use client';
import { useNight } from '../../booking/night';
import Frame from './Frame';
import { usePayCopy } from './payCopy';

const SIGNS = ['🏠', '📚', '🍲', '🦽'];
/** What a donor fills in before the payment window opens. The amount is paid once; there is no monthly payment behind it, so none is offered. */
export default function GiveMoney(p: {
  causes: { title: string }[]; cause: number; onCause: (i: number) => void; tiers: { value: number; label: string }[]; tier: number | null; onTier: (v: number) => void; own: string; onOwn: (v: string) => void; money: string; currency: string; currencies: string[]; onCurrency: (c: string) => void;
  first: string; last: string; email: string; words: string; anon: boolean; onFirst: (v: string) => void; onLast: (v: string) => void; onEmail: (v: string) => void; onWords: (v: string) => void; onAnon: (v: boolean) => void; ready: boolean; onGo: () => void; onClose: () => void;
}) {
  const c = usePayCopy(), g = c.giving, night = useNight();
  return (
    <Frame night={night} title={g.title} subtitle={p.causes[p.cause]?.title} money={p.money} scene={<span key={p.cause} data-x={SIGNS[p.cause] ?? '❤️'} />} onClose={p.onClose}
      controls={<label><span className="pay-only">{c.seeIn}</span><select data-money="" value={p.currency} onChange={(e) => p.onCurrency(e.target.value)}>{p.currencies.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>}>
      <form onSubmit={(e) => { e.preventDefault(); if (p.ready) p.onGo(); }}>
        <h3 tabIndex={-1}>{g.head}</h3>
        <div className="pay-gifts" role="group" aria-label={g.head}>{p.tiers.map((x) => <button key={x.value} type="button" aria-pressed={p.tier === x.value} onClick={() => p.onTier(x.value)}>{x.label}</button>)}</div>
        <label className="pay-line"><b>{g.own(p.currency)}</b><input inputMode="decimal" autoComplete="off" data-cap="off" value={p.own} placeholder="0" onChange={(e) => p.onOwn(e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 10))} /></label>
        <div className="pay-line"><b>{g.cause}</b><p className="pay-tabs">{p.causes.map((x, i) => <button key={x.title} type="button" aria-pressed={p.cause === i} onClick={() => p.onCause(i)}>{x.title}</button>)}</p></div>
        <div className="pay-line"><b>{g.who}</b><label className="pay-anon"><input type="checkbox" checked={p.anon} onChange={(e) => p.onAnon(e.target.checked)} />{g.anon}</label></div>
        {!p.anon && <div className="pay-two"><input required value={p.first} placeholder={g.first} aria-label={g.first} autoComplete="given-name" onChange={(e) => p.onFirst(e.target.value)} /><input required value={p.last} placeholder={g.last} aria-label={g.last} autoComplete="family-name" onChange={(e) => p.onLast(e.target.value)} /><input required type="email" value={p.email} placeholder={g.email} aria-label={g.email} autoComplete="email" onChange={(e) => p.onEmail(e.target.value)} /></div>}
        <label className="pay-line"><b>{g.words}</b><textarea rows={2} maxLength={500} data-cap="sentence" value={p.words} onChange={(e) => p.onWords(e.target.value)} /></label>
        <button type="submit" className="ln-btn ln-btn-pink pay-go" disabled={!p.ready}>{c.goOn(p.money)}</button><p className="pay-held">{g.once}</p>
      </form>
    </Frame>
  );
}
