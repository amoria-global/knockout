import { describe, expect, it } from "vitest";
import { canAutoplay, clockPair, createSlots, previewShare } from "./clipPlayback";

const win = (o: { reduce?: boolean; saveData?: boolean; type?: string }) => ({
  matchMedia: () => ({ matches: !!o.reduce }),
  navigator: { connection: { saveData: o.saveData, effectiveType: o.type } },
}) as unknown as Window;

describe("clip playback rules", () => {
  it("moves only for visitors who did not ask for less", () => {
    expect(canAutoplay(win({}))).toBe(true);
    expect(canAutoplay(win({ reduce: true }))).toBe(false);
    expect(canAutoplay(win({ saveData: true }))).toBe(false);
    expect(canAutoplay(win({ type: "2g" }))).toBe(false);
    expect(canAutoplay(win({ type: "slow-2g" }))).toBe(false);
    expect(canAutoplay(win({ type: "4g" }))).toBe(true);
  });
  it("never lets more than two play at once and frees a slot on release", () => {
    const s = createSlots(2);
    expect([s.take("a"), s.take("b"), s.take("c")]).toEqual([true, true, false]);
    s.release("a");
    expect(s.take("c")).toBe(true);
    expect(s.count()).toBe(2);
  });
  it("tells a waiting card when a slot frees up", () => {
    const s = createSlots(1);
    let freed = 0;
    s.onFree(() => { freed++; });
    s.take("a"); s.take("b");
    s.release("b"); // never held, nothing to announce
    expect(freed).toBe(0);
    s.release("a");
    expect(freed).toBe(1);
    expect(s.take("b")).toBe(true);
  });
  it("labels the preview clock and sizes the unlocked share of the timeline", () => {
    expect(clockPair(6, 10)).toBe("0:06 / 0:10");
    expect(previewShare(10, 102)).toBeCloseTo(0.098, 2);
    expect(previewShare(10, 8)).toBe(1);
  });
});
