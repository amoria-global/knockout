/**
 * Draws the head from faceMesh.ts: a glass skin, its net of light, a scan line that follows every curve, and sample photos going round it.
 * One round takes {@code ROUND} seconds: the line reads the face, the points light up, and the photos of that guest come forward.
 */
import { sculpt } from './faceMesh';

export const ROUND = 8.4;
/** When the photos have been found, in seconds into the round. */
export const FOUND = 3.9, GONE = 7.5;
/** Which cells of the photo sheet show the same guest. */
const SAME = [0, 3, 6], PHOTOS = 8;

const VERT = `
attribute vec3 p; attribute vec3 n;
uniform float yaw, pitch, asp, zoom, gather, size, drop; uniform vec2 jig;
varying float vy, vz, rim, lid; varying vec3 nm;
vec3 turn(vec3 q){ float a=cos(yaw), b=sin(yaw); q=vec3(q.x*a+q.z*b, q.y, q.z*a-q.x*b); a=cos(pitch); b=sin(pitch); return vec3(q.x, q.y*a-q.z*b, q.z*a+q.y*b); }
void main(){
  vec3 h = fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))))*43758.55)-.5;
  float away = 1.-gather;
  vec3 q = turn(p + vec3(h.xy*2.1, h.z*2.6)*away*away);
  vec3 m = turn(n); nm = m;
  vy=p.y; vz=p.z; rim=1.-clamp(m.z,0.,1.); lid=m.z;
  float w = 4.6-q.z;
  gl_Position = vec4(q.x*zoom/asp + jig.x*w, (q.y+drop)*zoom + jig.y*w, 1.8*w-8.4, w);
  gl_PointSize = size*4.6/w;
}`;
const FRAG = `
precision highp float;
uniform float mode, scan, beam, lit, found, gather, time;
varying float vy, vz, rim, lid; varying vec3 nm;
void main(){
  vec3 ice=vec3(.36,.80,1.), deep=vec3(.05,.20,.52), rose=vec3(1.,.32,.66), sun=vec3(1.,.55,.45);
  float edge = smoothstep(-.42,.12,vz);
  float line = exp(-pow((vy-scan)*46.,2.))*beam, glow = exp(-abs(vy-scan)*7.)*beam;
  float wake = step(scan,vy)*exp(-(vy-scan)*2.6)*beam;
  float read = mix(step(scan,vy), 1., step(beam,.001))*lit;
  if(mode<.5){
    // One cool lamp from the upper left gives the nose, brow and lips their shape; a rose one answers from below on the right.
    vec3 k = normalize(nm); float key = pow(clamp(dot(k, normalize(vec3(-.55,.62,.56))),0.,1.),1.6), low = pow(clamp(dot(k, normalize(vec3(.8,-.45,.35))),0.,1.),2.2);
    float shine = pow(clamp(dot(k, normalize(vec3(-.32,.42,.85))),0.,1.),26.);
    vec3 c = mix(vec3(.008,.035,.10), deep, .12+.6*rim) + vec3(.05,.27,.55)*key*.75 + rose*low*(.10+.22*found) + vec3(.55,.85,1.)*shine*.22 + ice*pow(rim,3.)*.6 + mix(rose,sun,.3)*(line*1.15+glow*.22) + rose*found*pow(rim,2.)*.35;
    float a = (.80+.2*rim)*edge*smoothstep(.72,1.,gather);
    gl_FragColor = vec4(c*a,a); return;
  }
  float d=1.; vec3 c; float a;
  if(mode<1.5){ a=(.25+.62*rim*rim+.42*wake+.10*found)*edge; c=mix(ice, vec3(.80,.95,1.), rim*.45); c=mix(c, vec3(1.,.82,.92), clamp(line*1.4+glow*.35,0.,1.)); a+=line*.9+glow*.16; }
  else if(mode<2.5){ a=(.62+.3*rim+.3*wake)*edge; c=mix(vec3(.62,.92,1.), vec3(1.,.86,.94), clamp(glow+found*.45,0.,1.)); }
  else if(mode<3.5){ a=read*(.34+.3*found)*edge; c=mix(ice, rose, .35+.65*found); }
  else { float r=length(gl_PointCoord-.5)*2.; d=smoothstep(1.,.0,r); d=d*d*.55+smoothstep(.34,.16,r); float on=.25+.75*read; float hit=exp(-abs(vy-scan)*20.)*beam; a=d*(on+hit)*edge; c=mix(vec3(.72,.95,1.), vec3(1.,.55,.8), max(hit, .75*found)); }
  a*=smoothstep(-.15,.2,lid)*mix(.12,1.,gather*gather*gather);
  gl_FragColor = vec4(c*a, a*.85);
}`;
const PVERT = `
attribute vec2 p; uniform vec3 at; uniform vec2 half_; uniform float spin, asp, zoom, cell, drop; varying vec2 uv, q; varying float far;
void main(){ q=p; vec3 v=vec3(p.x*half_.x*cos(spin), p.y*half_.y, p.x*half_.x*sin(spin))+at; float w=4.6-v.z; far=v.z;
  uv=vec2((mod(cell,4.)+p.x*.5+.5)/4., (floor(cell/4.)+.5-p.y*.5)/2.);
  gl_Position=vec4(v.x*zoom/asp, (v.y+drop)*zoom, 1.8*w-8.4, w); }`;
const PFRAG = `
precision mediump float; uniform sampler2D t; uniform float shown, mine; varying vec2 uv, q; varying float far;
void main(){ vec2 e=abs(q); float side=max(smoothstep(.90,.93,e.x), smoothstep(.925,.95,e.y));
  vec3 c=texture2D(t,uv).rgb; float l=dot(c,vec3(.3,.59,.11));
  c=mix(mix(vec3(l)*vec3(.35,.62,1.)*.62, c, .12), c, mine);
  c=mix(c, mix(vec3(.42,.80,1.)*.8, vec3(1.,.36,.68), mine), side);
  float a=shown*mix(smoothstep(-1.7,1.2,far)*.8+.08, 1., mine);
  gl_FragColor=vec4(c*a,a); }`;

export interface FaceView { width: number; height: number; dpr: number; }
export interface Moment { /** Seconds since the start. */ time: number; /** Seconds into this round. */ into: number; /** 0 to 1 while the points fly together. */ gather: number; /** Where the pointer is, -1 to 1. */ x: number; y: number }
export interface FaceScene { draw: (m: Moment) => boolean; size: (v: FaceView) => void; end: () => void }

export const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const DROP = 0.1, ZOOM = 3.18;
/** Where the head looks and how far the reading is at a moment. Shared by both ways of drawing. */
export function poseOf(m: Moment, lx: number, ly: number) {
  const s = m.into, found = ease(FOUND - 0.35, FOUND + 0.25, s) * (1 - ease(GONE, GONE + 0.6, s)), lit = 1 - ease(GONE, GONE + 0.6, s);
  return {
    found, lit, scan: 1.06 - 2.1 * ease(0.35, 3.45, s), beam: ease(0.2, 0.5, s) * (1 - ease(3.4, 3.65, s)),
    yaw: Math.sin(m.time * 0.62 + 0.4) * 0.5 * (1 - found * 0.55) + lx * 0.45, pitch: 0.05 + Math.sin(m.time * 0.43) * 0.05 - ly * 0.22,
  };
}
/** The photos: round the head, and the three of this guest to the front once they are found. Farthest first. */
export function photosOf(m: Moment, found: number, lx: number) {
  return Array.from({ length: PHOTOS }, (_, i) => {
    const a = (i / PHOTOS) * 2 * Math.PI + m.time * 0.32, slot = SAME.indexOf(i), mine = slot < 0 ? 0 : ease(slot * 0.13, 0.75 + slot * 0.13, found * 1.05), dim = slot < 0 ? found : 0;
    const orbit = [Math.cos(a) * 1.16, -0.2 - Math.sin(a - 0.25) * 0.66, Math.sin(a) * 1.05 - 0.05], goal = [[-0.82, -0.66, 0.78], [0, -1.04, 1.0], [0.82, -0.66, 0.78]][Math.max(0, slot)];
    const float = Math.sin(m.time * 1.6 + slot * 2) * 0.02 * mine;
    return { i, mine, z: orbit[2] + (goal[2] - orbit[2]) * mine, x: orbit[0] + (goal[0] - orbit[0]) * mine + lx * 0.08 * mine, y: orbit[1] + (goal[1] - orbit[1]) * mine + float, spin: -Math.cos(a) * 0.85 * (1 - mine) + (slot - 1) * -0.32 * mine, big: 1 + 0.22 * mine, shown: ease(0.55, 1, m.gather) * (1 - dim) };
  }).sort((p, q) => p.z - q.z);
}

const breath = () => new Promise<void>((ok) => { setTimeout(ok, 0); });

/** Made piece by piece, with a breath between the pieces, so the page never stops answering while the head is built. */
export async function createFaceScene(canvas: HTMLCanvasElement, sheet: TexImageSource): Promise<FaceScene | null> {
  // Clear while empty, so the still picture under the canvas shows until there is something better.
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  // Without a graphics chip every frame would be worked out by the processor; faceFlat.ts does that with far less work.
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  if (info && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) return null;
  // The graphics chip translates the programs by itself; asking for the result too early would hold everything up.
  const later = gl.getExtension('KHR_parallel_shader_compile');
  const begin = (vs: string, fs: string) => {
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh); }
    gl.bindAttribLocation(pr, 0, 'p'); gl.bindAttribLocation(pr, 1, 'n');
    gl.linkProgram(pr);
    return pr;
  };
  const finish = async (pr: WebGLProgram) => {
    for (let i = 0; later && i < 200 && !gl.getProgramParameter(pr, later.COMPLETION_STATUS_KHR); i++) await new Promise((ok) => { setTimeout(ok, 16); });
    if (gl.isContextLost() || !gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    const at = new Map<string, WebGLUniformLocation | null>();
    return { pr, u: (name: string) => { if (!at.has(name)) at.set(name, gl.getUniformLocation(pr, name)); return at.get(name)!; } };
  };
  const first = begin(VERT, FRAG), second = begin(PVERT, PFRAG);
  await breath();
  const work = sculpt();
  let step = work.next();
  while (!step.done) { const from = performance.now(); while (!step.done && performance.now() - from < 6) step = work.next(); await breath(); }
  const face = step.value;
  const head = await finish(first), card = await finish(second);
  if (!head || !card) return null;
  await breath();
  const buffer = (data: Float32Array | Uint16Array, kind: number = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
  const skin = buffer(face.skin), solid = buffer(face.solid, gl.ELEMENT_ARRAY_BUFFER), grid = buffer(face.grid, gl.ELEMENT_ARRAY_BUFFER), loops = buffer(face.loops), marks = buffer(face.marks), net = buffer(face.net), quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, sheet);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  let W = 1, H = 1, dpr = 1, last: Moment | null = null, lx = 0, ly = 0;
  const use = (b: WebGLBuffer | null, lit: boolean) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.enableVertexAttribArray(0);
    if (lit) { gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); } else { gl.disableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
  };
  const paint = (m: Moment) => {
    const asp = W / H, zoom = ZOOM, { found, lit, scan, beam, yaw, pitch } = poseOf(m, lx, ly);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);

    gl.useProgram(head.pr);
    const f = (n: string, v: number) => gl.uniform1f(head.u(n), v);
    f('yaw', yaw); f('pitch', pitch); f('asp', asp); f('zoom', zoom); f('gather', m.gather); f('scan', scan); f('beam', beam); f('lit', lit * m.gather); f('found', found); f('time', m.time); f('drop', DROP); f('size', 1);
    const shift = (x: number, y: number) => gl.uniform2f(head.u('jig'), (x * 2 * dpr) / canvas.width, (y * 2 * dpr) / canvas.height);
    shift(0, 0);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (m.gather > 0.7) {
      f('mode', 0); use(skin, true);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, solid); gl.drawElements(gl.TRIANGLES, face.solid.length, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    // The photos: round the head, and the three of this guest to the front once they are found.
    gl.useProgram(card.pr); use(quad, false);
    const g = (n: string, v: number) => gl.uniform1f(card.u(n), v);
    g('asp', asp); g('zoom', zoom); g('drop', DROP);
    for (const c of photosOf(m, found, lx)) {
      if (c.shown < 0.06) continue; // one that can hardly be seen would still cut a hole in what is behind it
      g('cell', c.i); g('spin', c.spin); g('shown', c.shown); g('mine', c.mine);
      gl.uniform3f(card.u('at'), c.x, c.y, c.z); gl.uniform2f(card.u('half_'), 0.155 * c.big, 0.2 * c.big);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    gl.useProgram(head.pr);
    gl.depthMask(false);
    gl.blendFunc(gl.ONE, gl.ONE);
    // Every line is drawn once sharp and a few times faint round it, which is what makes it glow.
    const glow = (mode: number, main: number, halo: number, each: () => void) => {
      f('mode', mode);
      gl.blendColor(main, main, main, main); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE); shift(0, 0); each();
      gl.blendColor(halo, halo, halo, halo);
      for (const [x, y] of [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) { shift(x, y); each(); }
      shift(0, 0);
    };
    use(skin, true); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, grid);
    glow(1, 0.85, 0.16, () => gl.drawElements(gl.LINES, face.grid.length, gl.UNSIGNED_SHORT, 0));
    use(loops, true); glow(2, 0.95, 0.3, () => gl.drawArrays(gl.LINES, 0, face.loops.length / 6));
    use(net, true); glow(3, 0.9, 0.22, () => gl.drawArrays(gl.LINES, 0, face.net.length / 6));
    use(marks, true); gl.blendColor(1, 1, 1, 1); f('mode', 4); f('size', Math.min(W, H) * dpr * 0.052 * (1 + 0.35 * Math.sin(Math.min(1, found) * Math.PI)));
    gl.drawArrays(gl.POINTS, 0, face.marks.length / 6);
    gl.depthMask(true);
  };
  return {
    size(v) {
      W = v.width; H = v.height; dpr = v.dpr;
      const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
      if (canvas.width === cw && canvas.height === ch) return;
      canvas.width = cw; canvas.height = ch;
      if (last) paint(last);
    },
    draw(m) {
      last = m;
      lx += (m.x - lx) * 0.08; ly += (m.y - ly) * 0.08;
      paint(m);
      return !gl.isContextLost();
    },
    end() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
