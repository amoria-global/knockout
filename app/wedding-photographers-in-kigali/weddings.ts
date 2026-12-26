/**
 * Pictures from the directory that show a wedding, looked at one by one on 2026-12-27, the first three for the top of the page. Nothing in
 * the data says what a picture shows, and a footballer is no way to open a wedding page. A picture that is gone is simply passed over,
 * and photographers who are not here come after with their usual one.
 */
export const WEDDINGS = [
  'card-cf39647c-67b5-3df2-a2e1-c0fd453bb595.jpg',
  'card-91c80651-7bd6-345b-888d-925e04e5ad7d.jpg',
  'card-29850e1c-81a6-3978-9d67-f1f9bbed26da.jpg',
  'card-4a2f27f3-027d-3417-ab50-58501f368f54.jpg',
  'card-ba6d0715-6edd-3586-9aaf-feb535cc5a02.jpg',
  '1775661520033project-image.jpg',
  'card-9fabefb3-4370-37f2-9b6c-6c02762a703e.jpg',
  '1775546697547project-image.jpg',
  'card-f1e97f96-2913-343a-8601-83f667d421f3.jpg',
  'card-7f9e060a-2d4d-3820-b051-86f22c188379.jpg',
  'card-aaa06ea3-7807-371e-819e-c181e703edf5.jpg',
  'card-07e60328-2c62-32de-a692-a6fca6cb5cb1.jpg',
  'card-36e8944d-2cc4-3b3f-b478-5d21db1bf258.jpg',
  'card-30bc7424-39e1-36cf-9b3f-8c7546df196b.jpg',
  'card-9dc396d2-bf96-3284-9acb-569f3e0166b6.jpg',
  'card-df768c36-f2b7-30a5-b00f-e5b1df6f1e9b.jpg',
  'card-e5823cbf-4a91-3c56-b857-d7da8f879961.jpg',
  'card-a251d799-ff47-3a21-8559-7d8cf4b4532b.jpg',
  'card-9800369b-e105-3164-9fad-ac2f087db219.jpg',
  'card-a651e784-f2b2-3ccb-af6c-4143c2fbfc90.jpg',
  '1793307738513Screenshot_20260828-175526.png',
  'card-84b23941-96bb-3b4e-b91f-ea12ff754869.jpg',
  'card-afc6ec0e-ccc8-3591-bec4-5d9eabc71e1e.jpg',
  'card-cf936f21-15ae-3927-90c0-124a4ff32dcd.jpg',
];
const name = (url: string) => url.split('/').pop() ?? '';
/** Where this photographer's first wedding picture stands in the list, or after everybody. */
export const weddingRank = (urls: string[]) => Math.min(...urls.map((u) => { const i = WEDDINGS.indexOf(name(u)); return i < 0 ? WEDDINGS.length : i; }), WEDDINGS.length);
export const weddingFirst = (urls: string[]) => [...urls].sort((a, b) => weddingRank([a]) - weddingRank([b]));
