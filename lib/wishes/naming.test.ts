import { describe, expect, it } from 'vitest';
import { allAsMoments, asMoments, isQuiet, isWedding, lookOf } from './naming';

describe('only weddings have wishes', () => {
  // The same cases stand in WishWordsTest.java.
  it.each([
    ['Aline & Eric', 'Wedding', null, true], ['Aline & Eric at St Michel Church', 'Wedding', null, true], ['Gusaba no Gukwa', 'Cultural', null, true], ['Ben & Raya Wedding Wishes', null, null, true],
    ['A big day', 'Gathering', 'marriage;love', true], ['Easter Jubilee', 'Concert', 'live', false], ['Grace turns 30', 'Birthday', null, false], ['Memorial of a wedding singer', 'Religious', null, false], ['Untitled', null, null, false],
  ])('%s, %s', (title, category, tags, yes) => expect(isWedding({ title, category, tags })).toBe(yes));
});

describe('flowers and hearts are for weddings', () => {
  it.each([
    ['Aline & Eric', 'Wedding', null, 'love'], ['Ben & Raya Wedding Wishes', null, null, 'love'], ['Ten years', 'Anniversary', null, 'love'],
    // a phone brand, posted without a category, stood among roses (2026-12-31)
    ['Share moments with a brand', null, null, 'light'], ['Easter Jubilee', 'Concert', null, 'light'], ['Annual meeting', 'Corporate', null, 'light'], ['Grace turns 30', 'Birthday', null, 'light'],
    ['Burial of Mama', 'Other', null, 'calm'], ['Memorial of a wedding singer', 'Wedding', null, 'calm'],
  ])('%s, %s', (title, category, tags, look) => expect(lookOf({ title, category, tags })).toBe(look));
  it('keeps the crowd with its hands up away from a conference and a farewell', () => {
    for (const e of [{ title: 'Kigali Tech Summit 2027' }, { title: 'Open day', category: 'Conference' }, { title: 'Funeral service' }]) expect(isQuiet(e), e.title).toBe(true);
    for (const e of [{ title: 'Share moments with a brand' }, { title: 'Umudende Live Concert', category: 'Concert' }, { title: 'Aline & Eric', category: 'Wedding' }]) expect(isQuiet(e), e.title).toBe(false);
  });
});

describe('the same sentence with the other word', () => {
  it.each([
    ['Send a wish', 'Share a moment'], ['Wishes & Memories', 'Moments & Memories'], ['Your wish goes up on the big screen during the event, once the host says yes.', 'Your moment goes up on the big screen during the event, once the host says yes.'],
    ['You are sending wishes too quickly. Please wait a moment.', 'You are sharing moments too quickly. Please wait a moment.'], ['Send your wishes', 'Share your moments'], ['Wish card', 'Moment card'],
    ['Envoyez un vœu', 'Partagez un moment'], ['Les vœux sont clos pour cet événement.', 'Les moments sont clos pour cet événement.'], ['Ils voient l’événement et envoient leur vœu.', 'Ils voient l’événement et partagent leur moment.'],
    ['Enviar un deseo', 'Compartir un momento'], ['Envía un deseo', 'Comparte un momento'], ['ven el evento y envían su deseo.', 'ven el evento y comparten su momento.'], ['Los deseos están cerrados para este evento.', 'Los momentos están cerrados para este evento.'],
    ['Send this card', 'Send this card'],
  ])('%s', (from, to) => expect(asMoments(from)).toBe(to));
  it('never touches what somebody wrote', () => {
    const w = allAsMoments({ share: (t: string) => `${t}: send a wish`, tabs: ['Wishes'], n: 3 });
    expect(w.share('Best wishes, Grandma')).toBe('Best wishes, Grandma: share a moment'); expect(w.tabs).toEqual(['Moments']); expect(w.n).toBe(3);
  });
});
