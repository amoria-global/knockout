'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import OtpInput from '@/app/components/OtpInput';
import { sendLoginCode, verifyLoginCode } from '@/lib/APIs/auth/workspace/route';
import { useAuth } from '@/app/providers/AuthProvider';
import { workspaceDestination } from '@/lib/utils/workspace-entry';
import { buildTotpUrl } from '@/lib/utils/two-factor-url';
import { useNight } from '@/app/booking/night';
import { useSignCopy } from '@/app/sign/copy';
import { useWords } from '@/app/sign/words';
import { ToMail } from '@/app/sign/Parts';
import Frame, { Field } from '@/app/sign/Frame';

/**
 * "Email me a code instead": a collaborator signs in with a six-digit code sent to their email rather than a password.
 * The answer to "send" is the same whether or not the address can use this, so it never says who has an account. A
 * second factor, if the login has one, still follows (the code page for it is the ordinary sign-in code page).
 */


export default function LoginCode(): React.JSX.Element {
  const c = useSignCopy(), w = useWords(), night = useNight();
  const router = useRouter();
  const { login: loginUser } = useAuth();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [shake, setShake] = useState(0);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await sendLoginCode(email.trim().toLowerCase());
      if (!res.success) {
        setError(res.error || 'Please try again in a few minutes.');
        return;
      }
      setStep('code');
      setCooldown(60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value: string) => {
    if (busy || value.length < 6) return;
    setBusy(true);
    setError('');
    try {
      const res = await verifyLoginCode(email.trim().toLowerCase(), value);
      const data = res.data;
      if (res.success && data?.twoFactorRequired && data?.customerId) {
        router.push(buildTotpUrl(data));
        return;
      }
      if (!res.success || !data?.token) {
        setError(res.error || 'That code did not work.');
        setShake((n) => n + 1);
        setCode('');
        return;
      }
      loginUser(
        {
          id: data.customerId ? String(data.customerId) : '',
          firstName: data.firstName || '',
          lastName: data.lastName || '',
          email: data.email || email.trim(),
          phone: data.phone || '',
          customerId: data.customerId ? String(data.customerId) : '',
          customerType: data.customerType || 'Collaborator',
        },
        data.token,
      );
      const dest = workspaceDestination(data.workspaces);
      if (dest.startsWith('http')) window.location.href = dest;
      else router.push(dest);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Frame make={{ kind: 'face', done: step === 'code' ? 1 : 0, sharp: code.length / 6 }} say={w.sayFace} shake={shake}>
      <h1>{step === 'email' ? c.teamTitle : c.codeTitle}</h1><p>{step === 'email' ? c.teamLine : c.teamSent(email)}</p>
      {step === 'email' ? (
        <>
          <form onSubmit={send} noValidate>
            <Field id="lc-email" label={c.email}><input id="lc-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            {error && <p className="si-bad" role="alert">{error}</p>}
            <button type="submit" className="ln-btn ln-btn-pink" disabled={busy || !email.trim()}>{busy ? c.sending : c.sendCode}</button>
          </form>
          <p className="si-end">{c.teamOnly} <Link href="/user/auth/forgotpswd">{c.forgot}</Link></p>
        </>
      ) : (
        <div className="si-code">
          <OtpInput value={code} onChange={setCode} onComplete={verify} error={error} busy={busy} shakeKey={shake} id="lc-code" label={c.code} accent={night ? '#9cc2ff' : '#083A85'} colors={night ? { border: '#435576', bg: '#162136', text: '#eef3fb', muted: '#b4c0d4' } : { border: '#bcc8d8', bg: '#fff', text: '#14181f', muted: '#414b5a' }} />
          <button type="button" className="ln-text" onClick={() => send()} disabled={cooldown > 0 || busy}>{cooldown > 0 ? c.newIn(cooldown) : c.newCode}</button>
          <ToMail email={email} />
        </div>
      )}
      <p className="si-end"><Link href="/user/auth/login">{c.usePass}</Link></p>
    </Frame>
  );
}
