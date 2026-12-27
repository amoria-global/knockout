/** Where a picture lands when it covers a box, the same as object-fit: cover with object-position: px py, 50% 0 when nothing is said. Faces are in the upper part, so nothing is cut off above them. */
export function cover(W: number, H: number, sw: number, sh: number, px = 0.5, py = 0, zoom = 1) {
  const k = Math.max(W / sw, H / sh) * zoom;
  const w = sw * k, h = sh * k;
  return { w, h, x: (W - w) * px, y: (H - h) * py };
}
