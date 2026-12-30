import { SIZE } from './looks';

const VERT = `#version 300 es
in vec2 a; out vec2 v; void main(){ v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;

/** The camera, cut to the shape of the video, turned like a mirror, with larger eyes where asked for. */
const TAKE = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D cam; uniform vec2 crop, off; uniform float flip, ratio, big; uniform vec4 eyes; uniform float eyeR;
vec2 grow(vec2 p, vec2 c){ vec2 d = (p - c) * vec2(ratio, 1.); float r = length(d) / eyeR; return r < 1. ? c + (p - c) * (1. - big * (1. - r) * (1. - r)) : p; }
void main(){ vec2 p = vec2(v.x, 1. - v.y); if (big > 0.) p = grow(grow(p, eyes.xy), eyes.zw); if (flip > .5) p.x = 1. - p.x; o = vec4(texture(cam, off + p * crop).rgb, 1.); }`;

const BLUR = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 d;
void main(){ vec3 c = texture(t, v).rgb * .1964; c += (texture(t, v + d * 1.41).rgb + texture(t, v - d * 1.41).rgb) * .2969; c += (texture(t, v + d * 3.29).rgb + texture(t, v - d * 3.29).rgb) * .0945; c += (texture(t, v + d * 5.2).rgb + texture(t, v - d * 5.2).rgb) * .0104; o = vec4(c, 1.); }`;

/** Skin, place and colour in one go. Two looks are on at once while a finger wipes from one to the next. */
const LOOK = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D pic, haze, cut, place; uniform vec2 px; uniform float ratio, now, skin, wipe; uniform int where; uniform vec2 placeCrop; uniform float P[${SIZE * 2}];
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// skin of every tone sits in one narrow fan of hues; brightness says nothing about it
float isSkin(vec3 c){ float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), s = (mx - mn) / max(mx, .02), h = (c.g - c.b) / max(mx - mn, .004); return smoothstep(.1, .22, s) * (1. - smoothstep(.72, .92, s)) * smoothstep(-.12, .06, h) * (1. - smoothstep(.72, .95, h)) * step(c.b - .02, c.r) * smoothstep(.04, .12, mx); }
vec3 even(vec3 c, float by){
  if (by < .01) return c; float w = 1.; vec3 s = c; float l = lum(c);
  for (int i = 0; i < 12; i++) { float a = float(i) * 2.399, r = 1.6 + float(i) * .72; vec3 q = texture(pic, v + vec2(cos(a), sin(a)) * r * px).rgb; float d = lum(q) - l, k = exp(-d * d * 260.); s += q * k; w += k; }
  return mix(c, s / w, by * isSkin(c));
}
vec3 grade(vec3 c, int k){
  #define G(i) P[k + i]
  float r2 = dot((v - .5) * vec2(ratio, 1.), (v - .5) * vec2(ratio, 1.)) / (.25 * (1. + ratio * ratio));
  if (G(11) > .001) { vec2 d = (v - .5) * .014 * G(11); c = vec3(mix(c.r, texture(pic, v + d).r, .85), c.g, mix(c.b, texture(pic, v - d).b, .85)); }
  if (G(8) > .001) { vec3 h = texture(haze, v).rgb; c = 1. - (1. - c) * (1. - h * h * G(8)); }
  c *= exp2(G(0)); c *= vec3(1. + .15 * G(3), 1. + .015 * G(3), 1. - .16 * G(3)); c.g *= 1. - .2 * G(4);
  float l = lum(c); c = mix(vec3(l), c, G(2) * (1. - G(10))); c = (c - .42) * G(1) + .42; c = clamp(c, 0., 1.2); l = clamp(lum(c), 0., 1.);
  vec3 dk = vec3(G(12), G(13), G(14)), br = vec3(G(15), G(16), G(17));
  if (G(19) > .01) c = mix(c, mix(dk, br, smoothstep(.04, .9, l)), G(19)); else c += (dk - .5) * (1. - l) * (1. - l) * .8 + (br - .5) * l * .8;
  c = mix(c, c * .84 + vec3(.075, .07, .08), G(5));
  if (G(9) > .001) { float a = now * .35; vec2 p = v - vec2(.5 + .62 * cos(a), .5 + .6 * sin(a * .8)), q = v - vec2(.5 - .66 * cos(a * .7 + 1.), .5 - .58 * sin(a)); c += (vec3(1., .42, .16) * exp(-dot(p, p) * 7.) + vec3(.95, .1, .55) * exp(-dot(q, q) * 8.)) * .5 * G(9); }
  c *= 1. - G(6) * .8 * smoothstep(.35, 1.5, r2); c += (hash(floor(v / px * .8) + fract(now) * 91.) - .5) * .17 * G(7) * (1. - .5 * l);
  return clamp(c, 0., 1.);
}
void main(){
  vec3 c = texture(pic, v).rgb; int k = v.x < wipe ? ${SIZE} : 0; c = even(c, clamp(skin + P[k + 18] * .6, 0., .85));
  if (where > 0) { float m = smoothstep(.32, .72, texture(cut, vec2(v.x, 1. - v.y)).r); vec3 b; if (where == 1) b = texture(haze, v).rgb; else { vec2 q = (vec2(v.x, 1. - v.y) - .5) * placeCrop + .5; b = texture(place, q).rgb; } vec3 near = texture(haze, v).rgb; c = mix(b, mix(c, c * (.82 + .36 * lum(b)), .35), m); }
  c = grade(c, k); if (wipe > 0. && wipe < 1.) c = mix(c, vec3(1.), .85 * smoothstep(px.x * 2.5, 0., abs(v.x - wipe))); o = vec4(c, 1.);
}`;

export interface Take { video: TexImageSource & { videoWidth: number; videoHeight: number }; flip: boolean; zoom: number; eyes: number[] | null; big: number }
export interface Paint { rows: number[]; wipe: number; skin: number; where: 0 | 1 | 2; now: number }

/** The graphics chip's part of the studio. One canvas; the caller copies it out before the next picture is drawn. */
export function makeGl(w: number, h: number) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!g) return null;
  const program = (frag: string) => {
    const p = g.createProgram()!;
    for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, frag]] as const) { const s = g.createShader(type)!; g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(s) ?? 'shader'); g.attachShader(p, s); }
    g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p) ?? 'link');
    const at: Record<string, WebGLUniformLocation | null> = {}; return { p, u: (n: string) => (n in at ? at[n] : (at[n] = g.getUniformLocation(p, n))) };
  };
  const take = program(TAKE), blur = program(BLUR), look = program(LOOK);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  const texture = (tw = 0, th = 0) => { const t = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); if (tw) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, tw, th, 0, g.RGBA, g.UNSIGNED_BYTE, null); return t; };
  const target = (tw: number, th: number) => { const t = texture(tw, th), f = g.createFramebuffer()!; g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f, w: tw, h: th }; };
  const small = [Math.round(w / 5), Math.round(h / 5)], pic = target(w, h), a = target(small[0], small[1]), b = target(small[0], small[1]), cam = texture(1, 1), cut = texture(1, 1), place = texture(1, 1);
  const bind = (unit: number, t: WebGLTexture) => { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); };
  const to = (f: { f: WebGLFramebuffer; w: number; h: number } | null, vw = w, vh = h) => { g.bindFramebuffer(g.FRAMEBUFFER, f?.f ?? null); g.viewport(0, 0, f?.w ?? vw, f?.h ?? vh); };
  let placeCrop = [1, 1];
  return {
    canvas,
    lost: () => g.isContextLost(),
    /** Takes the newest picture of the camera. */
    take({ video, flip, zoom, eyes, big }: Take) {
      const vw = video.videoWidth, vh = video.videoHeight, k = Math.max(w / vw, h / vh) * zoom, cw = w / (vw * k), ch = h / (vh * k);
      bind(0, cam); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, video);
      g.useProgram(take.p); g.uniform1i(take.u('cam'), 0); g.uniform2f(take.u('crop'), cw, ch); g.uniform2f(take.u('off'), (1 - cw) / 2, (1 - ch) / 2); g.uniform1f(take.u('flip'), flip ? 1 : 0); g.uniform1f(take.u('ratio'), w / h);
      g.uniform1f(take.u('big'), eyes ? big : 0); if (eyes) { g.uniform4f(take.u('eyes'), eyes[0], eyes[1], eyes[2], eyes[3]); g.uniform1f(take.u('eyeR'), eyes[4]); }
      to(pic); g.drawArrays(g.TRIANGLES, 0, 3);
    },
    /** The soft copy behind glows and blurred rooms. */
    haze(rounds = 2) {
      g.useProgram(blur.p); g.uniform1i(blur.u('t'), 0); let from = pic.t;
      for (let i = 0; i < rounds; i++) { bind(0, from); g.uniform2f(blur.u('d'), (1 + i * .7) / a.w, 0); to(a); g.drawArrays(g.TRIANGLES, 0, 3); bind(0, a.t); g.uniform2f(blur.u('d'), 0, (1 + i * .7) / a.h); to(b); g.drawArrays(g.TRIANGLES, 0, 3); from = b.t; }
    },
    setCut(mask: Uint8Array, mw: number, mh: number) { bind(2, cut); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, mw, mh, 0, g.RED, g.UNSIGNED_BYTE, mask); },
    setPlace(src: TexImageSource, sw: number, sh: number) { bind(3, place); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); const r = (w / h) / (sw / sh); placeCrop = r > 1 ? [1, 1 / r] : [r, 1]; },
    /** Draws the finished picture, or a small one of it for the row of looks. */
    paint({ rows, wipe, skin, where, now }: Paint, vw = w, vh = h) {
      g.useProgram(look.p); bind(0, pic.t); bind(1, b.t); bind(2, cut); bind(3, place);
      for (const [n, i] of [['pic', 0], ['haze', 1], ['cut', 2], ['place', 3], ['where', where]] as const) g.uniform1i(look.u(n), i);
      g.uniform2f(look.u('px'), 1 / w, 1 / h); g.uniform1f(look.u('ratio'), w / h); g.uniform1f(look.u('now'), now % 600); g.uniform1f(look.u('skin'), skin); g.uniform1f(look.u('wipe'), wipe); g.uniform2f(look.u('placeCrop'), placeCrop[0], placeCrop[1]); g.uniform1fv(look.u('P[0]'), rows);
      to(null, vw, vh); g.drawArrays(g.TRIANGLES, 0, 3);
    },
    end() { g.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
export type Gl = NonNullable<ReturnType<typeof makeGl>>;
