# The feature pages

`/features` and eight pages below it, each at three addresses (`/features/x`, `/fr/features/x`, `/es/features/x`). Asked for by the
company on 2026-12-31: one page a search engine can read for each thing Connekyt does, and a Features section on the home page.

- `lib/features/list.ts` is the one list. The dial, the addresses, the sitemap and the structured data are made from it.
- `app/features/words/short.ts` holds the names and lines of the dial (the home page loads these); `en.ts`, `fr.ts`, `es.ts` the pages.
- `Dial.tsx`: the mode dial of a camera. Eight places, eight scenes, all of them in the HTML. It turns by itself until it is touched.
- `Tries.tsx`: one thing to try on each page. Real creators and real photos for sale come from `app/landing/data`.
- Say only what the platform does today. No fees and no numbers of people. Hearts only on the wedding card.
- A new feature: one line in the list, its words in three languages, a sign in `Sign.tsx`, something to try. The tests ask for the rest.
