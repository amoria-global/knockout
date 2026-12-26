/**
 * The map's geometry and its light. Land and Rwanda are points drawn by a small WebGL program that can bend the flat map into a globe;
 * the lines, nodes and pulses are drawn over it on a second canvas. Both use the same projection, written twice: here and in the shader.
 */
export interface Place { id: string; lon: number; lat: number }
/** Large cities, only to show how far a stream reaches. Nothing on the page says we have people or viewers there. */
export const CITIES: Place[] = [
  { id: 'Brussels', lon: 4.35, lat: 50.85 }, { id: 'Paris', lon: 2.35, lat: 48.86 }, { id: 'London', lon: -0.13, lat: 51.51 }, { id: 'New York', lon: -74, lat: 40.71 },
  { id: 'Toronto', lon: -79.38, lat: 43.65 }, { id: 'Dubai', lon: 55.27, lat: 25.2 }, { id: 'Nairobi', lon: 36.82, lat: -1.29 }, { id: 'Johannesburg', lon: 28.05, lat: -26.2 },
  { id: 'Lagos', lon: 3.38, lat: 6.52 }, { id: 'Dakar', lon: -17.45, lat: 14.69 }, { id: 'São Paulo', lon: -46.63, lat: -23.55 }, { id: 'Beijing', lon: 116.4, lat: 39.9 },
  { id: 'Mumbai', lon: 72.88, lat: 19.08 }, { id: 'Sydney', lon: 151.2, lat: -33.87 }, { id: 'Stockholm', lon: 18.07, lat: 59.33 }, { id: 'Los Angeles', lon: -118.24, lat: 34.05 },
];
export const KIGALI: Place = { id: 'Kigali', lon: 30.0619, lat: -1.9441 };
export const TOWNS: Record<string, [number, number]> = {
  Kigali: [30.0619, -1.9441], Gicumbi: [30.0672, -1.5763], Huye: [29.7394, -2.5967], Muhanga: [29.7567, -2.0845], Musanze: [29.635, -1.4998], Rubavu: [29.2564, -1.6792], Rwamagana: [30.4347, -1.9487],
};
const RAD = Math.PI / 180;

/** Longitude and latitude in degrees to the flat plate, in radians. */
export function flat(lon: number, lat: number): [number, number] {
  const p = lat * RAD;
  return [lon * RAD * (0.62 + 0.38 * Math.cos(p)), -p * 1.08];
}

/** Rows of land points, packed as "lat:lon,step,step" in tenths of a degree, then Rwanda's own points. */
export function unpack(data: { s: string; rw: number[] }): Float32Array {
  const out: number[] = [];
  for (const row of data.s.split(';')) {
    const [lat, lons] = row.split(':');
    let lon = 0;
    lons.split(',').forEach((v, i) => { lon = i ? lon + parseInt(v, 36) : parseInt(v, 36); out.push((lon / 10) * RAD, (Number(lat) / 10) * RAD, Math.random(), 0); });
  }
  for (let i = 0; i < data.rw.length; i += 2) out.push(data.rw[i] * RAD, data.rw[i + 1] * RAD, Math.random(), 1);
  return new Float32Array(out);
}

const VERT = `
attribute vec4 a; uniform vec2 res, cam, mid; uniform float k, bend, time, dpr, near, turn; varying float vA; varying float vT;
void main(){
  float lon=a.x, lat=a.y;
  vec2 f = vec2(lon*(.62+.38*cos(lat)), -lat*1.08);
  float l = lon - turn; float tilt=-.12;
  vec3 g = vec3(cos(lat)*sin(l), -(sin(lat)*cos(tilt)-cos(lat)*cos(l)*sin(tilt)), sin(lat)*sin(tilt)+cos(lat)*cos(l)*cos(tilt));
  vec2 p = mix((f-cam)*k, g.xy*min(res.x,res.y)*.44, bend) + mid;
  float back = mix(1., smoothstep(-.12,.35,g.z), bend);
  float tw = .62 + .38*sin(time*(.5+a.z*1.7)+a.z*40.);
  float world = 1.-a.w;
  float size = mix(clamp(k*.0125,2.1,4.), clamp(k*.00037,2.1,5.6), a.w);
  vA = back * mix(.8+.2*tw, .75+.25*tw, a.w) * mix(1.-near*.85, near, a.w);
  vT = a.z;
  gl_Position = vec4(p.x/res.x*2.-1., 1.-p.y/res.y*2., 0., 1.);
  gl_PointSize = size*dpr*(world>.5 ? mix(1.,.8+.5*back,bend) : 1.);
}`;
const FRAG = `
precision mediump float; varying float vA; varying float vT;
void main(){ float d=length(gl_PointCoord-.5); float s=smoothstep(.5,.36,d); vec3 c=mix(vec3(.66,.83,1.),vec3(1.),smoothstep(.35,1.,vT)); gl_FragColor=vec4(c*vA*s,vA*s); }`;

export interface View { W: number; H: number; cx: number; cy: number; k: number; mx: number; my: number; bend: number; turn: number; near: number }
export interface Points { draw: (v: View, time: number, dpr: number) => void; end: () => void }

export function createPoints(canvas: HTMLCanvasElement, data: Float32Array): Points | null {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl || gl.isContextLost()) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const U = { res: u('res'), cam: u('cam'), mid: u('mid'), k: u('k'), bend: u('bend'), time: u('time'), dpr: u('dpr'), near: u('near'), turn: u('turn') };
  return {
    draw(v, time, dpr) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.res, v.W, v.H); gl.uniform2f(U.cam, v.cx, v.cy); gl.uniform2f(U.mid, v.mx, v.my);
      gl.uniform1f(U.k, v.k); gl.uniform1f(U.bend, v.bend); gl.uniform1f(U.time, time); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.near, v.near); gl.uniform1f(U.turn, v.turn);
      gl.drawArrays(gl.POINTS, 0, data.length / 4);
    },
    // The canvas may be used again, so its context is emptied, not destroyed.
    end() { gl.deleteProgram(prog); gl.deleteBuffer(buf); },
  };
}
/** The same land without the graphics chip: small dots on an ordinary canvas. Once the map lies still, one finished picture of it is used. */
export function createDots(data: Float32Array): (g: CanvasRenderingContext2D, v: View, time: number, dpr: number) => void {
  const n = data.length / 4, still = document.createElement('canvas'), COLORS = ['#a8d4ff', '#c4e2ff', '#e2f0ff', '#ffffff'], DEEP = 4;
  const fx = new Float32Array(n), fy = new Float32Array(n);
  for (let i = 0; i < n; i++) { const lon = data[i * 4], lat = data[i * 4 + 1]; fx[i] = lon * (0.62 + 0.38 * Math.cos(lat)); fy[i] = -lat * 1.08; }
  const order = [...Array(n).keys()].sort((p, q) => data[p * 4 + 2] - data[q * 4 + 2]);
  let kept = '';
  const dots = (g: CanvasRenderingContext2D, v: View, round: boolean) => {
    const ball = Math.min(v.W, v.H) * 0.44, ct = Math.cos(-0.12), st = Math.sin(-0.12), world = Math.min(4, Math.max(2.1, v.k * 0.0125)), own = Math.min(5.6, Math.max(2.1, v.k * 0.00037));
    // By colour and by depth, so the brush only changes a few times.
    const paths = Array.from({ length: COLORS.length * (DEEP + 1) * 2 }, () => new Path2D());
    order.forEach((i, at) => {
      const lon = data[i * 4], lat = data[i * 4 + 1], home = data[i * 4 + 3] > 0.5;
      let x = (fx[i] - v.cx) * v.k, y = (fy[i] - v.cy) * v.k, back = 1;
      if (v.bend > 0) {
        const l = lon - v.turn, cl = Math.cos(lat), sl = Math.sin(lat), depth = sl * st + cl * Math.cos(l) * ct, e = Math.min(1, Math.max(0, (depth + 0.12) / 0.47));
        x += (cl * Math.sin(l) * ball - x) * v.bend; y += (-(sl * ct - cl * Math.cos(l) * st) * ball - y) * v.bend;
        back = 1 - v.bend + e * e * (3 - 2 * e) * v.bend;
      }
      x += v.mx; y += v.my;
      const deep = Math.round(back * DEEP);
      if (!deep || x < -4 || y < -4 || x > v.W + 4 || y > v.H + 4) return;
      const size = (home ? own : world) * 0.84, p = paths[(home ? COLORS.length * (DEEP + 1) : 0) + Math.floor((at / n) * COLORS.length) * (DEEP + 1) + deep];
      if (round) { p.moveTo(x + size / 2, y); p.arc(x, y, size / 2, 0, 7); } else p.rect(x - size / 2, y - size / 2, size * 0.9, size * 0.9);
    });
    paths.forEach((p, i) => {
      const home = i >= COLORS.length * (DEEP + 1), c = Math.floor(i / (DEEP + 1)) % COLORS.length, deep = i % (DEEP + 1);
      const alpha = (deep / DEEP) * (0.72 + c * 0.08) * (home ? v.near : 1 - v.near * 0.85);
      if (!deep || alpha < 0.02) return;
      g.globalAlpha = alpha; g.fillStyle = COLORS[c]; g.fill(p);
    });
    g.globalAlpha = 1;
  };
  let before = '';
  return (g, v, _time, dpr) => {
    const now = [v.W, v.H, v.k.toFixed(2), v.cx.toFixed(4), v.cy.toFixed(4), v.mx.toFixed(1), v.my.toFixed(1), v.bend.toFixed(4), v.bend ? v.turn.toFixed(3) : 0, v.near.toFixed(3), dpr].join();
    if (now !== kept && now !== before) { before = now; dots(g, v, false); return; }
    if (now !== kept) {
      still.width = Math.round(v.W * dpr); still.height = Math.round(v.H * dpr);
      const s = still.getContext('2d', { willReadFrequently: true });
      if (!s) { dots(g, v, true); return; }
      s.setTransform(dpr, 0, 0, dpr, 0, 0); dots(s, v, true); kept = now;
    }
    g.globalAlpha = 1; g.drawImage(still, 0, 0, v.W, v.H);
  };
}
export const toScreen = (v: View, lon: number, lat: number): [number, number] => {
  const [x, y] = flat(lon, lat);
  return [(x - v.cx) * v.k + v.mx, (y - v.cy) * v.k + v.my];
};
