import { cover, type Lens } from './lens';

/**
 * The hero lens for a browser without 3D graphics, where the film used to stay a still picture. The same look by simpler means: a tiny
 * copy of the frame, stretched, is the soft part; a round piece of the real frame with a feathered edge is the sharp part.
 */
const SOFT = 96, FILM = 960;
const TONE = { dark: 'rgba(8, 13, 26, .5)', light: 'rgba(235, 238, 245, .22)' };

export function createFlatLens(canvas: HTMLCanvasElement): Lens | null {
  const paper = (cv: HTMLCanvasElement) => cv.getContext('2d');
  const mid = document.createElement('canvas'), small = document.createElement('canvas'), round = document.createElement('canvas');
  // Only the tiny copy is ever read back. The rest stays with the graphics chip where the browser lets it.
  const g = paper(canvas), gm = paper(mid), gs = paper(small), gr = paper(round);
  if (!g || !gm || !gs || !gr) return null;
  let W = 1, H = 1, k = 1, haze = TONE.light, last: { sw: number; sh: number; f: { x: number; y: number; r: number; open: number } } | null = null;
  const paint = () => {
    if (!last) return;
    const { sw, sh, f } = last, c = cover(W, H, sw, sh);
    g.setTransform(k, 0, 0, k, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(small, c.x, c.y, c.w, c.h);
    g.fillStyle = haze;
    g.fillRect(0, 0, W, H);
    const out = f.r * 1.5;
    if (f.open < 0.02 || out < 2) return;
    // The sharp piece is cut on its own sheet, so only that much is blended however large the window is.
    const side = Math.ceil(out * 2 * k), x0 = f.x - out, y0 = f.y - out;
    if (round.width < side) round.width = round.height = side;
    gr.setTransform(1, 0, 0, 1, 0, 0);
    gr.globalCompositeOperation = 'copy';
    gr.drawImage(mid, (c.x - x0) * k, (c.y - y0) * k, c.w * k, c.h * k);
    const edge = gr.createRadialGradient(side / 2, side / 2, f.r * 0.86 * k, side / 2, side / 2, out * k);
    edge.addColorStop(0, '#000');
    edge.addColorStop(1, 'transparent');
    gr.globalCompositeOperation = 'destination-in';
    gr.fillStyle = edge;
    gr.fillRect(0, 0, round.width, round.height);
    g.globalAlpha = f.open;
    g.drawImage(round, 0, 0, side, side, x0, y0, side / k, side / k);
  };
  return {
    slow: true,
    tone(dark) { haze = dark ? TONE.dark : TONE.light; },
    size(w, h) {
      W = w; H = h;
      // A little smaller than the screen: the film has no more detail than this, and every dot is painted by the processor.
      k = Math.min(1, 1100 / w);
      const cw = Math.round(w * k), ch = Math.round(h * k);
      if (canvas.width === cw && canvas.height === ch) return;
      canvas.width = cw;
      canvas.height = ch;
      paint();
    },
    draw(source, fresh, f) {
      const video = source instanceof HTMLVideoElement;
      const sw = video ? source.videoWidth : source.naturalWidth, sh = video ? source.videoHeight : source.naturalHeight;
      if (!sw || !sh || (!fresh && !last)) return false;
      if (fresh) {
        const h = Math.round((SOFT * sh) / sw);
        if (small.width !== SOFT || small.height !== h) { small.width = SOFT; small.height = h; mid.width = Math.min(sw, FILM); mid.height = Math.round((mid.width * sh) / sw); }
        // The film is taken over once for each new frame; both parts are made from that copy.
        gm.drawImage(source, 0, 0, mid.width, mid.height);
        gs.filter = 'blur(1.6px)';
        gs.drawImage(mid, 0, 0, SOFT, h);
      }
      last = { sw, sh, f };
      paint();
      return true;
    },
    real() {
      if (!last) return false;
      const d = gs.getImageData(0, 0, small.width, small.height).data;
      let light = 0;
      for (let i = 0; i < d.length; i += 4) light += Math.max(d[i], d[i + 1], d[i + 2]);
      return light / (d.length / 4) > 24;
    },
    end() { last = null; },
  };
}
