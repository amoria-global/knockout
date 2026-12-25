/** Small red stars that twinkle one after another round a live card or button. Slow and staggered, so nothing ever flashes. */
export default function Sparks({ n = 6 }: { n?: number }) {
  return <span className="ck-sparks" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>;
}
