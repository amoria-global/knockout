import { describe, expect, it } from "vitest";
import { pickHeroSlides, slidePosition } from "./heroSlides";
import type { ExploreItem } from "./exploreApi";

const item = (id: string, creator: string, o: Partial<ExploreItem> = {}) =>
  ({ id, mediaType: "PHOTO", previewUrl: `https://x/${id}.jpg`, aspectRatio: 1.5, creator: { id: creator, name: creator, logo: null }, ...o }) as unknown as ExploreItem;

describe("explore hero slides", () => {
  it("prefers landscape photos, one per creator, and never clips", () => {
    const list = [item("a", "c1"), item("b", "c1"), item("c", "c2"), item("d", "c3", { aspectRatio: 0.7 }), item("v", "c4", { mediaType: "VIDEO" })];
    expect(pickHeroSlides(list).map(i => i.id)).toEqual(["a", "c", "b"]);
  });
  it("caps the count", () => {
    const list = Array.from({ length: 12 }, (_, n) => item(`p${n}`, `c${n}`));
    expect(pickHeroSlides(list)).toHaveLength(6);
  });
  it("falls back to portrait photos, then to any picture", () => {
    expect(pickHeroSlides([item("p", "c1", { aspectRatio: 0.7 })]).map(i => i.id)).toEqual(["p"]);
    expect(pickHeroSlides([item("v", "c1", { mediaType: "VIDEO" })]).map(i => i.id)).toEqual(["v"]);
    expect(pickHeroSlides([])).toEqual([]);
  });
  it("positions slides like the photographer cards", () => {
    expect([0, 1, 2].map(i => slidePosition(i, 1, 3))).toEqual(["left", "active", "right"]);
    expect(slidePosition(0, 0, 1)).toBe("active");
  });
});
