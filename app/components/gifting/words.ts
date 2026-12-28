'use client';
import { useContext } from 'react';
import { LanguageContext } from '../../providers/LanguageProvider';

const en = {
  bar: 'Gifts', first: (n?: string) => (n ? `Be the first to send ${n} a gift` : 'Be the first to send a gift'), top: 'Top givers', all: 'All gifts', open: (g: string, p: string) => `Send ${g}, ${p}`, gifts: (n: number) => (n === 1 ? '1 gift' : `${n} gifts`),
  sent: (g: string) => `sent ${g}`, you: 'You', tray: (n?: string) => (n ? `A gift for ${n}` : 'Send a gift'), any: 'Any amount', send: (g: string, p: string) => `Send ${g}, ${p}`, choose: 'Choose a gift', words: 'Say something with it', scale: 'Tap a gift to see its show',
  thanks: 'Thank you!', seen: (g: string, n?: string) => (n ? `${n} sees your gift on the stream: ${g}.` : `Your gift is on the stream: ${g}.`), also: (m: string) => `And ${m} goes to families who need it.`, more: 'Send another', close: 'Close',
};
type Words = typeof en;
const fr: Words = {
  bar: 'Cadeaux', first: (n) => (n ? `Offrez le premier cadeau à ${n}` : 'Offrez le premier cadeau'), top: 'Les plus généreux', all: 'Tous les cadeaux', open: (g, p) => `Offrir : ${g}, ${p}`, gifts: (n) => (n === 1 ? '1 cadeau' : `${n} cadeaux`),
  sent: (g) => `a offert : ${g}`, you: 'Vous', tray: (n) => (n ? `Un cadeau pour ${n}` : 'Offrir un cadeau'), any: 'Montant libre', send: (g, p) => `Offrir : ${g}, ${p}`, choose: 'Choisissez un cadeau', words: 'Ajoutez quelques mots', scale: 'Touchez un cadeau pour le voir jouer',
  thanks: 'Merci !', seen: (g, n) => (n ? `${n} voit votre cadeau en direct : ${g}.` : `Votre cadeau est en direct : ${g}.`), also: (m) => `Et ${m} vont à des familles dans le besoin.`, more: 'Encore un', close: 'Fermer',
};
const es: Words = {
  bar: 'Regalos', first: (n) => (n ? `Envía el primer regalo a ${n}` : 'Envía el primer regalo'), top: 'Los más generosos', all: 'Todos los regalos', open: (g, p) => `Enviar: ${g}, ${p}`, gifts: (n) => (n === 1 ? '1 regalo' : `${n} regalos`),
  sent: (g) => `envió: ${g}`, you: 'Tú', tray: (n) => (n ? `Un regalo para ${n}` : 'Enviar un regalo'), any: 'Otra cantidad', send: (g, p) => `Enviar: ${g}, ${p}`, choose: 'Elige un regalo', words: 'Di algo con él', scale: 'Toca un regalo para verlo en acción',
  thanks: '¡Gracias!', seen: (g, n) => (n ? `${n} ve tu regalo en directo: ${g}.` : `Tu regalo está en directo: ${g}.`), also: (m) => `Y ${m} van a familias que lo necesitan.`, more: 'Enviar otro', close: 'Cerrar',
};
const ALL = { en, fr, es };
export function useGiftWords() { const l = useContext(LanguageContext)?.locale, k = (l && l in ALL ? l : 'en') as keyof typeof ALL; return { w: ALL[k], locale: k as string }; }
/** A price the way every payment window writes it. */
export const money = (code: string, n: number) => (code === 'USD' ? `$${n.toLocaleString('en-US')}` : `${code} ${n.toLocaleString('en-US')}`);
