'use client';
import React, { useId, useState } from 'react';
import { useWizardCopy } from '@/app/sign/wizardCopy';

const Wrong = ({ id, text }: { id: string; text?: string }) => (text ? <p id={`${id}-err`} role="alert" className="wz-wrong">{text}</p> : null);

interface SelectProps {
  /** The field's id, so a page can move focus to it. */
  id?: string;
  /** What is wrong with this field, shown under it and announced. */
  error?: string;
  label: string; required?: boolean; value: string; onChange: (v: string) => void; options: string[]; placeholder?: string;
  /** Shown when the list is empty (the suggestions did not load), so typing still works. */
  typePlaceholder?: string;
}
const OTHER = '__other__';

/**
 * A dropdown that keeps a way out: "Something else" opens a text box. With no
 * options (the list failed to load) it is a plain text box, so nobody is stuck.
 */
export function SuggestSelect({ id: idProp, error, label, required, value, onChange, options, placeholder, typePlaceholder }: SelectProps) {
  const c = useWizardCopy(), auto = useId(), id = idProp ?? auto, [typing, setTyping] = useState(false);
  const bad = error ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-err` } : {}, custom = typing || (value !== '' && !options.includes(value));
  const name = <label htmlFor={id}>{label}{!required && <i> {c.optional}</i>}</label>;
  if (!options.length) return <div className="wz-field">{name}<input id={id} {...bad} type="text" data-cap="words" value={value} onChange={(e) => onChange(e.target.value)} placeholder={typePlaceholder} /><Wrong id={id} text={error} /></div>;
  return (
    <div className="wz-field">
      {name}
      <select id={id} {...bad} value={custom ? OTHER : value} onChange={(e) => { if (e.target.value === OTHER) { setTyping(true); onChange(''); return; } setTyping(false); onChange(e.target.value); }}>
        <option value="">{placeholder}</option>{options.map((o) => <option key={o} value={o}>{o}</option>)}<option value={OTHER}>{c.other}</option>
      </select>
      {custom && <input type="text" data-cap="words" value={value} autoFocus={typing} onChange={(e) => onChange(e.target.value)} placeholder={typePlaceholder} aria-label={`${label}, ${c.ownWords}`} />}
      <Wrong id={id} text={error} />
    </div>
  );
}

/** A text box with ideas to take over. The text stays editable. */
export function SuggestText({ id: idProp, error, label, optional, value, onChange, suggestions, rows = 4, placeholder, note }: {
  id?: string; error?: string; label: string; required?: boolean; optional?: boolean; value: string; onChange: (v: string) => void; suggestions: string[]; rows?: number; placeholder?: string; note?: string;
}) {
  const c = useWizardCopy(), auto = useId(), id = idProp ?? auto;
  return (
    <div className="wz-field">
      <label htmlFor={id}>{label}{optional && <i> {c.optional}</i>}</label>
      {suggestions.length > 0 && <><p>{c.ideas}</p><div className="ln-chips">{suggestions.map((s, i) => <button type="button" key={s} className="ln-chip" onClick={() => onChange(s)} aria-pressed={value.trim() === s}>{c.idea(i + 1)}</button>)}</div></>}
      <textarea id={id} data-cap="sentence" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined} value={value} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder} />
      {note && <p>{note}</p>}
      <Wrong id={id} text={error} />
    </div>
  );
}
