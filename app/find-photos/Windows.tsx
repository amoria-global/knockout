'use client';
import Dialog from '../components/Dialog';
import Title from '../landing/Title';
import { price } from './Album';
import type { FindCopy } from './copy';
import Mirror from './Mirror';
import type { Find } from './usePhotos';

type Props = { f: Find; c: FindCopy };

/** The mirror over an open album. */
export function SelfieWindow({ f, c }: Props) {
  return (
    <Dialog labelledBy="fw-selfie" onClose={f.resetScanModal} busy={f.isScanning} closeLabel={c.mirror.close}>
      <Title id="fw-selfie" text={c.mirror.title} />
      <p>{c.mirror.line} <a href="/user/privacy-policy" target="_blank" rel="noopener">{c.gate.policy}</a></p>
      <Mirror f={f} c={c} />
    </Dialog>
  );
}

/** Said once, before the first photo that costs extra in a free album. */
export function ExtrasWindow({ f, c }: Props) {
  const info = f.getCappedSelectionInfo(), each = price(f.freeAlbumCurrencyAbbr, f.freeAlbumPricePerExtra), close = () => f.setFreeCapWarnOpen(false);
  const cap = info.cap === Infinity ? f.freeAlbumPhotos.length : info.cap;
  return (
    <Dialog labelledBy="fw-extras" onClose={close} closeLabel={c.mirror.close}>
      <Title id="fw-extras" text={c.extras.title} />
      <p>{c.extras.line(cap, info.overflow, each)}</p>
      <dl className="fw-sum">
        <div><dt>{c.extras.used}</dt><dd>{info.freeQuotaUsedNew} / {info.cap === Infinity ? '∞' : info.cap}</dd></div>
        {info.owned.length > 0 && <div><dt>{c.extras.owned}</dt><dd>{info.owned.length}</dd></div>}
        <div><dt>{c.extras.paid}</dt><dd>{info.overflow} × {each}</dd></div>
        <div><dt>{c.extras.total}</dt><dd>{price(f.freeAlbumCurrencyAbbr, info.overflow * (f.freeAlbumPricePerExtra || 0))}</dd></div>
      </dl>
      <div className="dg-acts">
        <button type="button" className="ln-btn ln-btn-line" onClick={close}>{c.extras.change}</button>
        <button type="button" className="ln-btn ln-btn-pink" onClick={() => { close(); void f.handleFreeCappedDownload(); }}>{c.extras.go}</button>
      </div>
    </Dialog>
  );
}

/** Who is buying: a name and an email. The number to charge is asked where it is charged. */
export function DetailsWindow({ f, c }: Props) {
  const close = () => { f.setDetailsOpen(false); f.pendingBuyRef.current = null; };
  return (
    <Dialog labelledBy="fw-details" onClose={close} busy={f.detailsLoading} closeLabel={c.mirror.close}>
      <Title id="fw-details" text={c.details.title} />
      <p>{c.details.line}</p>
      <form onSubmit={(e) => { e.preventDefault(); void f.handleDetailsSubmit(); }} noValidate>
        <label className="fld">{c.details.name}<input type="text" autoComplete="name" value={f.detailsName} onChange={(e) => f.setDetailsName(e.target.value)} placeholder={c.details.namePh} disabled={f.detailsLoading} autoFocus /></label>
        <label className="fld">{c.details.email}<input type="email" inputMode="email" autoComplete="email" value={f.detailsEmail} onChange={(e) => f.setDetailsEmail(e.target.value)} placeholder={c.details.emailPh} disabled={f.detailsLoading} /></label>
        {f.detailsError && <p className="wrong" role="alert">{f.detailsError}</p>}
        <div className="dg-acts">
          <button type="button" className="ln-btn ln-btn-line" onClick={close} disabled={f.detailsLoading}>{c.details.cancel}</button>
          <button type="submit" className="ln-btn ln-btn-pink" disabled={f.detailsLoading}>{f.detailsLoading ? c.details.busy : c.details.go}</button>
        </div>
      </form>
    </Dialog>
  );
}

/** Coming back for photos that are paid for. Both doors, the code and the email, stay in sight: docs/PAYMENTS.md, rule 6. */
export function UnlockWindow({ f, c }: Props) {
  const byCode = f.unlockMode === 'code', close = () => { f.setUnlockOpen(false); f.setUnlockError(null); };
  return (
    <Dialog labelledBy="fw-unlock" onClose={close} busy={f.unlockLoading} closeLabel={c.mirror.close}>
      <Title id="fw-unlock" text={c.unlock.title} />
      <p>{c.unlock.line}</p>
      <div className="fw-doors" role="group" aria-label={c.album.paidBefore}>
        {(['code', 'email'] as const).map((m) => <button key={m} type="button" aria-pressed={f.unlockMode === m} disabled={f.unlockLoading} onClick={() => { f.setUnlockMode(m); f.setUnlockError(null); }}>{c.unlock[m]}</button>)}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void f.handleUnlockSubmit(); }} noValidate>
        {byCode
          ? <label className="fld fw-code">{c.unlock.codeLabel}<input key="code" type="text" value={f.unlockCodeInput} onChange={(e) => f.setUnlockCodeInput(e.target.value.toUpperCase())} placeholder="UNLK-XXXX-XXXX" autoComplete="off" spellCheck={false} disabled={f.unlockLoading} autoFocus /><small>{c.unlock.codeNote}</small></label>
          : <label className="fld">{c.details.email}<input key="email" type="email" inputMode="email" autoComplete="email" value={f.unlockEmailInput} onChange={(e) => f.setUnlockEmailInput(e.target.value)} placeholder={c.details.emailPh} disabled={f.unlockLoading} autoFocus /><small>{c.unlock.emailNote}</small></label>}
        {f.unlockError && <p className="wrong" role="alert">{f.unlockError}</p>}
        <div className="dg-acts">
          <button type="button" className="ln-btn ln-btn-line" onClick={close} disabled={f.unlockLoading}>{c.unlock.cancel}</button>
          <button type="submit" className="ln-btn ln-btn-pink" disabled={f.unlockLoading}>{f.unlockLoading ? c.unlock.busy : byCode ? c.unlock.go : c.unlock.send}</button>
        </div>
      </form>
    </Dialog>
  );
}
