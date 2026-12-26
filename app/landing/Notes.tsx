import type { Note } from './copy';

/** Three short notes under a section, set in type only. Each may end in a link: {@code to} holds the addresses in the same order. */
export default function Notes({ list, to = [], className = '' }: { list: Note[]; to?: string[]; className?: string }) {
  return (
    <ul className={`ln-notes ${className}`}>
      {list.map((n, i) => (
        <li key={n.name}>
          <h3>{n.name}</h3>
          <p>{n.text}</p>
          {n.go && to[i] && <a className="ln-text" href={to[i]}>{n.go}</a>}
        </li>
      ))}
    </ul>
  );
}
