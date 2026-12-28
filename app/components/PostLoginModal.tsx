'use client';
import { capitals } from '@/lib/text/capitals';
import Dialog from './Dialog';
import { useSignCopy } from '../sign/copy';
import './sizes.css';
import '../styles/base.css';

/** After a login that did not come from somewhere: to the dashboard, or on with what one was doing. Closing it means staying. */
export default function PostLoginModal({ isOpen, userName, onKeepExploring, onGoToDashboard }: { isOpen: boolean; userName: string; customerType?: string; onKeepExploring: () => void; onGoToDashboard: () => void }): React.JSX.Element | null {
  const c = useSignCopy();
  if (!isOpen) return null;
  return (
    <div className="ln">
      <Dialog labelledBy="post-login-title" onClose={onKeepExploring} closeLabel={c.stay}>
        <h2 id="post-login-title">{c.hello(capitals(userName))}</h2><p>{c.helloLine}</p>
        <div className="dg-acts"><button type="button" className="ln-btn ln-btn-line" onClick={onKeepExploring}>{c.stay}</button><button type="button" className="ln-btn ln-btn-pink" onClick={onGoToDashboard}>{c.toDash}</button></div>
      </Dialog>
    </div>
  );
}
