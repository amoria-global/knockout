import { Fragment } from 'react';

/**
 * A main heading with one or two words in calligraphy: "Come into *focus*." The starred words are written by pen as they come into
 * view; {@code _word_} is pen without colour. It stays one line of real text with its real spaces.
 */
export default function Title({ text, id, as: Tag = 'h2', className }: { text: string; id?: string; as?: 'h1' | 'h2' | 'h3' | 'p'; className?: string }) {
  return (
    <Tag id={id} className={className}>
      {text.split(/(\*[^*]+\*|_[^_]+_)/).map((part, i) => (/^[*_]/.test(part) && part.length > 2
        ? <em key={i} className={part[0] === '*' ? 'ln-ink ln-ink-grad' : 'ln-ink'}>{part.slice(1, -1)}</em>
        : <Fragment key={i}>{part}</Fragment>))}
    </Tag>
  );
}
/** The same words with the marks taken out. */
export const plain = (text: string) => text.replace(/[*_]/g, '');
