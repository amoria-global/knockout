# Landing audit: connekyt.com "/"

Measured 2026-12-24 on production, commit f31eab8, at 1440, 768 and 390 px.

## Sections

| Section | Its job | Decision |
|---|---|---|
| Hero (event cards, rotating script word, headline, bubbles, chat cards) | Say what Connekyt is | Transform. Nine things compete; the free selfie search is a 120 px tile. |
| How it works (three cartoon steps, dashed borders, dotted curve) | Explain the order of things | Remove as a section. The page itself now walks through one event. The `how-it-works` anchor moves to the booking section because the footer links to it. |
| Photographers and Videographers card | Recruit creators | Transform into a working dashboard view. |
| Phone, tablet and laptop mockups | Show the product | Remove. Pinned for `+=1300%`, mostly wireframes, and the laptop shows black bars around a portrait clip. |
| Why Amoria Connekyt Only? | Trust, live, payments, gallery | Remove. It repeats three other sections with generated pictures. |
| Promise marquee | Repeat the features | Remove. |
| Global network map | Reach | Transform. "17 cities" and "6 continents" have no source. |
| At a glance and FAQ | Facts for people, search engines and AI tools | Keep the summary, the FAQ and its structured data. The six feature paragraphs go; the sections show them. |
| Footer, navbar | Navigation, newsletter, legal | Keep unchanged. They are shared by every page. |

## Design tokens

- Colours: navy `#083A85`; deep navy band `linear-gradient(to right, #052047, #052047, #103E83)`; pink `#F20C8F`; logo and hero gradient `#083A85` to `#FF6363`; ground `#DBDBDB`; pale `#f7f9fc`; text `#0f172a`, `#334155`.
- Strays with no place in the brand: `#7763FF`, `#8B5CF6`, `#00E8FF`, `#3b82f6`, gold and green icon gradients.
- Type: Pragati Narrow 400 and 700, self hosted; Alex Brush from Google Fonts. H1 58 px, H2 50 to 55 px, body 16 px.
- Radii: 14 to 24 px cards, 999 px pills. Dot grid: 2 px dots, 15 px gap, `#1E3A78`.

## What must survive

- Links: `/user/find-my-photos`, `/user/photographers`, `/user/events`, `/user/auth/signup?userType=Photographer`, `/explore`, every navbar and footer link, the `#how-it-works` anchor.
- Forms: newsletter (in the footer).
- API calls: `public/events/list`, `public/photographers/cards` and its `/options`, now also `api/public/explore/feed`.
- Structured data: `SITE_JSONLD` (layout) and `FAQ_JSONLD`. Metadata: canonical `/`, layout title and description.
- Analytics: there are no analytics events on this page. Sentry is wired in `instrumentation*.ts`, outside the page.
- Translations: `hero.*`, `howItWorks.*`, `devices.*`, `whyAmoria.*`, `globalNetwork.*` are used only here. `footer.*` and `nav.*` stay. FAQ text is translated from `lib/domTranslations.json`. Active languages: English, French, Spanish.

## Already installed

gsap 3.15 with ScrollTrigger, framer-motion 12, lenis, three with fiber and drei, d3-geo, topojson-client, react-icons, bootstrap-icons.

## Baseline

| | Value |
|---|---|
| Lighthouse mobile, two runs | Performance 63 and 58, Accessibility 96 and 100, Best practices 96, SEO 100 |
| LCP / CLS / TBT | 2.2 s / 0.004 / 3,150 to 10,450 ms |
| Page weight | 2,404 KiB before scrolling |
| Height | 16,946 px at 1440, 18,676 px at 390 |

## Known problems, checked

- Pinned mockups: confirmed, `end: '+=1300%'`. Black frame: confirmed.
- Lost spaces in headings: confirmed. Text content reads "Howitworks", "WhyAmoriaConnekytOnly?", "ConnectingPhotographers&VideographerswithClientsWorldwide".
- Generated pictures: `gallery`, `rated`, `scan`, `live`, `pay`, `family` and `students` look AI-generated; most carry the generator's sparkle mark.
- Conflicting claims: confirmed. The live directory says **93 approved photographers and videographers in 7 towns** (Kigali 84, Musanze 2, and one each in Gicumbi, Huye, Muhanga, Rubavu and Rwamagana; two give no town).
- "4.9 rating": already gone from the live page. Nobody has been rated yet, so no rating may be shown.
- Payment rule, from `BookingService` and `MilestonePaymentService`: the client pays 50, 70 or 100 percent up front. That payment is split: one part goes to the photographer once they accept, one part is held until the album is delivered, and one part until the photobook step. The page may say "part of your payment is held until your photos are delivered", and nothing stronger.

## SomaPix, for comparison

Clear, confident type and strong numbers, on grey. Its story is one thing, event photos. No footage on the home page and nothing to play with.
