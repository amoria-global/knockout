/**
 * The Earth as it looks from space at this minute, drawn by one small program on the graphics chip and without a 3D library. Day side,
 * city lights and clouds are NASA pictures (public domain; how they were made: docs/ABOUT_PAGE.md). Where the sun stands is calculated.
 */
export interface Spot { lon: number; lat: number }
/** The middle of the disc, its radius in CSS pixels, the place that faces us, and the place the sun stands over. */
export interface EarthView extends Spot { x: number; y: number; r: number; sun: Spot; /** How far the clouds have moved, in turns. */ drift: number; /** How much of the clouds is there. */ clouds: number }

const RAD = Math.PI / 180;

/** The place on Earth where the sun is right overhead at that moment. Good to about half a degree, far finer than an eye can tell. */
export function sunAt(ms: number): Spot {
  const d = ms / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * RAD, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / RAD, sidereal = 280.46061837 + 360.98564736629 * d;
  return { lat: Math.asin(Math.sin(e) * Math.sin(L)) / RAD, lon: turn(ra - sidereal) };
}
/** Any longitude between -180 and 180. */
export const turn = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** Where a place is seen. z above 0 is the side that faces us. {@code up} lifts it off the ground, in Earth radii. */
export function seen(v: Pick<EarthView, 'x' | 'y' | 'r' | 'lon' | 'lat'>, p: Spot, up = 0): { x: number; y: number; z: number } {
  const l = (p.lon - v.lon) * RAD, a = p.lat * RAD, b = v.lat * RAD, k = v.r * (1 + up), cl = Math.cos(l);
  return { x: v.x + k * Math.cos(a) * Math.sin(l), y: v.y - k * (Math.cos(b) * Math.sin(a) - Math.sin(b) * Math.cos(a) * cl), z: Math.sin(b) * Math.sin(a) + Math.cos(b) * Math.cos(a) * cl };
}
/** The place a share of the way along the shortest line between two others. */
export function between(a: Spot, b: Spot, t: number): Spot {
  const v = (s: Spot) => [Math.cos(s.lat * RAD) * Math.cos(s.lon * RAD), Math.cos(s.lat * RAD) * Math.sin(s.lon * RAD), Math.sin(s.lat * RAD)], p = v(a), q = v(b);
  const w = Math.acos(Math.min(1, Math.max(-1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))); if (w < 1e-5) return a;
  const i = Math.sin((1 - t) * w) / Math.sin(w), j = Math.sin(t * w) / Math.sin(w), [x, y, z] = p.map((n, k) => n * i + q[k] * j);
  return { lon: Math.atan2(y, x) / RAD, lat: Math.atan2(z, Math.hypot(x, y)) / RAD };
}
/** How far apart two places are, in degrees of the great circle. */
export const apart = (a: Spot, b: Spot) => Math.acos(Math.min(1, Math.sin(a.lat * RAD) * Math.sin(b.lat * RAD) + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((a.lon - b.lon) * RAD))) / RAD;

const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 mid, face; uniform float r, drift, cloudy, wide, dayW; uniform vec3 sun; uniform sampler2D day, lights, clouds; out vec4 o;
const float PI = 3.14159265;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 space(vec2 f) {
  vec3 c = vec3(.013, .024, .055);
  vec2 g = f / (wide * 13.), i = floor(g); float h = hash(i); vec2 at = vec2(hash(i + 7.), hash(i + 19.)) * .7 + .15;
  if (h > .86) c += vec3(.75, .85, 1.) * smoothstep(.09, .0, length(fract(g) - at)) * (h - .86) * 6.;
  return c;
}
void main() {
  vec2 q = (gl_FragCoord.xy - mid) / r; float d = length(q), edge = 1.5 / r;
  // The sun as we see it: x to the right, y up, z towards us.
  vec3 s = sun; vec3 col = space(gl_FragCoord.xy);
  if (d > .985) {
    // The air seen from the side: a thin bright line and a wide faint glow, only where the sun reaches it.
    float lit = smoothstep(-.32, .45, dot(vec3(q / d, 0.), s)), out1 = max(d - 1., 0.);
    col += (vec3(.32, .62, 1.) * exp(-out1 * 46.) * .95 + vec3(.13, .36, .9) * exp(-out1 * 11.) * .42) * lit;
    col += vec3(.1, .2, .42) * exp(-out1 * 34.) * .22;
  }
  if (d < 1. + edge) {
    float z = sqrt(max(1. - d * d, 0.)); vec3 n = vec3(q, z);
    // Back to where on the Earth this is.
    float cb = cos(face.y), sb = sin(face.y), y = n.y * cb + n.z * sb, zz = n.z * cb - n.y * sb;
    float lat = asin(clamp(y, -1., 1.)), lon = face.x + atan(n.x, zz); vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
    float lod = log2(max(dayW / (2. * PI * r) / max(z, .22), 1.)), cl = log2(max(2048. / (2. * PI * r) / max(z, .22), 1.));
    vec3 ground = textureLod(day, uv, lod).rgb; ground = pow(ground, vec3(1.35)) * 1.5;
    float water = smoothstep(.015, .11, ground.b - ground.r) * smoothstep(.55, .3, ground.g);
    float c = textureLod(clouds, uv + vec2(drift, 0.), cl).r, shade = textureLod(clouds, uv + vec2(drift, 0.) + vec2(s.x, -s.y) * .0022, cl + .6).r;
    c = smoothstep(.06, .92, c) * cloudy; shade *= cloudy;
    float up = dot(n, s), sunny = smoothstep(-.08, .34, up), dusk = smoothstep(-.16, .04, up) * smoothstep(.3, .02, up);
    vec3 lamp = mix(vec3(1.), vec3(1.25, .74, .46), dusk);
    vec3 lit = ground * (1. - shade * .38) * lamp * (sunny * 1.08);
    vec3 hv = normalize(s + vec3(0., 0., 1.)); lit += lamp * water * pow(max(dot(n, hv), 0.), 90.) * .55 * sunny * (1. - c);
    lit = mix(lit, vec3(.96, .98, 1.) * lamp * (sunny * 1.02), c * .92);
    // At night: the lights of the cities under a little moon.
    float dark = 1. - smoothstep(-.14, .1, up), e = textureLod(lights, uv, log2(max(3072. / (2. * PI * r) / max(z, .22), 1.)) * .8).r;
    vec3 night = ground * vec3(.02, .032, .065) + vec3(.02, .032, .06) * c + vec3(1., .72, .38) * pow(max(e - .045, 0.), .82) * 2. * (1. - c * .75);
    vec3 g = lit + night * dark;
    // The air between us and the ground, thicker towards the edge.
    float rim = pow(1. - z, 2.6); g = mix(g, vec3(.36, .62, 1.) * (sunny * .95 + dusk * .35), rim * .8 * smoothstep(-.2, .3, up)); g += vec3(.05, .1, .22) * rim * .6;
    col = mix(g, col, smoothstep(1. - edge, 1. + edge, d));
  }
  o = vec4(pow(clamp(col, 0., 1.), vec3(.92)), 1.);
}`;

export interface Earth { draw: (v: EarthView) => void; /** Fewer points, for a device that falls behind. False when it cannot get any coarser. */ coarser: () => boolean; resize: () => void; /** The big picture of the day side, for screens that show it. */ finer: () => void; end: () => void }

/** Null where the browser cannot draw it: the still picture under the canvas stays. */
export function createEarth(canvas: HTMLCanvasElement, ready: () => void, lost: () => void): Earth | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return null;
  const make = (kind: number, src: string) => { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const p = gl.createProgram()!; gl.attachShader(p, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['mid', 'face', 'r', 'drift', 'cloudy', 'wide', 'dayW', 'sun', 'day', 'lights', 'clouds'].map((n) => [n, gl.getUniformLocation(p, n)]));
  let over = false, dayW = 2048, k = 1, left = 3, share = 1;
  const tex = [0, 1, 2].map((i) => { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3)); return t; });
  ['day', 'lights', 'clouds'].forEach((n, i) => gl.uniform1i(u[n], i));
  const fill = async (i: number, src: string) => {
    const b = await createImageBitmap(await (await fetch(src)).blob()); if (over) return b.close();
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, i ? gl.R8 : gl.RGB, i ? gl.RED : gl.RGB, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (!i) dayW = b.width; b.close();
  };
  const A = '/about/'; void Promise.all([fill(0, `${A}earth.webp`), fill(1, `${A}lights.webp`), fill(2, `${A}clouds.webp`)].map((x) => x.then(() => { if (!--left && !over) ready(); }))).catch(() => { if (!over) lost(); });
  const gone = (e: Event) => { e.preventDefault(); over = true; lost(); }; canvas.addEventListener('webglcontextlost', gone);
  const resize = () => { k = Math.min(window.devicePixelRatio || 1, canvas.clientWidth < 700 ? 2 : 1.5) * share; canvas.width = Math.round(canvas.clientWidth * k); canvas.height = Math.round(canvas.clientHeight * k); gl.viewport(0, 0, canvas.width, canvas.height); };
  resize();
  return {
    resize,
    coarser: () => { if (share < .5) return false; share *= .72; resize(); return true; },
    finer: () => { if (gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096) void fill(0, `${A}earth-l.webp`).catch(() => {}); },
    draw: (v) => {
      if (over) return; const l = (v.sun.lon - v.lon) * RAD, a = v.sun.lat * RAD, b = v.lat * RAD, cl = Math.cos(l);
      gl.uniform2f(u.mid, v.x * k, canvas.height - v.y * k); gl.uniform1f(u.r, v.r * k); gl.uniform1f(u.wide, k); gl.uniform1f(u.dayW, dayW); gl.uniform2f(u.face, v.lon * RAD, b); gl.uniform1f(u.drift, v.drift); gl.uniform1f(u.cloudy, v.clouds);
      gl.uniform3f(u.sun, Math.cos(a) * Math.sin(l), Math.cos(b) * Math.sin(a) - Math.sin(b) * Math.cos(a) * cl, Math.sin(b) * Math.sin(a) + Math.cos(b) * Math.cos(a) * cl); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    end: () => { over = true; canvas.removeEventListener('webglcontextlost', gone); tex.forEach((t) => gl.deleteTexture(t)); gl.deleteProgram(p); },
  };
}
