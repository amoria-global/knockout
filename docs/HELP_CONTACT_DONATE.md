# Help Center, Contact and Donate

All three have addresses in English, French and Spanish.

## Help Center: `/user/help-center` and `/user/help/<subject>`, in `app/help`

- **One source.** Every answer stands once: order, subject and link in `answers.ts`, the words in `words/en.ts`, `fr.ts`, `es.ts`. The
  search, the six subject pages and the structured data read the same list. Change a rule in all three; a test compares the numbers.
- **Money and time rules** (48 hours, 7 and 3 days, 3 percent, 5, 14 and 3 days) follow the contract in force since 31 December 2026.
- **The team's own questions** (admin, FAQs): the nine from 2026 stay hidden while nobody rewrites them, because ours answer them by
  today's rules (`team.ts`). A new or rewritten one is shown with the others, in the language it was written in. Votes reach the server
  for the questions it knows.
- **The picture** (`lights.ts`): a garland through a lens. Wide discs while nothing is found, points of light when there is an answer.
  Each floating question has a distance from the lens; the lens looks at one and the others blur by how far they stand from it. With
  less motion set on the device nothing is blurred.
- A question without an answer goes along to the contact form through `app/hall/note.ts`, in this tab only.
- The guide for hosts who go live: English in `lib/help/liveGuide.ts` (same as in the app), French and Spanish in `live.ts`.
- `/user/help/payment-methods` has its own page, which asks the checkout what it takes.

## Contact: `/user/contact_us`, in `app/contact`

- **The map** (`map.ts`, `public/contact/kigali.json`): the real streets around the office, from OpenStreetMap, under the ODbL. The line
  "Map data © OpenStreetMap" must stay. No map service is called, so no key and no cookie.
- **The letter** (`Letter.tsx`): the envelope only leaves when the server has taken the message. If not, the sheet unfolds with every word.
- The clock counts in Kigali time (UTC+2) and gives our hours on the visitor's own clock. Every day, 9:00 to 19:00
  (owner, 1 January 2027). They stand in `clock.ts`, in the words of both pages and in the structured data of `server.tsx`.
- The stamp is the Kigali Convention Centre, CC0, from the picture on the About page.

## Donate: `/user/donations`, in `app/give`

- **The basket** (`basket.ts`, three.js): an agaseke, one long coil wrapped stitch by stitch. The amount decides how far it is woven, the
  purpose which pattern (`patterns.ts`), and the lid goes on when somebody says who gives.
- **Money.** Amounts, currencies and rates come from the server; a currency without a rate is not offered. In other currencies the
  suggestions are round numbers, and what is shown is what is paid. The same gift sent again carries the same key, so the server keeps
  one. The purpose always reaches the team, in front of the words of the giver. The payment window is the one of every page.
- `?eventId=` comes from an event page: then the gift goes to the photographer of that event, and no purpose is asked.
- **Claims.** The old page told of 120 children, 50 families, 300 meals and donations "in the last hour". Nothing we have supports
  them, so they are gone, and a test refuses such words. The page says who receives the money, and that Connekyt
  gives all of it once a year to the four areas (owner, 1 January 2027).
- Pictures: `offer.webp` from "Gutura ibiseke" by Nibeza, CC0. `weave.webp` from "Rwandan basket weaving" by Rogerirakoze, CC BY-SA 4.0,
  cropped; the credit under it must stay.
