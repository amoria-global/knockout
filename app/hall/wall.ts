/**
 * The wall of the hall: raised diamonds one inside the other, as in imigongo, the relief art of Rwanda. Nothing is downloaded for it. A small
 * program works out how high the wall is at each point and how the light falls on it, and it only draws while the light moves.
 */
const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG = `precision highp float;
uniform vec2 res;uniform vec2 lamp;uniform float unit;uniform float day;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float grain(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float high(vec2 p){
  p/=unit;
  p.x+=.012*sin(p.y*5.3);p.y+=.012*sin(p.x*4.1);
  float col=floor(p.x);
  vec2 q=fract(vec2(p.x,p.y*.64+.5*mod(col,2.)))-.5;
  float d=(abs(q.x)+abs(q.y))*7.;
  float r=abs(fract(d)-.5)*2.;
  return smoothstep(.08,.72,r)+.05*grain(p*46.);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
  float e=1.1,h=high(p);
  vec3 n=normalize(vec3((h-high(p+vec2(e,0.)))*3.1,(h-high(p+vec2(0.,e)))*3.1,1.));
  float size=max(res.x,res.y);
  vec3 to=vec3(lamp-p,size*.13);
  float far=length(to.xy)/size;
  vec3 l=normalize(to);
  float lit=max(dot(n,l),0.);
  float shine=pow(max(dot(n,normalize(l+vec3(0.,0.,1.))),0.),26.);
  float fall=1./(1.+far*far*13.);
  float side=max(dot(n,normalize(vec3(-.75,.5,.42))),0.);
  vec3 night=vec3(.046,.066,.112)*(.35+.5*h)+vec3(1.,.9,.78)*(lit*.27+shine*.17)*fall*(.45+.55*h)+vec3(.55,.05,.34)*side*.045;
  vec3 white=vec3(.93,.94,.955)*(.72+.12*h)+vec3(1.,.985,.95)*(lit*.36*fall)-vec3(.13,.11,.08)*(1.-lit)*fall;
  gl_FragColor=vec4(mix(night,white,day)+(hash(p)-.5)*.012,1.);
}`;

export interface Wall { /** Where the light is, in the pixels of the page, from the corner of the wall. */ light(x: number, y: number): void; size(): void; day(on: boolean): void }

/** Null when the browser cannot do it. The picture behind the canvas stays then. */
export function buildWall(canvas: HTMLCanvasElement, day: boolean): Wall | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const part = (kind: number, src: string) => { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const v = part(gl.VERTEX_SHADER, VERT), f = part(gl.FRAGMENT_SHADER, FRAG), prog = gl.createProgram();
  if (!v || !f || !prog) return null;
  gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const at = (n: string) => gl.getUniformLocation(prog, n), res = at('res'), lamp = at('lamp'), unit = at('unit'), sun = at('day');
  let k = 1, x = 0, y = 0;
  const draw = () => { gl.uniform2f(lamp, x * k, y * k); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    // Never more than about a million points: a common phone draws that without getting warm.
    k = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1_100_000 / Math.max(1, w * h)));
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(res, canvas.width, canvas.height);
    gl.uniform1f(unit, (w < 700 ? 118 : 178) * k); draw();
  };
  gl.uniform1f(sun, day ? 1 : 0);
  return {
    light(nx, ny) { x = nx; y = ny; draw(); }, size,
    day(on) { gl.uniform1f(sun, on ? 1 : 0); draw(); },
  };
}
