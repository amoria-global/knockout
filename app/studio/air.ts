import type { Air } from './looks';
import { view } from './face';

interface Bit { x: number; y: number; vx: number; vy: number; r: number; spin: number; a: number; age: number; life: number; kind: Air | 'pop'; hue: number }
const GOLD = ['#ffd76a', '#f3b53a', '#fff0c2', '#f20c8f', '#7fb0ff'];

/** What floats in front of the person, and what bursts when they smile, laugh or blow a kiss. */
export class Weather {
  private bits: Bit[] = [];
  constructor(private w: number, private h: number) {}
  size(w: number, h: number) { this.w = w; this.h = h; this.bits = []; }
  private add(kind: Bit['kind'], x: number, y: number, vx: number, vy: number, r: number, life: number) { if (this.bits.length < 130) this.bits.push({ x, y, vx, vy, r, spin: (Math.random() - .5) * 5, a: Math.random() * 6.3, age: 0, life, kind, hue: Math.floor(Math.random() * GOLD.length) }); }
  /** Hearts or paper from one place, as after a smile. */
  burst(kind: 'love' | 'confetti' | 'petals', x: number, y: number, n: number, push = 1) { const u = this.h / 1280; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = (260 + Math.random() * 420) * u * push; this.add(kind === 'confetti' ? 'pop' : kind, x, y, Math.cos(a) * v, Math.sin(a) * v, (14 + Math.random() * 24) * u, 1.6 + Math.random() * 1.4); } }
  step(air: Air, dt: number) {
    const u = this.h / 1280, { w, h } = this, rate = { none: 0, petals: 7, love: 6, confetti: 20, fireflies: 5, snow: 16 }[air];
    if (Math.random() < rate * dt) {
      const x = Math.random() * w * 1.2 - w * .1, r = Math.random();
      if (air === 'love') this.add('love', x, h + 30 * u, (r - .5) * 40 * u, -(120 + r * 130) * u, (16 + r * 30) * u, 9); else if (air === 'fireflies') this.add('fireflies', x, h * (.25 + Math.random() * .75), (r - .5) * 50 * u, -(12 + r * 30) * u, (4 + r * 7) * u, 5); else this.add(air, x, -30 * u, (r - .3) * 70 * u, (air === 'confetti' ? 190 + r * 160 : 90 + r * 100) * u, (air === 'snow' ? 3 + r * 9 : 15 + r * 21) * u, 14);
    }
    for (const b of this.bits) { b.age += dt; b.a += b.spin * dt; if (b.kind === 'pop' || (b.kind !== air && b.life < 4)) { b.vy += 620 * u * dt * (b.kind === 'love' ? .25 : 1); b.vx *= 1 - 1.2 * dt; } b.x += (b.vx + Math.sin(b.age * 1.7 + b.hue) * 34 * u) * dt; b.y += b.vy * dt; }
    this.bits = this.bits.filter((b) => b.age < b.life && b.y < h + 60 && b.y > -80);
  }
  draw(g: CanvasRenderingContext2D) {
    for (const b of this.bits) {
      g.save(); g.translate(b.x, b.y); g.globalAlpha = Math.min(1, b.age * 5, (b.life - b.age) * 2);
      if (b.kind === 'love') { g.rotate(Math.sin(b.a) * .3); view(g, 'heart', 4 + Math.sin(b.a * .8) * 4, b.r * 2.6); }
      else if (b.kind === 'petals') { g.rotate(b.a); view(g, 'petal', 4 + Math.sin(b.a * 1.4) * 4, b.r * 2.4); }
      else if (b.kind === 'fireflies') { g.globalAlpha *= .55 + .45 * Math.sin(b.age * 5 + b.hue * 2); g.globalCompositeOperation = 'lighter'; const f = g.createRadialGradient(0, 0, 0, 0, 0, b.r * 4.5); f.addColorStop(0, '#fff6cf'); f.addColorStop(.16, 'rgba(255, 206, 96, .85)'); f.addColorStop(1, 'rgba(255, 150, 40, 0)'); g.fillStyle = f; g.fillRect(-b.r * 5, -b.r * 5, b.r * 10, b.r * 10); }
      else if (b.kind === 'snow') { g.fillStyle = '#fff'; g.globalAlpha *= .85; g.beginPath(); g.arc(0, 0, b.r, 0, 7); g.fill(); }
      else { g.rotate(b.a); g.scale(1, Math.cos(b.a * 2.3)); g.fillStyle = GOLD[b.hue]; g.fillRect(-b.r * .5, -b.r * .3, b.r, b.r * .6); g.globalAlpha *= .5 * Math.abs(Math.cos(b.a * 2.3)); g.fillStyle = '#fff'; g.fillRect(-b.r * .5, -b.r * .3, b.r * .35, b.r * .6); }
      g.restore();
    }
  }
}
