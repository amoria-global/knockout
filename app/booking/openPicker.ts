/** Something small is open over the window (a list, a calendar): Escape and Tab belong to it. */
export function pickerOpen(): boolean {
  try { return !!document.querySelector(CSS.supports('selector(select:open)') ? 'select:open, :popover-open' : ':popover-open'); } catch { return false; /* a browser that knows neither */ }
}
