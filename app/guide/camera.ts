/** Left, top, width and height, each as a part of the picture, 0 to 1. */
export type Box = readonly number[];
/** How many times larger the picture stands, and how far it is moved, in parts of the frame. */
export interface Cam { z: number; x: number; y: number }
export type Point = [x: number, y: number];

const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b));
export const FAR: Cam = { z: 1, x: 0, y: 0 };

/**
 * Where the camera stands to show a button: close enough to read it, far enough to know where on the page one is, and never past the edge
 * of the picture. {@code shape}: how much wider the frame is than the picture, for a frame that shows only a part of it.
 */
export function aim(b: Box, [min, max, share]: [min: number, max: number, /** how much of the width the button takes */ share: number], shape = 1): Cam {
  const z = clamp(Math.min(share / b[2], 0.42 / (b[3] * shape)), min, max), h = z * shape;
  return { z, x: clamp(0.5 - (b[0] + b[2] / 2) * z, 1 - z, 0), y: h <= 1 ? 0 : clamp(0.5 - (b[1] + b[3] / 2) * h, 1 - h, 0) };
}
export const CLOSE: Record<'d' | 'p', [number, number, number]> = { d: [1.2, 1.8, 0.4], p: [1, 1.45, 0.62] };
/** The same button as the camera sees it, in parts of the frame. */
export const through = (b: Box, c: Cam, shape = 1): Box => [c.x + b[0] * c.z, c.y + b[1] * c.z * shape, b[2] * c.z, b[3] * c.z * shape];

/** A circle as a hand draws it around something: it starts at the upper left, closes a little late and a little outside of itself. In pixels. */
export function ring(b: Box, W: number, H: number, air = 11): Point[] {
  const grow = [b[2] * W * 0.02 + air, b[3] * H * 0.16 + air], edge = 4;
  const l = Math.max(edge, b[0] * W - grow[0]), r = Math.min(W - edge, (b[0] + b[2]) * W + grow[0]), t = Math.max(edge, b[1] * H - grow[1]), d = Math.min(H - edge, (b[1] + b[3]) * H + grow[1]);
  const cx = (l + r) / 2, cy = (t + d) / 2, rx = (r - l) / 2, ry = (d - t) / 2, n = 64, from = -2.35, turn = Math.PI * 2 + 0.42;
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = i / n, a = from + turn * p, k = 0.955 + 0.05 * p + 0.018 * Math.sin(a * 2 + 0.7);
    // Fuller than an ellipse, so it stays close at the sides without cutting the corners of the button.
    const full = (v: number) => Math.sign(v) * Math.abs(v) ** 0.78;
    return [cx + full(Math.cos(a)) * rx * k, cy + full(Math.sin(a)) * ry * k];
  });
}
export const lineOf = (p: Point[]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
export const middle = (b: Box, W: number, H: number): Point => [(b[0] + b[2] / 2) * W, (b[1] + b[3] / 2) * H];

/** A hand does not move in a straight line: from one point to the next in a light bow, slow at both ends. */
export function travel(a: Point, b: Point, n = 24): Point[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], m: Point = [(a[0] + b[0]) / 2 - dy * 0.16, (a[1] + b[1]) / 2 + dx * 0.16];
  return Array.from({ length: n + 1 }, (_, i) => {
    const q = i / n, t = q * q * (3 - 2 * q), u = 1 - t;
    return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]];
  });
}
/** How long a step stays, so that a slow reader reaches its end. */
export const reading = (text: string) => Math.max(2400, 1300 + text.split(/\s+/).length * 265);
