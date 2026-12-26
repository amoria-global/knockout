# Design direction: any event, in focus

**The idea.** People gather for many reasons and want the same three things: somebody good behind the camera, a way in for those who are far away, and the pictures of themselves. The page moves through seven kinds of event, a wedding, a graduation, a concert, a match, a conference, a birthday and a choir, and shows that one place serves them all. (The first version followed one wedding only; the owner asked for every kind of event on 2026-12-24.)

**The language is a camera.** Focus finds you. An aperture holds your money. A contact sheet chooses your photographer. The last frame on the roll is empty, and it is yours. Alex Brush writes one or two words in every main heading, in ink or in the brand gradient, and nothing else.

**Round 2 (2026-12-25) wins where it differs from round 1.** The page is light: white, pale and dot-grid grey. The world map is the only full-width navy section. Text is near-black, navy is for what can be pressed. At most one strong gradient on a screen. Sizes were set again in round 3.

**Round 3 (2026-12-25) wins where it differs from both.** Headings are larger and buttons smaller. Every size is a token in `app/components/sizes.css`, shared by the home page, the navbar and the footer: h1 42 to 68 px, h2 32 to 50, h3 21 to 26, main buttons 40, other buttons 36, pills 34, round buttons 36. A finger still gets at least 44 px, through an invisible area. Cards that float have 14 px corners.

**Motion.** One rule: things come into focus. Sharpness, a bracket closing, a ring turning. Nothing fades up on scroll. Nothing pins. Everything answers in the same frame and can be interrupted. Loops stop off screen, have a pause button, and hold still for people who ask for less motion.

## Signature 1: the hero

Three different events stand side by side and change every few seconds, going soft at the cut and coming up sharp on the next one. The focus frame names the event it is on. They are pale and out of focus, so the page stays light. Where you point, faces and colour snap sharp; left alone, the focus wanders from face to face. A small shader does the lens; without it, a CSS mask does the same with stills.
- 1440: words lower left on the pale side, scene across the full width.
- 390: one moment fills the top, words below it. A finger is the focus ring; scrolling still works.

## Signature 2: find yourself

Thirty frames from seven events on the wall. Choose the graduate, the dancer or the singer. A scan frame crosses the wall, their frames get brackets and come forward, the others step back. Marked as a demo; nothing leaves the browser.
- 1440: ten by three, matches fan out across the middle.
- 390: five by six, matches come forward in two rows.

## The other sections

| | Composition | 1440 | 390 |
|---|---|---|---|
| Every kind of day | White. Seven words to run a finger down; the picture beside them follows. | Words left, picture right | Picture on top, words below |
| Book | A round, dark gallery of real photographers. The wall curves around you; whoever is in front takes their pictures off it and opens them, and their own photo lights the room. Turned by dragging, by the focus ring, by the arrows or by choosing someone. It only draws while something moves. | Wall of columns, the chosen prints in the middle, name and ring under them | The same room, closer |
| One moment, every screen | A laptop, a phone and a TV on one clock: a wish typed on the phone lands on the TV while photos fill the laptop. Weddings, birthdays or concerts. Each screen draws itself in as lines, then becomes real. | Three devices on one table | TV on top, laptop and phone below |
| Live | Dot grid. A player split by a divider you drag between any two of the seven events, and wishes you send that rise over it. | Words left, player right, off the edge | Player first, full width |
| Pay | A lens. Turn its ring through five stops: agree, pay, held, delivered, released. The blades close on "held" and open on the photo. | Lens left, larger than its column | Lens above, step below |
| Creators | The page turns round to the photographer's side: a dashboard with five working tabs inside a laptop, marked as an example. | Dashboard wide, words above it | Tabs scroll, panel below |
| Now | Upcoming events set in type. Past ones in a small row, "Recently celebrated", that leads to their photos. Then Explore photos hung at different heights. | Date, title, picture in a row | The same, stacked |
| Where | The only navy section. A globe of points unrolls into a map. Light runs from Kigali to cities abroad, labelled as an illustration. Choose Rwanda to see the seven towns and who works there. | Words left, map, town card right | Map, town card, then words |
| Questions and app | FAQ beside a QR code | Two columns | A smaller QR code; the store badges are in the footer |
| Last frame | A roll of film from all of them. The last frame is empty. | One long strip | The same strip, taller |

**Challenged and changed.** Round 1 refused a globe with arcs because it could belong to any startup. The owner asked for the world in round 2, so it earns its place: every line starts in Kigali, a tap sends one, and it opens into the real towns.

## When somebody is live

One store (`lib/live/liveNow.ts`) asks the public events list every 25 seconds and clears itself if it gets no answer for 55. Private events never appear. The navbar grows a capsule, the hero's focus frame locks on the event and turns into a recording frame, a soft light passes once per visit, the map sends rings from the place, and the browser tab gets a red dot. States: none, soon (inside the hour before a known start), one, many, just ended. Viewer numbers are the backend's own count. The live card stands with the words, never on the picture, so it cannot cover anybody. On a cover we know nothing about, the frame aims at the usual place for a face: the middle, a little above centre. It can be made small, has no sound, and holds still for people who ask for less motion. The sample states used for review were removed for release; they are in git at commit bdf58c6 (`app/landing-next`).

## The bar and the end of every page

They are on every public page, so they carry the same language in the quietest form.
- **Navbar.** The page you are on wears the pink focus bracket; the word under the mouse gets a navy one. Photographers, Events and More open one panel of large words with a picture that follows the word. Each word still goes to its page; the arrow beside it opens the panel by keyboard. On a phone the menu fills the screen, with Find My Photos first, languages in reach, and Log In and Sign Up fixed at the bottom. Clear over pages that open on a dark picture.
- **Footer.** Conventional on purpose. It stands on its own blue-grey band so it reads as the end of the page. One rectangular white card with a brand-coloured top edge holds news and contact, plain columns hold the links, and a thin coral to navy line closes the page. "Murakoze" is its only calligraphy.

## Light and dark

Dark is the default (owner, 2026-12-25). The switch is a small button in the bar at every size, and is written out in the phone menu. The choice stays on the device and is applied before the first paint (`lib/theme/theme.ts`). Night values for every token are in `app/landing/dark.css`, and a test fails if a new token has none. Only pages that call `useThemedPage` and pass `themed` to the navbar have a dark version, so the switch never appears where it would do nothing.

A live card is red, not gradient: a line that breathes and small stars that come and go about every three seconds, never a flash. The map cannot be dragged, so the whole world is in view at every size. Its + and - buttons go from the world to Africa with its neighbours, to Africa, to Rwanda, always towards Kigali, then two steps closer to the chosen town.

## The calendar and the darkroom

The next event is a date, so it is shown as a real wall calendar: its pages go over the top from today to the day, beside a ticket whose stub counts the days. With several events the visitor chooses one and the pages turn to it. Explore sells prints, so it is a darkroom: red light, a rope, prints that develop when somebody comes in and swing when the page or the line moves. Nothing is counted once they hang still.

## The payment steps

Every step of the ring deals a hand of four cards the size of the payment cards. They hold only real things, photographs and the marks of the companies themselves, because drawn icons looked made up beside real logos. Each hand tells its step from left to right, pictures the words beside it, and adds no promise of its own.

## The towns of Rwanda

The land of a thousand hills is shown as hills. Heights are an illustration built from real places, not survey data. Light over a town is as tall as the number of its photographers asks for, on a logarithmic scale, so one photographer still shows beside eighty four.

## What a common Intel chip taught us

Many tiny shapes on a graphics canvas crashed the driver of an Intel HD 520 and took every 3D drawing with it, so the film dust is drawn by the processor, and the map, the face and the hero put themselves back after a crash. Two films on screen together halved the frames of the page, so Film.tsx copies each picture to a canvas.

## The last strip of film

The page ends the way an old film begins. The holes run past, the upper row to the right and the lower to the left, over the burnt colours of a reel's end. Scratches, hairs and dust jump twelve times a second, and the lamp flutters: softly, and never more than twice a second, so it is safe to look at. The 3, 2, 1 of the leader is also the button that stops it all.

## The face search card

It shows the search instead of explaining it. A head of light, sculpted in code, stands on a short dark card in the hero and out of its top edge. A line of rose light reads it from crown to chin and bends over every feature; the points and their net light up behind the line; then the three photos of that guest leave the ones going round the head and come forward. One round takes 8.4 seconds. The head turns towards the pointer. The still picture is there first and stays if the graphics fail, if the hero is paused or for people who ask for less motion. The card is dark in both themes, because light needs the dark.

**Words (2026-12-26).** The headings, lines and notes follow the owner's wording document. Only its words were taken; the design is ours. Digital Memory Book, voice-only notes, AI Studio and the Kinyarwanda invitation are left out until they exist, and a test keeps the first three off the page.
