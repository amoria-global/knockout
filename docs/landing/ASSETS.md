# Landing assets

Everything in `public/landing/`.

| Files | What | Source | Licence or permission | Replace? |
|---|---|---|---|---|
| `ev-wedding.*`, `lv-wedding.*`, `tv-wedding.*`, `sc-wedding-*`, wedding panels in `hero-*`, stills `w0NNN.webp`, `face-dancer.webp`, `pay-photo.webp` | A Rwandan wedding | `public/live-stream.mp4`, in this repository since 2025-10-27 | The owner confirmed on 2026-12-24 that the people in the film gave permission. Keep the written releases with the company's records. | No |
| `ev-graduation.*`; hero panel | A graduate in cap and gown; graduates clapping | Pexels 7945766; 7945851 | Pexels licence: free, commercial use, no credit needed | With our own, when we have it |
| `wg1` to `wg5`, `face-graduate` | The graduate of the guest wall: two photos, whole, closer and in black and white (`landing-tools/grad.mjs`) | Given by the owner on 2026-12-31, in place of Pexels 18824111 to 18824128 | The owner's | Ask the owner |
| Hero panel | Two graduates take a selfie | Pexels 7945770 | Same | Same |
| `ev-concert.*`, part of `sc-concert-*` | A concert crowd and stage | Pexels 12525478 | Same | Same |
| `lv-concert.*`, `tv-concert.*`, part of `sc-concert-*` | A singer and the band | Pexels 9006139; 9006148; 9006146 | Same | Same |
| Hero panel, part of `sc-concert-*` | A guitarist | Pexels 8043364 | Same | Same |
| `ws1` to `ws5`, `face-singer`, part of `sc-concert-*` | The singer of the guest wall | Pexels 9005891 | Same | Same |
| `ev-sport.*`, `wp4` | A match | Pexels 11918917 | Same | Same |
| `wp1` to `wp3`, hero panel | One against one, basketball | Pexels 8693844 | Same | Same |
| `ev-conference.*`, `wt3`; `wt4` | Speakers | Pexels 8716433; 8716579 | Same | Same |
| Hero panel | A speaker at a lectern | Pexels 6952134, cropped so the flag is out of the picture | Same | Same |
| `ev-birthday.*`; `sc-birthday-0`, `-3`, `-5`, `-6` | A birthday in Addis Ababa, Ethiopia: stills that move softly (`landing-tools/ethfilm.mjs`) | Pexels photos 29018752 and 29018753 (Eden Kefale, Addis Ababa) and, for `sc-birthday-3`, 29018751 | Pexels licence | No |
| `tv-birthday.*`; `sc-birthday-1`, `-2`, `-4`, `-7`; `wb3`, `wb4` | A birthday outdoors | Pexels 8684361; 8684349, 8684351; 8684416, 8684349. The owner does not want the woman of 8684344, 8684348, 8684616, 8684625 and 8684626 anywhere (2026-12-31) | Same | Same |
| `ev-choir.*`, `wc3`, `wc2` and a hero panel | A Black church choir | Pexels 16863297 | Same | Same |
| `step-photographer`, `step-first-part`, `step-paid` | Photographers with their cameras | Pexels photos 38388845, 16133182, 30517381 (Abuja) | Same | Same |
| `step-calendar`, `step-phone`, `step-handshake` | Hands: a calendar, a phone, a handshake | Pexels photos 7581018, 7432872, 9489081 | Same | Same |
| `step-vault` (made lighter), `step-padlock` | A bank vault in Sao Paulo; a brass padlock | Pexels photos 12651886, 846288 | Same | Same |
| `step-photo-1` to `step-photo-4` | The wedding, cut from the files above | `live-stream.mp4` | As the wedding | No |
| `face-sheet.webp` | Eight of the wall's pictures, small, for the face search card | The files `w*.webp` above | Same as each | Same |
| The head in the hero, `face-still.webp` | A head sculpted from formulas in `faceMesh.ts`, and one picture of it | Made here. Nobody's face, no model file | Ours | No |
| `pay-momo.webp`, `pay-airtel.webp` | The MoMo from MTN and Airtel Money logos, trimmed, not altered | `public/mtn.png`, `public/airtel.png`, already used at checkout | Their owners' marks, shown only to say that we accept them | When the brands change them |
| `public/pay/momo.webp` | MTN MoMo in the payment window | Icon of the MTN MoMo app, MTN Group, App Store | Trademark of MTN, shown only as a way to pay | No |
| `public/pay/airtel.svg` | Airtel Money in the payment window | Airtel Africa logo, Wikimedia Commons; ground colour from the My Airtel Africa app icon | Trademark of Airtel, shown only as a way to pay | No |
| `public/gifts/*.webp` | Gifts on a live stream | Microsoft Fluent Emoji 3D, github.com/microsoft/fluentui-emoji | MIT, Copyright (c) Microsoft Corporation | No |
| Visa and Mastercard marks | Drawn as vectors in `PayCards.tsx` | react-icons (Simple Icons); the two circles by their published colours | Same | Same |
| Photographers' pictures, event covers, Explore photos | Public listings, loaded from the API, shown with a link to the profile, event or item | Backend | As on the pages they link to | No |
| `world.json` | Land and Rwanda as points for the map | Natural Earth | Public domain | No |
| `public/fonts/alex-brush-400.woff2` | Calligraphy | Alex Brush, Google Fonts | SIL Open Font License | No |

Pexels asks three things of us: do not show the people in a bad light, do not suggest they endorse Connekyt, and do not resell the clips. So the page calls them sample photos and never names them as clients. Each clip's page is `https://www.pexels.com/video/<number>/`.

Left out on purpose: the pictures that look AI-generated (`family`, `students`, `gallery`, `rated`, `scan`, `live`, `pay`), `bako.mp4` (broadcast footage, not ours) and `live-stream-2.mp4` (a concert filmed from the crowd, artist unknown).

## Shots to produce

The people on the page are Black throughout, as the owner asked on 2026-12-26, but the stock ones are not at Rwandan events. In this order, replace them with our own, each with a signed release, 6 s, 4K, portrait, face in the upper half:

1. A graduate at a Rwandan university, laughing with family.
2. A performer on a Kigali stage, from the stage side.
3. Match day: football or basketball at a local ground.
4. A speaker at a Kigali conference, facing three quarters to the lens.
5. A child's birthday, just before the candles go out.
6. A church choir in full voice.

## Find My Photos (`public/find-photos`)

The number in a file name is the photo's number on Pexels (https://www.pexels.com/photo/<number>/). `m`: in the mirror, `w`: on the wall, `n`: when nothing was found. Pexels licence: free, commercial use, no credit needed. Used on this page only.

2074911, 6450169, 6569952, 11544207, 13618970, 19387982, 19579986, 19643238, 20359964, 20419257, 20447732, 21674913, 27060723, 28792978, 29713178, 30049859, 31524909, 31733150, 31775411, 32005355, 32268384, 34060932, 34521459, 36405505, 37967337, 40036471, 41165884

## The hero film (`hero-wide.*`, `hero-tall.*`)

Seven scenes given by the owner's boss on 2026-12-27 (folder KONNE WEB: Capture, Create, Experience, Discover, Sell Moments, Relive, Explore; 1920 x 1080 and 1080 x 916). `.webm` is his files joined without encoding them again, three seconds of each. The exception is Explore: his night recording was not sharp, so that scene is downtown Kigali with the City Tower, filmed at dusk by drone in 4K (Pexels video 35145696, Rw Creative; Pexels licence: free, commercial use, no credit needed), seconds 3.8 to 9.8 at double speed, graded to night. No light was added; only the lights in the picture were raised. `.mp4` is for browsers without WebM, encoded once from his MP4 masters (similarity 0.99). `.avif` and `.webp` are his posters of Capture. The scenes look computer made and carry small drawn labels (LIVE Concert, Sample photo found, Gallery published). They replace the panels named "Hero panel" above.

## Explore (`public/explore`)

`room.webp`: a living room, Pexels 6800942 (Pexels licence: free, commercial use, no credit needed). The empty canvas on its wall was painted out and the wall made longer, so that a photo from the shop can hang there. Everything else on the page is what creators sell. Used on this page only.

## The app window on phones (`public/install`)

`find.webp` Pexels 28462500, `live.webp` Pexels 9002829, `ready.webp` Pexels 30339693 (Pexels licence: free, commercial use, no credit needed). Cut to 1080 x 1108 with the face in the upper half; the brackets in `InstallSheet.tsx` stand at the face in `find.webp`.

## The cards of the hero (`public/landing/reel`)

`wide-N.webp`, `tall-N.webp`: the first picture of scene N of the hero films (N x 3 s + 0.04 s). The card grows into the film at the cut, so these must be made again whenever a film changes.

## The map behind the questions

`public/landing/world-dots.webp`: drawn from `world.json` (1600 x 760), used as a mask so that it takes the colour of the theme.

## Payment methods help page (`public/help`)

`paying.webp`: Pexels 12886983 (Pexels licence: free, commercial use, no credit needed).

## Mobile Money networks (`public/pay`)

Taken on 2026-12-28 from the companies' own apps, only to show which network a buyer can pay with; the marks belong to them. `zamtel.webp`: My Zamtel (App Store Zambia). `halopesa.webp`: HaloPesa (Google Play; the App Store one wears a Christmas hat). `mixx-tz.webp`: Mixx Tanzania, formerly Tigo Pesa. `mixx-sn.webp`: Mixx Sénégal, formerly Free Money.

## Photographers (`public/photographers`)

`host.webp`: Pexels 39394053 (Pexels licence: free, commercial use, no credit needed), on the invitation to post an event. All other people on the page are our own photographers with the pictures they uploaded. `app/user/photographers/faces.json` says where the face is in each of those; `scripts/photographer-faces.py` makes it again.

## Booking windows (`public/booking`)

All from Pexels (free, commercial use, no credit needed): `wedding` 29723870, `tradition` 39942368, `birthday` 5804907, `graduation` 27945948, `conference` 38111333, `concert` 17631013, `portrait` 19841126, `fashion` 20660457. The photographer in the direct booking is always their own picture.

## Signing in (`public/sign`)

All from Pexels (free to use, no name needed). `booth-1` to `booth-4` are one man on a pink wall: 6974930, 6974933, 6974934, 6974932, the photobooth strip of a client. `pass` 7690082 is on the backstage pass of an organizer, `ticket` 3867522 on the ticket of a viewer, `photographer` on the first print of a photographer. On the wire of the login page: `login`, `wire-1` 21674913 and `wire-2` 6437527. Everything else on the walls (wire, pegs, band, stamp, sunlight) is drawn in `app/sign/stage.css`.

## Flags (`public/flags`)

MIT (see the LICENSE beside them), the thirteen added on 2026-12-28 from flagcdn.com (public domain); `bj`, `bf`, `cg`, `ga`, `sn` and `es` are drawn here in a simple form.

## The photographers' studio (`public/join`)

All from Pexels: `wedding` 37341156, `portrait` 20882062, `fashion` 34584330, `product` 19183478, `commercial` 12516060. The phone app carries the same five in `assets/join`.

## Wishes and the studio (`public/wishes`, `public/studio`)

`wishes/camera.mp4` (weddings): Pexels photo 18402555, a woman in the Ethiopian dress, with the hearts of our studio. `wishes/guest.mp4` (all other
events): Pexels photo 18574163, taken in Addis Ababa. Both are stills that move softly, nobody's face was changed (`landing-tools/ethfilm.mjs`).
`camera-s.mp4`, `guest-s.mp4`, `landing/hero-wide-s.mp4` and `landing/hero-tall-s.mp4` are the small twins for slow lines (`lib/media/line.ts`); make them again
when the film changes. The files of the studio are listed in `docs/STUDIO.md`.
