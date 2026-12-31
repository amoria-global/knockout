import { Fragment } from 'react';

/**
 * A main heading with one or two words in calligraphy: "Come into *focus*." The starred words are written by pen as they come into
 * view; {@code _word_} is pen without colour. It stays one line of real text with its real spaces.
 */
export default function Title({ text, id, as: Tag = 'h2', className }: { text: string; id?: string; as?: 'h1' | 'h2' | 'h3' | 'p'; className?: string }) {
  return (
    <Tag id={id} className={className}>
      {text.split(/(\*[^*]+\*[.,!?]?|_[^_]+_[.,!?]?)/).map((part, i) => {
        const end = /[.,!?]$/.test(part) ? part.slice(-1) : '', pen = end ? part.slice(0, -1) : part;
        if (!/^[*_]/.test(part) || pen.length < 3) return <Fragment key={i}>{part}</Fragment>;
        const look = pen[0] === '*' ? 'ln-ink ln-ink-grad' : 'ln-ink', words = pen.slice(1, -1);
        if (!end) return <em key={i} className={look}>{words}</em>;
        // A full stop never stands alone on the next line. A long phrase may need two lines, so there only its last word holds the stop.
        const cut = words.length < 13 ? 0 : words.lastIndexOf(' ') + 1;
        return <Fragment key={i}>{cut > 0 && <><em className={look}>{words.slice(0, cut - 1)}</em>{' '}</>}<span className="ln-keep"><em className={look}>{words.slice(cut)}</em>{end}</span></Fragment>;
      })}
    </Tag>
  );
}
/** The same words with the marks taken out. */
export const plain = (text: string) => text.replace(/[*_]/g, '');
