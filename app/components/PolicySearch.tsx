'use client';

import React, { useId, useMemo, useState } from 'react';
import { searchPolicy, searchTerms, splitByTerms, type PolicySection } from '@/lib/policy/search';

/** Wraps the matching words of a text, or of every string inside React content, in <mark>. */
export function highlight(node: unknown, query: string): React.ReactNode {
  const terms = searchTerms(query);
  if (typeof node === 'string') {
    if (terms.length === 0) return node;
    return splitByTerms(node, terms).map((p, i) =>
      p.match ? (
        <mark key={i} style={{ background: '#fde68a', color: 'inherit', borderRadius: 3, padding: '0 1px' }}>{p.text}</mark>
      ) : (
        <React.Fragment key={i}>{p.text}</React.Fragment>
      ),
    );
  }
  if (terms.length === 0 || node == null || typeof node !== 'object') return node as React.ReactNode;
  if (Array.isArray(node)) return node.map((n, i) => <React.Fragment key={i}>{highlight(n, query)}</React.Fragment>);
  if (React.isValidElement<{ children?: unknown }>(node)) {
    const kids = node.props.children;
    if (kids === undefined) return node;
    return React.cloneElement(node, undefined, highlight(kids, query));
  }
  return node as React.ReactNode;
}

interface Props {
  sections: PolicySection[];
  /** Called with the section index when a result is chosen; the page scrolls to it. */
  onSelect: (index: number) => void;
  /** Lets the page highlight the same words inside the section text. */
  onQueryChange?: (query: string) => void;
  placeholder?: string;
}

export default function PolicySearch({ sections, onSelect, onQueryChange, placeholder = 'Search this page, for example refund or cookies' }: Props): React.JSX.Element {
  const [query, setQuery] = useState('');
  const id = useId();
  const hits = useMemo(() => searchPolicy(sections, query), [sections, query]);
  const active = query.trim().length > 0;

  const update = (q: string) => {
    setQuery(q);
    onQueryChange?.(q);
  };

  return (
    <div className="ps-wrap" role="search">
      <style>{`
        .ps-wrap{position:sticky;top:72px;z-index:30;max-width:780px;width:calc(100% - 32px);margin:0 auto 16px;font-family:inherit}
        .ps-box{display:flex;align-items:center;gap:10px;background:#fff;border:1.5px solid #cbd5e1;border-radius:14px;padding:0 12px;min-height:52px;box-shadow:0 6px 24px rgba(8,58,133,.12)}
        .ps-box:focus-within{border-color:#083A85;box-shadow:0 0 0 3px rgba(8,58,133,.2),0 6px 24px rgba(8,58,133,.12)}
        .ps-input{flex:1;min-width:0;border:0;outline:0;background:transparent;font-size:16px;color:#0f172a;height:48px}
        .ps-input::placeholder{color:#64748b}
        .ps-clear{border:0;background:#e2e8f0;color:#0f172a;border-radius:999px;min-width:44px;height:32px;font-size:13px;font-weight:600;cursor:pointer}
        .ps-clear:focus-visible{outline:3px solid #083A85;outline-offset:2px}
        .ps-panel{margin-top:8px;background:#fff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 12px 32px rgba(8,58,133,.16);max-height:min(60vh,420px);overflow:auto}
        .ps-count{padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #e2e8f0}
        .ps-hit{display:block;width:100%;text-align:left;border:0;background:transparent;padding:12px 14px;cursor:pointer;color:#0f172a}
        .ps-hit+.ps-hit{border-top:1px solid #f1f5f9}
        .ps-hit:hover,.ps-hit:focus-visible{background:#eff6ff;outline:none}
        .ps-hit:focus-visible{box-shadow:inset 0 0 0 2px #083A85}
        .ps-title{font-weight:700;color:#083A85;font-size:15px}
        .ps-snip{display:block;margin-top:2px;font-size:13px;line-height:1.5;color:#475569}
        .ps-empty{padding:16px 14px;font-size:14px;color:#475569}
      `}</style>
      <div className="ps-box">
        <i className="bi bi-search" aria-hidden="true" style={{ color: '#64748b', fontSize: 16 }} />
        <label htmlFor={id} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Search this page</label>
        <input
          id={id}
          className="ps-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          placeholder={placeholder}
          onChange={(e) => update(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') update(''); }}
        />
        {query ? <button type="button" className="ps-clear" onClick={() => update('')} aria-label="Clear search">Clear</button> : null}
      </div>
      {active ? (
        <div className="ps-panel">
          <div className="ps-count" role="status" aria-live="polite">
            {hits.length === 0 ? 'No matches' : `${hits.length} ${hits.length === 1 ? 'section matches' : 'sections match'}`}
          </div>
          {hits.length === 0 ? (
            <div className="ps-empty">Nothing found for &ldquo;{query.trim()}&rdquo;. Try a shorter or different word.</div>
          ) : (
            hits.map((h) => (
              <button
                key={h.index}
                type="button"
                className="ps-hit"
                onClick={() => { onSelect(h.index); }}
              >
                <span className="ps-title">{highlight(h.title, query)}</span>
                <span className="ps-snip">{highlight(h.snippet, query)}</span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
