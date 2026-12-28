import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOOKS, artOf, codeOf, giftName, parseGiftChatRow, sizeOf, topGivers, type LiveGiftEvent } from './gifts';
import { showLength } from './stage';

const gift = (sender: string, code: string, amountUsd: number): LiveGiftEvent => ({ id: `${sender}${code}${amountUsd}`, sender, code, name: code, emoji: '', amountUsd, big: false });
describe('the gifts of a stream', () => {
  it('have a picture that exists and a show, all of them', () => {
    expect(Object.keys(LOOKS)).toHaveLength(15);
    for (const c of Object.keys(LOOKS)) { expect(fs.existsSync(`public${artOf(c)}`), c).toBe(true); expect(showLength(c), c).toBeGreaterThan(2); }
  });
  it('that nobody has drawn yet are shown wrapped, under their own name', () => {
    expect(codeOf('ELEPHANT')).toBe('GIFT'); expect(giftName('ELEPHANT', 'Elephant', 'fr')).toBe('Elephant'); expect(giftName(null, 'x', 'fr')).toBe('Cadeau'); expect(giftName('ROSE', 'Rose', 'es')).toBe('Rosa');
  });
  it('are read from the chat, also from old or broken rows', () => {
    expect(parseGiftChatRow({ id: 1, chatType: 'TEXT' })).toBeNull();
    expect(parseGiftChatRow({ id: 1, chatType: 'GIFT', viewerUsername: 'Aline', giftMeta: '{broken' })).toMatchObject({ sender: 'Aline', code: null, amountUsd: null, big: false });
    expect(parseGiftChatRow({ id: 2, chatType: 'GIFT', giftMeta: JSON.stringify({ code: 'LION', amountUsd: '100.00', bigAnimation: true, senderName: 'Eric', message: ' Bravo ' }) })).toMatchObject({ sender: 'Eric', amountUsd: 100, big: true, message: 'Bravo' });
  });
  it('take the room their price asks for', () => { expect(sizeOf(gift('a', 'ROSE', 5))).toBe('small'); expect(sizeOf(gift('a', 'CAKE', 12))).toBe('middle'); expect(sizeOf(gift('a', 'ROCKET', 75))).toBe('big'); });
  it('put the most generous first and leave out who gave no name', () => {
    expect(topGivers([gift('Eric', 'HEART', 2), gift('Aline', 'CROWN', 50), gift('Eric', 'ROSE', 5), gift('A viewer', 'LION', 100)]).map((x) => [x.name, x.gifts.length])).toEqual([['Aline', 1], ['Eric', 2]]);
  });
});
