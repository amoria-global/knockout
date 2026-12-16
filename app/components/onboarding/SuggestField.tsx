'use client';

import React, { useId, useState } from 'react';

const PINK = '#F20C8F';
const PINK_TEXT = '#C70874'; // 5.6:1 on white; the brand pink is 4.0:1, short of AA for small text
const INPUT_BG = '#f9fafb';
const INPUT_BORDER = '#e5e7eb';
const TEXT_PRIMARY = '#111827';
const TEXT_SECONDARY = '#40444d';
const TEXT_MUTED = '#6b7280';
const OTHER = '__other__';

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '11px 14px', background: INPUT_BG,
  border: `1.5px solid ${INPUT_BORDER}`, borderRadius: 11, color: TEXT_PRIMARY,
  fontSize: 14, outline: 'none', boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block', color: PINK_TEXT, fontSize: 11, fontWeight: 700,
  letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 7,
};

interface SelectProps {
  label: string;
  required?: boolean;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder?: string;
  /** Shown when the list is empty (the suggestions did not load), so typing still works. */
  typePlaceholder?: string;
}

/**
 * A dropdown that keeps a way out: "Something else" opens a text box. With no
 * options (the list failed to load) it is a plain text box, so nobody is stuck.
 */
export function SuggestSelect({ label, required, value, onChange, options, placeholder = 'Choose one', typePlaceholder }: SelectProps) {
  const id = useId();
  const [typing, setTyping] = useState(false);
  const known = options.includes(value);
  const custom = typing || (value !== '' && !known);
  const star = required ? <span style={{ color: '#DC2626' }}> *</span> : null;

  if (options.length === 0) {
    return (
      <div>
        <label htmlFor={id} style={labelStyle}>{label}{star}</label>
        <input id={id} type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={typePlaceholder} style={inputStyle} />
      </div>
    );
  }
  return (
    <div>
      <label htmlFor={id} style={labelStyle}>{label}{star}</label>
      <select
        id={id}
        value={custom ? OTHER : value}
        onChange={e => {
          if (e.target.value === OTHER) { setTyping(true); onChange(''); return; }
          setTyping(false);
          onChange(e.target.value);
        }}
        style={{ ...inputStyle, appearance: 'auto' as const }}
      >
        <option value="">{placeholder}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
        <option value={OTHER}>Something else, I will type it</option>
      </select>
      {custom && (
        <input type="text" value={value} autoFocus={typing} onChange={e => onChange(e.target.value)}
          placeholder={typePlaceholder ?? 'Type it here'} aria-label={`${label}, your own wording`}
          style={{ ...inputStyle, marginTop: 8 }} />
      )}
    </div>
  );
}

interface TextProps {
  label: string;
  required?: boolean;
  optional?: boolean;
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
  rows?: number;
  placeholder?: string;
}

/** A text box with tap-to-use suggestion chips. The text stays editable. */
export function SuggestText({ label, required, optional, value, onChange, suggestions, rows = 4, placeholder }: TextProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} style={labelStyle}>
        {label}
        {required && <span style={{ color: '#DC2626' }}> *</span>}
        {optional && <span style={{ color: TEXT_MUTED, fontWeight: 500, textTransform: 'none', letterSpacing: 0 }}> (optional)</span>}
      </label>
      {suggestions.length > 0 && (
        <>
          <p style={{ color: TEXT_MUTED, fontSize: 12, margin: '0 0 6px' }}>
            We filled in a suggestion. Tap another to swap it, or edit the text.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {suggestions.map((s, i) => {
              const sel = value.trim() === s;
              return (
                <button type="button" key={s} onClick={() => onChange(s)} aria-pressed={sel}
                  style={{
                    padding: '10px 14px', minHeight: 44, borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
                    background: sel ? 'rgba(242,12,143,0.08)' : '#fff',
                    border: sel ? `1.5px solid ${PINK}` : `1.5px solid ${INPUT_BORDER}`,
                    color: sel ? PINK_TEXT : TEXT_SECONDARY,
                  }}>
                  Option {i + 1}
                </button>
              );
            })}
          </div>
        </>
      )}
      <textarea id={id} value={value} onChange={e => onChange(e.target.value)} rows={rows} placeholder={placeholder}
        style={{ ...inputStyle, resize: 'vertical' as const, fontFamily: 'inherit', lineHeight: 1.5 }} />
    </div>
  );
}
