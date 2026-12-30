# The video studio

`app/studio` records a video wish (event page, invitation page, live room) and a video message in the live chat. The phone app opens the
same studio at `/studio` inside its own window, so both have the same filters.

## What is recorded is what is seen

Everything is drawn on one canvas and that canvas is recorded. The recorder before this one put a CSS filter over the preview, so the video
that arrived had none.

1. `gl.ts`: the camera is cut to shape and turned like a mirror, skin is evened, the person can be cut out and put in another place, and the
   look (colours) is laid on. One WebGL2 program, numbers from `looks.ts`.
2. `face.ts`: makeup and things to wear, on the points of the face. `air.ts`: what floats. `cards.ts`: frames, subtitles, rooms, and the
   ending: the last picture stands still for 2.8 s and the sender's name is written on it. The ending counts in the 90 seconds.
3. `engine.ts`: camera, sound (a little warmed; music at 14 % when asked), recording. MP4 first, WebM where there is no MP4.

An ornament that fails is left out; a phone without WebGL2 records the plain camera.

## Size and speed

- 720 x 1280 at 3.2 Mbit/s. 540 x 960 when the device falls behind, when Chrome runs on four cores or fewer, or when the chip does not write
  that size. 1.1 Mbit/s on a slow line (90 s are then about 12 MB).
- The face program is fetched only when a face or a place is chosen: 2.9 MB program, 3.8 MB face model, 0.25 MB cut-out model, all in
  `public/studio/ai`, kept in the browser (cache `studio-ai-1`) for the next time. Nothing of the picture leaves the phone.

## Files

| File | Where from | Licence |
|---|---|---|
| `ai/vision.js`, `ai/vision.wasm.gz` | `@mediapipe/tasks-vision` 0.10.17, `wasm/vision_wasm_internal.*` (SIMD), packed with gzip | Apache 2.0 |
| `ai/face.task`, `ai/cut.tflite` | Google's Face Landmarker and Selfie Segmenter (float16) | Apache 2.0 |
| `props/*.webp` | our own 3D models, 17 views five degrees apart (heart, petal, butterfly: 9) | ours |
| `music/clair.m4a` | Debussy, Clair de lune, the recording of the wish clips (public domain, see the backend's CREDITS.txt) | public domain |

When the package is updated, copy both `vision_wasm_internal` files again, pack the program with `gzip -9`, change the number in `ai.ts`
(`STORE`), and run `app/studio/studio.test.ts`, which compares them.

## The phone app

The app sets `window.__studio = { lang, title, day, photo, name, words, max }` before the page runs (names never go in the address) and gets
the video back in pieces: `here`, `start`, `piece` (answered with `window.__next(i)`), `end`, or `failed` and `close`.
