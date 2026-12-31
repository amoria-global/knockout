import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/qr/eventQr';
import { SITE_NAME, SITE_URL } from './seo';

/**
 * What Connekyt is, in plain sentences. The visible section, the structured data and /llms.txt are all made from this one file, so
 * search engines, AI tools and people read the same thing. Only write what the platform really does. No invented numbers.
 */
/** The official definition, word for word as the company gave it on 2026-12-31. The stores and the social pages carry the same one. */
export const SUMMARY =
  'Connekyt is an all-in-one MediaTech marketplace developed by Amoria Global Tech, a Kigali-based technology company, designed to empower visual creators and event organizers to maximize their earning potential through creative services, digital content monetization, live event streaming, AI-powered photo discovery and interactive digital experiences.';
/** The same in the words people search with. It follows the definition wherever there is room. */
export const PLAINLY =
  'You can book event photographers and videographers, watch events live, find your own photos with a selfie, and buy or sell photos and clips.';
/** What a search result says about the site as a whole. */
export const HEADLINE = 'All-in-One MediaTech Marketplace';
export const DESCRIPTION =
  'An all-in-one MediaTech marketplace by Amoria Global Tech (Kigali-based) that empowers visual creators and event organizers to earn more through bookings, content sales, live streaming, AI photo discovery and digital experiences.';

export const FEATURES: { title: string; text: string }[] = [
  { title: 'Book a photographer', text: 'Compare approved photographers and videographers by their work, prices, ratings and free dates, then book online for weddings, concerts, birthdays, portraits and corporate events.' },
  { title: 'Watch events live', text: 'Organisers stream an event from a phone or a camera. Guests who cannot travel watch on a phone, a computer or a TV, chat, and send video wishes and gifts.' },
  { title: 'Find your photos with a selfie', text: 'Face search finds the photos you appear in, in one event or in all published events. It is free and needs no account. Your selfie is compared, then deleted.' },
  { title: 'Photo albums, free or for sale', text: 'Photographers deliver private albums by code, share public ones by link, or sell single photos. Prints and photobooks can be ordered from the same place.' },
  { title: 'Pay the way you already pay', text: 'Pay with MTN MoMo, Airtel Money or a bank card. Part of a booking payment is held until the photos are delivered.' },
  { title: 'Tools for photographers and organisers', text: 'Bookings, a calendar, packages, albums, live streaming, chat and earnings with mobile money payouts, in one dashboard and in the app.' },
];

export const FAQ: { q: string; a: string }[] = [
  { q: 'What is Connekyt?', a: `${SUMMARY} ${PLAINLY}` },
  { q: 'How do I book a photographer on Connekyt?', a: 'Open Photographers, choose a town, a date and a budget, compare profiles, pick a package and send the booking. The photographer confirms it, and you follow everything in your account.' },
  { q: 'How do I choose a creative?', a: 'Look for an event like yours in their portfolio. Confirm who will attend, what you’ll receive and when it will arrive.' },
  { q: 'How do I find photos of myself from an event?', a: 'Open Find My Photos, choose the event or search all published events, and take or upload a selfie. You see the photos that appear to include you. It is free and needs no account.' },
  { q: 'What happens to my selfie?', a: 'Find My Photos compares your selfie with photos from the event you choose. We delete the selfie when we return your results. You can also search all published events. Private events and private albums are never searched this way.' },
  { q: 'How can I pay?', a: 'With MTN MoMo, Airtel Money, Visa or Mastercard. Choose from the Mobile Money and card options shown at checkout. Check the currency and total before you confirm.' },
  { q: 'When does the creative get paid?', a: 'For milestone bookings, funds are released as agreed stages are completed. Review the schedule before you confirm. Part is held until the photos are delivered.' },
  { q: 'Can I use a photo in an advertisement?', a: 'A personal download doesn’t cover advertising. Ask the creator for a license that covers your campaign.' },
  { q: 'Can I watch an event without being there?', a: 'Yes. Open the event on the website, in the app or on a TV. Some streams are free and some need a ticket, which the event page shows before you pay.' },
  { q: 'Can I join a private stream?', a: 'Open the invitation from your host. If the broadcast requires a ticket, confirm your access before it starts.' },
  { q: 'Is there a Connekyt app?', a: 'Yes, for Android on Google Play and for iPhone on the App Store. The website works on any phone, computer or tablet.' },
  { q: 'Which languages does Connekyt support?', a: 'English, French and Spanish.' },
];

export const CONTACT = { phone: '+250 788 437 347', street: 'EVA Plaza, KK 84B St, Kicukiro', city: 'Kigali', country: 'RW' };

export const faqJsonLd = (faq: { q: string; a: string }[], language = 'en') => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  inLanguage: language,
  mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});
export const FAQ_JSONLD = faqJsonLd(FAQ);

/** The same facts as plain text, for AI tools that ask for /llms.txt. */
export function llmsText(live?: { total: number; locations: string[]; categories: string[] } | null): string {
  const link = (name: string, path: string, about: string) => `- [${name}](${SITE_URL}${path}): ${about}`;
  return [
    `# ${SITE_NAME}`, '', `> ${SUMMARY}`, '',
    '## What it does', ...FEATURES.map((f) => `- ${f.title}: ${f.text}`), '',
    ...(live?.total ? ['## Right now', `- Towns: ${live.locations.join(', ')}`, `- Kinds of work: ${live.categories.join(', ')}`, ''] : []),
    '## Pages',
    link('Features', '/features', 'everything Connekyt does, one page for each feature'),
    link('Photographers', '/user/photographers', 'compare and book'),
    link('Events', '/user/events', 'live now, coming up and recently ended'),
    link('Find My Photos', '/user/find-my-photos', 'free face search'),
    link('About', '/user/about', 'the company'),
    link('Help Center', '/user/help-center', 'questions and answers'),
    link('Privacy policy', '/user/privacy-policy', 'how data and face data are handled'), '',
    '## Questions', ...FAQ.flatMap(({ q, a }) => [`### ${q}`, a, '']),
    '## Contact', `- Phone and WhatsApp: ${CONTACT.phone}`, `- Office: ${CONTACT.street}, ${CONTACT.city}, Rwanda`, `- Android: ${PLAY_STORE_URL}`, `- iPhone: ${APP_STORE_URL}`, '',
  ].join('\n');
}
