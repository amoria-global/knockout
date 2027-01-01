# User Guide (`/user/guide`, `/fr/user/guide`, `/es/user/guide`)

It took the place of the Photographer Guide, whose address leads here for good. Sixteen tours show how Connekyt works, from the home page to
the inside of each account. A real screen stands in a computer or a phone. The camera goes to one button, a pen draws a circle around it,
and pressing it (or letting it play) brings the next screen. It is for the website only; the app gets a tour of its own.

## Parts

| File | What it holds |
|---|---|
| `app/guide/tours.ts` | The tours: who each is for, its steps as `[screen, button]`, and the real page it ends at |
| `app/guide/words/*.ts` | The words of each step, in three languages. A third entry says it differently for a phone |
| `app/guide/spots.json` | Where each button stands on its picture, as parts of it. Made by script, never by hand |
| `public/guide/<set>/` | The pictures: `<screen>-<d or p>-<language>-<theme>.webp` |
| `app/guide/camera.ts` | Where the camera stands, the circle, the way of the pen, the time to read |
| `app/guide/Stage.tsx` | The device and everything that moves on it |
| `app/guide/Written.tsx` | The same steps in words: for reading, printing, screen readers and search engines |
| `app/guide/voice.ts` | "Read it to me", with the voice of the visitor's device |

## Rules

- A link to one tour is `/user/guide#<id>`, for example `/user/guide#book`. Somebody who is logged in begins with the tours of their own kind of account.
- It plays by itself only while it is in view, and never for people who asked their device for less motion.
- Nobody on the pictures is a real customer. The names, prices and events are invented, the photos are stock photos with a free licence, and the page says so.
- What a step promises (48 hours, 3 days, 90 seconds, a code with 6 numbers) is the rule of the platform. When a rule changes, change it here, in `app/help/words/` and in the tests.
- No number of users or photographers.

## When a screen of the site or of a dashboard changes

The pictures show the real pages with pretend data, so they grow old when the pages change. The tools are outside of the repository, in
`landing-tools/guide` next to the worktrees of the web sites:

1. Start the website and the dashboards with pretend data (`up.sh` there, and the preview of the dashboards).
2. `node cap.mjs draft <screen>` takes one screen in English with its buttons marked in green. Look at it. `scenes.mjs` says how each screen is reached and where its buttons are.
3. `AGAIN=1 node cap.mjs all <screen>` takes it in every language, theme and size.
4. Raise `SET` in `app/guide/tours.ts`, because browsers keep a picture for a month, then `python pack.py <set>`. It writes the pictures and `spots.json`. Delete the folder of the old set.
5. `npx vitest run app/guide` fails if a picture or a place is missing.
