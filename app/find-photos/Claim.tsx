'use client';
import FreeAlbumUnlockCard from '../components/FreeAlbumUnlockCard';
import OtpInput from '../components/OtpInput';
import { attemptsText, formatCountdown, lockText, OTP_LENGTH } from '@/lib/otp';
import Title from '../landing/Title';
import type { FindCopy } from './copy';
import type { Find } from './usePhotos';

/** A free album is opened with the email it was sent to, then with the code from that email. */
export default function Claim({ f, c }: { f: Find; c: FindCopy }) {
  const locked = f.freeLockSeconds > 0, held = locked || f.freeResendSeconds > 0;
  return (
    <section className="fc" aria-labelledby="fp-claim">
      <div className="fc-pics" aria-hidden="true">{['p1', '0145', 'g1', 'b4', '0307'].map((id) => <img key={id} src={`/landing/w${id}.webp`} alt="" width={330} height={440} />)}</div>
      <div className="fc-card">
        <p className="fp-kind">{c.claim.free}</p>
        {f.freeAlbumFlow === 'email' ? (
          <form onSubmit={(e) => { e.preventDefault(); void f.handleFreeAlbumRequestAccess(); }}>
            <Title as="h1" id="fp-claim" text={c.claim.title} />
            {(f.freeAlbumTitle || f.freeAlbumPhotographer) && <p className="fc-name"><b>{f.freeAlbumTitle}</b>{f.freeAlbumPhotographer && <span>{c.claim.by(f.freeAlbumPhotographer)}</span>}</p>}
            <p>{c.claim.line}</p>
            <label className="fld">{c.claim.email}
              <input type="email" autoComplete="email" inputMode="email" placeholder={c.details.emailPh} value={f.freeAlbumEmail} aria-invalid={!!f.freeAlbumError} onChange={(e) => { f.setFreeAlbumEmail(e.target.value); f.setFreeAlbumError(''); }} />
            </label>
            {f.freeAlbumError && <p className="wrong" role="alert">{f.freeAlbumError}</p>}
            <FreeAlbumUnlockCard code={f.inviteCode.trim()} message={f.freeAlbumError} onUnlocked={f.reopenWithCode} />
            <div className="fc-acts">
              <button type="submit" className="ln-btn ln-btn-pink" disabled={f.freeAlbumLoading || !f.freeAlbumEmail.trim()}>{f.freeAlbumLoading ? c.claim.sending : c.claim.send}</button>
              <button type="button" className="ln-text" onClick={() => { f.setFreeAlbumFlow('idle'); f.setFreeAlbumError(''); }}>{c.claim.back}</button>
            </div>
          </form>
        ) : (
          <>
            <Title as="h1" id="fp-claim" text={c.claim.inbox} />
            <p>{c.claim.sent} <b className="fc-mail">{f.maskEmail(f.freeAlbumEmail)}</b></p>
            <div className="fc-otp">
              <OtpInput
                id="free-album-code"
                value={f.freeAlbumOtp}
                onChange={(v) => { f.setFreeAlbumOtp(v); if (f.freeAlbumError) f.setFreeAlbumError(''); }}
                onComplete={(code) => { void f.handleFreeAlbumVerify(code); }}
                error={locked ? lockText(f.freeLockSeconds) : (f.freeAlbumError || undefined)}
                hint={!locked && f.freeAlbumError ? attemptsText(f.freeAttemptsLeft ?? undefined) : undefined}
                busy={f.freeAlbumLoading}
                disabled={locked}
                shakeKey={f.freeShake}
                accent="var(--navy)"
                colors={{ border: 'var(--edge)', bg: 'var(--page)', text: 'var(--ink)', muted: 'var(--soft)' }}
              />
            </div>
            <div className="fc-acts">
              <button type="button" className="ln-btn ln-btn-pink" onClick={() => void f.handleFreeAlbumVerify()} disabled={f.freeAlbumLoading || f.freeAlbumOtp.length < OTP_LENGTH || locked}>{f.freeAlbumLoading ? c.claim.checking : c.claim.open}</button>
              <button type="button" className="ln-text" onClick={() => { f.setFreeAlbumFlow('email'); f.setFreeAlbumOtp(''); f.setFreeAlbumError(''); }}>{c.claim.change}</button>
            </div>
            <p className="ln-fine fc-again">{c.claim.none} <button type="button" className="ln-text" onClick={() => void f.handleFreeAlbumResendOtp()} disabled={f.freeAlbumLoading || held}>{f.freeResendSeconds > 0 ? c.claim.resendIn(formatCountdown(f.freeResendSeconds)) : c.claim.resend}</button></p>
          </>
        )}
      </div>
    </section>
  );
}
