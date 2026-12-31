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
        const word = <em className={pen[0] === '*' ? 'ln-ink ln-ink-grad' : 'ln-ink'}>{pen.slice(1, -1)}</em>;
        // A full stop never stands alone on the next line. A long phrase may need two lines itself, so it is left as it was.
        return end && pen.length < 15 ? <span key={i} className="ln-keep">{word}{end}</span> : <Fragment key={i}>{word}{end}</Fragment>;
      })}
    </Tag>
  );
}
/** The same words with the marks taken out. */
export const plain = (text: string) => text.replace(/[*_]/g, '');
