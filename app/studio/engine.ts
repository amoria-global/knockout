import { hasPicture, recorderMimeType } from '@/lib/live/video';
import type { FaceLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';
import { cutter, faceFinder, type OnLoad } from './ai';
import { Weather } from './air';
import { card, ending, ENDING, room, type Tell } from './cards';
import { dress, eyesOf, follow, headOf, PROPS, prop, type Head } from './face';
import { makeGl, type Gl } from './gl';
import { LOOKS, needsCut, needsFace, row, type Air, type Card, type Face, type Place } from './looks';

export type Shape = 'tall' | 'wide';
export interface Choice { look: number; by: number; skin: number; face: Face; place: Place; air: Air; card: Card }
export const START: Choice = { look: 1, by: 1, skin: .35, face: 'none', place: 'none', air: 'none', card: 'none' };
/** How much a second of video may weigh. A slow line gets a smaller picture that is still sharp on a phone. */
export const QUALITY = { full: { side: 720, bits: 3_200_000 }, light: { side: 540, bits: 2_000_000 } } as const;
/** What a slow line sends for each second: 90 seconds are then about 12 MB. */
const THIN = 1_100_000;
export type Quality = keyof typeof QUALITY;
/** Says "no camera", "not allowed", "in use", in words the page can translate. */
export type Trouble = 'none' | 'denied' | 'busy' | 'missing' | 'unsafe';
export const troubleOf = (e: unknown): Trouble => { const n = (e as { name?: string })?.name ?? ''; return n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotReadableError' || n === 'AbortError' ? 'busy' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'missing' : 'unsafe'; };

/**
 * Whether this device writes full size video with its own chip. One that does it in software falls behind at that size, and then the video
 * stands still for seconds although the screen moved, so it gets the lighter size. A browser that cannot say so is trusted.
 */
export async function writesWell(): Promise<boolean> {
  // Measured: a laptop with four cores says its chip does it, and still falls behind. Only Chrome and its family tell their memory; iPhones write well.
  if ('deviceMemory' in navigator && navigator.hardwareConcurrency <= 4) return false;
  const type = typeof MediaRecorder === 'undefined' ? undefined : recorderMimeType((t) => MediaRecorder.isTypeSupported(t)), ask = navigator.mediaCapabilities?.encodingInfo?.bind(navigator.mediaCapabilities);
  if (!type || !ask) return true;
  try { const r = await ask({ type: 'record', video: { contentType: type.replace(/,[^,]*$/, ''), width: 720, height: 1280, bitrate: QUALITY.full.bits, framerate: 30 } }); return !r.supported || r.powerEfficient; } catch { return true; }
}

/**
 * The studio: camera in, finished video out. Everything somebody sees is drawn on one canvas, and that canvas is what is recorded, so the video
 * that arrives looks exactly like the one on the screen. (The recorder before this one only coloured the preview.)
 */
export class Studio {
  readonly out = document.createElement('canvas');
  choice: Choice = { ...START };
  tell: Tell = { title: '', day: '', name: '', words: '', love: 'With love' };
  /** While a finger wipes to the next look: where the edge is, and which look comes. */ wipe: { at: number; to: number; right: boolean } | null = null;
  music = false; /** The line is slow, so the file must be small. */ thin = false;
  onTick?: (seconds: number) => void; onLevel?: (v: number) => void; onDone?: (b: Blob) => void; onSlow?: () => void; onFail?: () => void; /** Only the sound was recorded. */ onBlind?: () => void;
  /** Small live pictures of every look, drawn one per frame. */ thumbs: (HTMLCanvasElement | null)[] = [];
  private g = this.out.getContext('2d', { alpha: false });
  private gl: Gl | null = null; private video = document.createElement('video'); private cam: MediaStream | null = null; private mic: MediaStream | null = null;
  private eye = document.createElement('canvas'); private back = document.createElement('canvas'); private still = document.createElement('canvas'); private photo: HTMLImageElement | null = null;
  private weather = new Weather(720, 1280); private heads: Head[] = []; private finder: FaceLandmarker | null = null; private cut: ImageSegmenter | null = null; private mask: Uint8Array | null = null;
  private raf = 0; private last = 0; private frame = 0; private cost = 0; private slowFor = 0; private dead = false; private joy = 0; private laugh = 0; private smack = 0; private placed = '';
  private rec: MediaRecorder | null = null; private parts: Blob[] = []; private spent = 0; private halt = false; private endAt = 0; private max = 90;
  private sound: AudioContext | null = null; private meter: AnalyserNode | null = null; private mix: MediaStreamAudioDestinationNode | null = null; private song: AudioBufferSourceNode | null = null; private songGain: GainNode | null = null;
  shape: Shape = 'tall'; quality: Quality = 'full'; side: 'user' | 'environment' = 'user'; zoom = 1;

  constructor() { this.video.muted = true; this.video.playsInline = true; this.video.setAttribute('playsinline', ''); }
  /** False where the phone has no way to draw: then the plain camera is recorded. */
  get rich() { return !!this.gl; }

  size(shape: Shape, quality: Quality) {
    if (this.rec) return;
    this.shape = shape; this.quality = quality; const s = QUALITY[quality].side, l = Math.round((s * 16) / 9 / 2) * 2, [w, h] = shape === 'tall' ? [s, l] : [l, s];
    if (this.gl && this.out.width === w && this.out.height === h) return;
    this.gl?.end(); this.gl = null; this.out.width = w; this.out.height = h; this.still.width = w; this.still.height = h;
    try { this.gl = this.g ? makeGl(w, h) : null; } catch { this.gl = null; }
    const k = 384 / Math.max(w, h); this.eye.width = Math.round(w * k); this.eye.height = Math.round(h * k); this.back.width = Math.round(w * .375); this.back.height = Math.round(h * .375); this.weather.size(w, h); this.heads = []; this.placed = '';
  }

  /** Opens the camera. The microphone is asked for only once, so turning the camera round does not cut the sound. */
  async open(side = this.side) {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera here'), { name: 'Unsafe' });
    const size = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } }, first = !this.mic;
    this.cam?.getTracks().forEach((t) => t.stop()); // many phones open one camera at a time
    const all = await navigator.mediaDevices.getUserMedia({ video: { facingMode: side, ...size }, ...(first ? { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } } : {}) });
    if (this.dead) { all.getTracks().forEach((t) => t.stop()); return; }
    this.side = side; this.cam = new MediaStream(all.getVideoTracks()); if (first && all.getAudioTracks().length) this.mic = new MediaStream(all.getAudioTracks());
    this.video.srcObject = this.cam; await this.video.play().catch(() => {}); this.heads = []; this.wire(); this.go(); this.hot ??= this.warm();
  }
  private hot: Promise<void> | null = null;
  /** The first recording waits here until the video writer is awake. */
  ready() { return this.hot ?? Promise.resolve(); }
  /**
   * Chrome's video writer sleeps until its first use and needs 2 to 7 seconds to wake up on a simple computer. Whoever stopped before that sent
   * a voice without a picture. So it writes a moment for nobody while they still choose a look.
   */
  private warm(): Promise<void> {
    if (!this.films || !('deviceMemory' in navigator)) return Promise.resolve();
    return new Promise((done) => {
      try {
        const s = this.out.captureStream(30), mimeType = recorderMimeType((t) => MediaRecorder.isTypeSupported(t)), r = new MediaRecorder(s, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: THIN });
        const end = () => { clearTimeout(late); if (r.state !== 'inactive') r.stop(); s.getTracks().forEach((t) => t.stop()); done(); }, late = setTimeout(end, 8000);
        r.ondataavailable = (e) => { if (e.data.size) end(); }; r.onerror = end; r.start(250);
      } catch { done(); }
    });
  }
  /** Voice, a little warmed and levelled, with music far behind it when wanted. */
  private wire() {
    if (this.sound || !this.mic || typeof AudioContext === 'undefined') return;
    try {
      const a = new AudioContext(), src = a.createMediaStreamSource(this.mic), low = a.createBiquadFilter(), even = a.createDynamicsCompressor(); low.type = 'highpass'; low.frequency.value = 80; even.threshold.value = -26; even.ratio.value = 3; even.release.value = .2;
      this.meter = a.createAnalyser(); this.meter.fftSize = 256; this.mix = a.createMediaStreamDestination(); src.connect(low).connect(even).connect(this.mix); even.connect(this.meter); this.sound = a;
    } catch { this.sound = null; this.mix = null; }
  }

  setPhoto(url: string | null) { if (!url) { this.photo = null; return; } const i = new Image(); i.onload = () => { this.photo = i; this.placed = ''; }; i.src = url; }
  /** Fetches what a choice needs. Until it is there the video goes on without it. */
  async need(c: Partial<Choice>, on?: OnLoad) {
    if (c.face && needsFace(c.face)) { PROPS.forEach(prop); this.finder ??= await faceFinder(on); }
    if (c.place && needsCut(c.place)) this.cut ??= await cutter(on);
    if (c.air === 'love' || c.air === 'petals' || c.card === 'garden') { prop('heart'); prop('petal'); prop('roses'); }
  }

  private go() { cancelAnimationFrame(this.raf); this.last = 0; const run = (t: number) => { if (this.dead) return; this.raf = requestAnimationFrame(run); if (this.last && t - this.last < 30) return; const dt = this.last ? Math.min(.1, (t - this.last) / 1000) : 1 / 30; this.last = t; const from = performance.now(); try { this.draw(t / 1000, dt); } catch { if (this.gl?.lost()) this.recover(); else if (this.gl) { this.gl.end(); this.gl = null; } } this.watch(performance.now() - from, dt); }; this.raf = requestAnimationFrame(run); }
  private recover() { this.gl = null; try { this.gl = makeGl(this.out.width, this.out.height); this.placed = ''; } catch { /* the plain picture goes on */ } }
  /** A phone that cannot keep up gets the smaller picture before anything is recorded. */
  private watch(ms: number, dt: number) { this.cost += (ms - this.cost) * .05; if (this.rec || this.quality === 'light') return; this.slowFor = this.cost > 42 ? this.slowFor + dt : 0; if (this.slowFor > 2.5) { this.slowFor = 0; this.cost = 0; this.onSlow?.(); } }

  /** Looks for faces and cuts the person out, on a small picture and not at every frame. */
  private think(now: number) {
    const c = this.choice, e = this.eye.getContext('2d', { willReadFrequently: false }); if (!e || (!needsFace(c.face) && !needsCut(c.place))) return;
    const { width: w, height: h } = this.eye, vw = this.video.videoWidth, vh = this.video.videoHeight, k = Math.max(w / vw, h / vh) * this.zoom;
    // The face is looked for in the very picture that is drawn, so that what they wear never trails behind. Only a slow phone skips one.
    const busy = this.cost > 30, look = needsFace(c.face) && this.finder && (!busy || this.frame % 2 === 0), part = needsCut(c.place) && this.cut && this.frame % 2 === 1; if (!look && !part) return;
    e.setTransform(this.side === 'user' ? -1 : 1, 0, 0, 1, this.side === 'user' ? w : 0, 0); e.drawImage(this.video, (w - vw * k) / 2, (h - vh * k) / 2, vw * k, vh * k); const ms = now * 1000;
    if (look) {
      const r = this.finder!.detectForVideo(this.eye, ms), was = this.heads;
      this.heads = r.faceLandmarks.map((pts, i) => { const shapes: Record<string, number> = {}; r.faceBlendshapes?.[i]?.categories.forEach((x) => { shapes[x.categoryName] = x.score; }); const n = headOf(pts, shapes, this.out.width, this.out.height); return follow(was.find((x) => Math.hypot(x.x - n.x, x.y - n.y) < n.half * 1.5), n); });
    }
    if (part) this.cut!.segmentForVideo(this.eye, ms, (r) => {
      const m = r.confidenceMasks?.[r.confidenceMasks.length - 1]; if (!m) return; const f = m.getAsFloat32Array(); if (this.mask?.length !== f.length) this.mask = new Uint8Array(f.length);
      const u = this.mask!; for (let i = 0; i < f.length; i++) u[i] = u[i] * .35 + f[i] * 255 * .65; this.gl?.setCut(u, m.width, m.height);
    });
  }
  /** Something happens when they smile, laugh or blow a kiss. */
  private feel(now: number) {
    const f = this.choice.face; if (f !== 'smile' && f !== 'kiss') return; const h = this.heads[0]; if (!h) return;
    if (h.smile > .5 && now - this.joy > .5 && f === 'smile') { this.joy = now; for (const i of [234, 454]) this.weather.burst('love', h.pts[i].x, h.pts[i].y - h.half * .3, 4, .7); }
    if (h.open > .5 && now - this.laugh > 1.4 && f === 'smile') { this.laugh = now; this.weather.burst('confetti', h.x, h.y - h.half * 1.3, 34); }
    if (h.kiss > .55 && h.open < .25 && now - this.smack > .45 && f === 'kiss') { this.smack = now; this.weather.burst('love', h.mouth.x, h.mouth.y, 3, .55); }
  }

  private draw(now: number, dt: number) {
    const { g, gl, video, choice: c } = this, w = this.out.width, h = this.out.height; if (!g) return; this.frame++;
    if (this.endAt) { const at = this.spentNow() - this.endAt; if (at >= ENDING) this.close(); else try { ending(g, this.still, w, h, this.tell, at); } catch { g.drawImage(this.still, 0, 0); } this.onTick?.(this.spentNow()); return; }
    if (video.readyState < 2 || !video.videoWidth) return;
    this.think(now); this.feel(now); const head = this.heads[0];
    if (gl) {
      const big = c.face === 'eyes' && head ? .42 : 0, place = c.place !== 'none' && this.mask && (c.place !== 'event' || this.photo) ? (c.place === 'blur' ? 1 : 2) : 0;
      gl.take({ video, flip: this.side === 'user', zoom: this.zoom, eyes: big ? eyesOf(head, w, h) : null, big });
      if (place === 2) this.furnish(c.place, now);
      const a = LOOKS[c.look], b = LOOKS[this.wipe?.to ?? c.look], glows = !!(a.glow || b.glow), wants = this.thumbs.some(Boolean); if (glows || place || (wants && this.frame % 6 === 0)) gl.haze(place === 1 ? 4 : 2);
      if (wants && !this.rec && this.frame % 2 === 0) this.thumb(now);
      gl.paint({ rows: this.wipe?.right ? [...row(b, c.by), ...row(a, c.by)] : [...row(a, c.by), ...row(b, c.by)], wipe: this.wipe?.at ?? 0, skin: c.skin, where: place as 0 | 1 | 2, now }); g.drawImage(gl.canvas, 0, 0);
    } else { const vw = video.videoWidth, vh = video.videoHeight, k = Math.max(w / vw, h / vh) * this.zoom; g.save(); if (this.side === 'user') { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(video, (w - vw * k) / 2, (h - vh * k) / 2, vw * k, vh * k); g.restore(); }
    // An ornament that fails is left out. It may never stop the picture or the recording.
    g.save(); try { if (c.face !== 'none') for (const x of this.heads) dress(g, c.face, x, now); this.weather.step(c.air, dt); this.weather.draw(g); if (this.freeze) this.hold(); card(g, c.card, w, h, this.tell, now, this.rec ? this.spentNow() : now % 12); } catch { /* without it then */ } g.restore(); if (this.freeze) this.hold();
    if (this.rec) { const s = this.spentNow(); this.onTick?.(s); if (!this.looked && s > 12) this.look(); if (!this.halt && s >= this.max - ENDING) this.finish(); }
    if (this.meter && this.frame % 3 === 0) { const d = new Uint8Array(this.meter.fftSize); this.meter.getByteTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v - 128)); this.onLevel?.(Math.min(1, m / 70)); }
  }
  private furnish(p: Place, now: number) {
    if (p === 'event') { if (this.placed !== 'event' && this.photo) { this.gl!.setPlace(this.photo, this.photo.naturalWidth, this.photo.naturalHeight); this.placed = 'event'; } return; }
    if (this.placed === p && this.frame % 3) return; const b = this.back.getContext('2d', { alpha: false }); if (!b) return; room(b, p, this.back.width, this.back.height, now); this.gl!.setPlace(this.back, this.back.width, this.back.height); this.placed = p;
  }
  private turn = 0;
  private thumb(now: number) {
    for (let n = 0; n < this.thumbs.length; n++) {
      this.turn = (this.turn + 1) % this.thumbs.length; const t = this.thumbs[this.turn], tg = t?.getContext('2d'); if (!t || !tg) continue;
      const w = this.out.width, h = this.out.height, k = (t.width * 1.15) / Math.min(w, h), vw = Math.round(w * k), vh = Math.round(h * k), r = row(LOOKS[this.turn], 1);
      this.gl!.paint({ rows: [...r, ...r], wipe: 0, skin: 0, where: 0, now }, vw, vh); tg.drawImage(this.gl!.canvas, (vw - t.width) / 2, h - vh + (vh - t.height) * .42, t.width, t.height, 0, 0, t.width, t.height); return;
    }
  }
  /** One clean picture, for the moment before the camera opens again. */
  picture() { return this.out.toDataURL('image/jpeg', .7); }

  private since = 0;
  private spentNow() { return this.spent + (this.since ? (performance.now() - this.since) / 1000 : 0); }
  /** A browser that cannot film a canvas records the camera itself: a plain video is better than none. */
  private get films() { return !!this.g && typeof this.out.captureStream === 'function'; }
  /** Starts recording what is on the canvas. */
  async record(max: number) {
    if (this.rec) return; this.max = max; await this.sound?.resume().catch(() => {});
    const tracks = [...(this.films ? this.out.captureStream(30) : this.cam!).getVideoTracks(), ...(this.mix?.stream ?? this.mic)?.getAudioTracks() ?? []], mimeType = recorderMimeType((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(new MediaStream(tracks), { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: this.thin ? THIN : QUALITY[this.quality].bits, audioBitsPerSecond: 96_000 });
    this.parts = []; this.spent = 0; this.halt = this.freeze = false; this.endAt = 0;
    this.looked = !('deviceMemory' in navigator);
    r.ondataavailable = (e) => { if (e.data.size) this.parts.push(e.data); };
    r.onerror = () => { this.rec = null; this.stopSong(); this.onFail?.(); };
    r.onstop = () => { const type = (r.mimeType || this.parts[0]?.type || 'video/webm').split(';')[0]; this.rec = null; this.since = 0; this.endAt = 0; this.stopSong(); const b = new Blob(this.parts, { type }), wanted = !this.dead && !this.cancelled; this.parts = []; if (wanted) void hasPicture(b).catch(() => true).then((ok) => { if (this.dead) return; if (ok) this.onDone?.(b); else { this.halt = this.freeze = false; this.onBlind?.(); } }); };
    this.cancelled = false; this.rec = r; r.start(1000); this.since = performance.now(); if (this.music) void this.play();
  }
  private cancelled = false; private looked = false;
  /** After a while there must be a picture in what was written. If not, they hear it now and not after 90 seconds. */
  private look() { this.looked = true; const r = this.rec, b = new Blob(this.parts); void (b.size ? hasPicture(b).catch(() => true) : Promise.resolve(false)).then((ok) => { if (ok || this.rec !== r || this.halt || this.dead) return; this.drop(); this.onBlind?.(); }); }
  pause() { if (this.rec?.state !== 'recording' || this.endAt) return; this.rec.pause(); this.spent = this.spentNow(); this.since = 0; if (this.songGain) this.songGain.gain.value = 0; }
  resume() { if (this.rec?.state !== 'paused') return; this.rec.resume(); this.since = performance.now(); if (this.songGain) this.songGain.gain.value = .14; }
  get paused() { return this.rec?.state === 'paused'; }
  /** The end: the last picture stands still and is signed. Then the recorder stops by itself. */
  finish() { if (!this.rec || this.halt) return; this.resume(); this.halt = true; if (!this.films) { this.close(); return; } this.freeze = true; if (this.sound && this.songGain) this.songGain.gain.linearRampToValueAtTime(0, this.sound.currentTime + ENDING); }
  private freeze = false;
  /** Keeps the last picture, before a card is laid on it: the ending signs the person and not the card. */
  private hold() { this.freeze = false; this.still.getContext('2d')?.drawImage(this.out, 0, 0); this.endAt = this.spentNow(); }
  private close() { if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); }
  drop() { this.cancelled = true; this.close(); }
  private async play() {
    const a = this.sound, to = this.mix; if (!a || !to) return;
    try { const r = await fetch('/studio/music/clair.m4a'), b = await a.decodeAudioData(await r.arrayBuffer()); if (!this.rec || this.halt) return; const s = a.createBufferSource(), v = a.createGain(); s.buffer = b; s.loop = true; v.gain.value = 0; v.gain.linearRampToValueAtTime(this.paused ? 0 : .14, a.currentTime + 1.6); s.connect(v).connect(to); s.start(); this.song = s; this.songGain = v; } catch { /* without music then */ }
  }
  private stopSong() { try { this.song?.stop(); } catch { /* it had not begun */ } this.song = null; this.songGain = null; }
  /** While the finished video is looked at, the camera light must be off. */
  sleep() { cancelAnimationFrame(this.raf); this.cam?.getTracks().forEach((t) => t.stop()); this.mic?.getTracks().forEach((t) => t.stop()); this.cam = this.mic = null; void this.sound?.close().catch(() => {}); this.sound = null; this.mix = null; this.meter = null; }
  end() { this.dead = true; this.cancelled = true; this.close(); this.sleep(); this.gl?.end(); this.gl = null; }
}
