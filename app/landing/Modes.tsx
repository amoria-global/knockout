'use client';
import Dial from '../features/Dial';
import { SHORT } from '../features/words/short';
import { useL } from '../features/words/use';
import { IS } from './definition';
import Title from './Title';

/** What Connekyt is, in the company's own words, and everything it does on one dial. */
export default function Modes() {
  const l = useL();
  return (
    <section id="features" className="md" aria-labelledby="md-title">
      <div className="ln-in">
        <div className="md-say"><Title id="md-title" text={SHORT[l].h1} /><p>{IS[l]}</p></div>
        <Dial />
      </div>
    </section>
  );
}
