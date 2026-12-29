import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isShot, REST, watchShots } from './shotGuard';

const k = (key: string, o: object = {}) => ({ key, metaKey: false, ctrlKey: false, shiftKey: false, ...o });
describe('the keys of a screenshot', () => {
  it('are known, in either order and before the last one', () => {
    for (const e of [k('PrintScreen'), k('Shift', { metaKey: true, shiftKey: true }), k('Meta', { metaKey: true, shiftKey: true }), k('S', { metaKey: true, shiftKey: true }), k('$', { metaKey: true, shiftKey: true }), k('S', { ctrlKey: true, shiftKey: true }), k('p', { ctrlKey: true })]) expect(isShot(e), JSON.stringify(e)).toBe(true);
  });
  it('writing in the chat is not one', () => { for (const e of [k('S', { shiftKey: true }), k('p'), k('v', { ctrlKey: true }), k('c', { metaKey: true }), k('Meta', { metaKey: true }), k('Shift', { shiftKey: true })]) expect(isShot(e), JSON.stringify(e)).toBe(false); });
});
describe('the picture', () => {
  let stop: () => void; const hide = vi.fn(), show = vi.fn();
  const press = (type: string, key: string, o: object = {}) => window.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true, ...o }));
  beforeEach(() => { vi.useFakeTimers(); hide.mockReset(); show.mockReset(); stop = watchShots(hide, show, () => document.body); });
  afterEach(() => { stop(); vi.restoreAllMocks(); vi.useRealTimers(); });
  it('goes at the second key and comes back when it is quiet', () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    press('keydown', 'Shift', { metaKey: true, shiftKey: true });
    expect(hide).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(REST + 10);
    expect(show).toHaveBeenCalledTimes(1);
  });
  it('stays away while the capture tool has the screen', () => {
    const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    press('keydown', 'S', { metaKey: true, shiftKey: true });
    vi.advanceTimersByTime(60_000);
    expect(show).not.toHaveBeenCalled();
    focus.mockReturnValue(true); window.dispatchEvent(new Event('focus')); vi.advanceTimersByTime(REST + 10);
    expect(show).toHaveBeenCalledTimes(1);
  });
  it('stays when somebody only goes to another window', () => { window.dispatchEvent(new Event('blur')); expect(hide).not.toHaveBeenCalled(); });
  it('the menu of the video does not open', () => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); document.body.dispatchEvent(e); expect(e.defaultPrevented).toBe(true); });
});
