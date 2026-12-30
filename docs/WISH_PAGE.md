# Wish page and the event page cards

Same structure on web and mobile (`connekt-mobile` mirrors this file's rules).

## The link

`https://connekyt.com/wish/<event id>`, optionally `?from=<first name>`. The QR on the event page, the live page and the
dashboard host page all encode it (`lib/wishes/wishPage.ts`, mirrored in the other repos). `from` is sanitised (letters,
digits, space, `.` `'` `-`, 40 characters) and the "invited you" line is hidden when nothing usable is left.

Old links (`/user/events/view-event?id=...&tab=wishes`) still work and scroll to the wishes card.

## What the page shows

Rendered on the server from the public event (`app/wish/[id]/page.tsx`), so chat apps read real tags:
`og:image` is the event cover, `og:title` is "Send a wish · <title>", `og:description` is the heartfelt line, plus the
Twitter large-image card. The page is `noindex`.

- Upcoming or live: cover, date and time, optional invited-by line, the wish form.
- Ended or cancelled: cover and title with "Wishes for this event are closed" and a link to the event.
- Unpublished: the public API answers "not available", so nothing about the event is shown (no cover, no title), only the
  closed message. This is deliberate: it keeps `EventPublicAccessPolicy` intact.

Wishes use the existing `POST /public/events/{id}/wishes` and `/wishes/video`, so host approval is unchanged.

## Event page order

The hall with title, clock, the main action and "Send a wish"; then the table where a wish is made (`app/wishes/Table.tsx`: a card, a video,
or an invitation); then the facts with the ticket, about, other events. Wishes stand before the facts on purpose (2026-12-30). They are there
while the event is coming or live. The invitation page `/wish/<id>` has the same table and marks its wishes `via=invite`.

The front card is drawn by the page while somebody writes, and replaced by the server's print when they rest. Pictures of cards go through
`lib/media/thin.ts` (500 KB becomes 30 KB).

## The host's look for the code

`GET /public/events/<id>/qr-design` gives a logo, a colour, a shape and a few words (`lib/qr/look.ts`). Every code of an event is drawn in it.
What a code opens never changes.

## Not done yet

Opening the app from the https link needs universal links: Android intent filters and iOS associated domains in the app
config, `assetlinks.json` and `apple-app-site-association` served from connekyt.com, and a new native build. Until then the
link opens the web page, and `connekt://wish/<id>` opens the app's wish screen.

## Wish invites setting

Each event carries `allowWishInvites` (set when it is created, required, with no default; editable at any time, including
while live). On: viewers see "Invite others to send wishes" on the live page (sidebar on web, Wishes tab on mobile) and the
"Invite loved ones" tab with the heartfelt line on the event page. Off: both are removed with no gap, the Wishes & memories
card is the send form only, and an old link or QR shows the cover and title with "The host has turned off wish invites for
this event" and a View event link. The host can always share the event themselves.

- Server: invite submissions carry `via=invite` (only the wish page's form sends it); the server refuses them with 403 when
  the setting is off. A viewer's own wish never carries it. The wishes feed returns the current value, so a live viewer sees a
  change on the refresh they already do; the live page's existing event status poll carries it too.
- An older server returns no value, which every client reads as on.
- Rollout: the backend flag `feature.wish_invites.required` stays off until every client that creates events ships, because an
  older app that omits the field would otherwise get a 400. While it is off, an omitted field is stored as on.
