import { describe, expect, it } from 'vitest';
import { capitals, capitalStart } from './capitals';

describe('names and places begin with capitals', () => {
  it.each([
    ['ishimwe eric', 'Ishimwe Eric'], ['Ishimwe Eric', 'Ishimwe Eric'], ['luxlens studio', 'Luxlens Studio'], ['osee Nziratimana', 'Osee Nziratimana'], ['jean-paul', 'Jean-Paul'], ['o’neil d\'andrea', 'O’Neil D\'Andrea'], ["eric's studio", "Eric's Studio"],
    ['KCpictures.rw', 'KCpictures.rw'], ['DALLAS PICTURES.RW', 'DALLAS PICTURES.RW'], ['dr_dodge_it', 'Dr_dodge_it'], ['élodie', 'Élodie'], ['kigali, nyarugenge', 'Kigali, Nyarugenge'], ['(kigali)', '(Kigali)'], ['3d studio', '3d Studio'], ['', ''],
  ])('%s', (a, b) => expect(capitals(a)).toBe(b));
  it('leaves addresses, handles and names with capitals inside alone', () => { for (const x of ['aline@mail.com', '@kigali', 'https://connekyt.com/a', 'www.studio.rw', 'iShoot']) expect(capitals(x)).toBe(x); });
  it('keeps what is typed as long as it was, so a cursor stays where it is', () => expect(capitals('ishimwe  eric ')).toHaveLength('ishimwe  eric '.length));
});
describe('longer texts begin with a capital', () => {
  it.each([['we photograph weddings. we love it! and you?', 'We photograph weddings. We love it! And you?'], ['iPhone photos', 'iPhone photos'], ['connekyt.com is ours', 'connekyt.com is ours'], ['wedding of aline', 'Wedding of aline']])('%s', (a, b) => expect(capitalStart(a)).toBe(b));
});
