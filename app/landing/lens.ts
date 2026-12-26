/**
 * The hero lens. One full-screen quad: near the focus point the picture is sharp and in full colour, away from it the picture melts
 * into soft discs of light, pale enough for navy text. Blur comes from the texture's own smaller copies, so it costs twelve reads.
 */
const VERT = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p*.5+.5; v.y=1.-v.y; gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D t; uniform vec2 res, focus, scale, off; uniform float radius, open; uniform vec4 haze;
void main(){
  float d = distance(v*res, focus);
  float s = 1. - (1. - smoothstep(radius*.86, radius*1.75, d)) * open;
  vec2 uv = v*scale + off;
  vec3 c = vec3(0.); float w = 0.;
  float spread = s * res.y * .034;
  for (int i=0;i<14;i++){
    float a = float(i)*2.399963, r = sqrt((float(i)+.5)/14.)*spread;
    vec3 k = textureLod(t, uv + vec2(cos(a),sin(a))*r/res*scale, s*4.1).rgb;
    float l = dot(k, vec3(.3,.59,.11));
    float g = 1. + pow(l, 5.)*5.*s;
    c += k*g; w += g;
  }
  c /= w;
  float l = dot(c, vec3(.3,.59,.11));
  c = mix(c, mix(vec3(l), c, .82), s);
  c = mix(c, haze.rgb, haze.a*s);
  o = vec4(c, 1.);
}`;

export interface Lens {
  /** False when there was nothing to draw yet. */
  draw: (source: HTMLVideoElement | HTMLImageElement, fresh: boolean, focus: { x: number; y: number; r: number; open: number }) => boolean;
  /** Whether what was just drawn is a picture. Some graphics chips hand over black before, or instead of, the first frame. */
  real: () => boolean;
  /** What the soft part melts into: pale by day, night blue in the dark theme. */
  tone: (dark: boolean) => void;
  size: (w: number, h: number) => void;
  end: () => void;
  /** Painted by the processor: thirty pictures a second are enough. */
  slow?: boolean;
}

/** Null when this device has no real graphics chip or no WebGL 2; lensFlat.ts then does the same by hand. */
export function createLens(canvas: HTMLCanvasElement): Lens | null {
  // Transparent until something is drawn: an empty canvas shows the still picture under it, never black.
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  if (info && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const film = gl.createTexture(), probe = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, film);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const U = { res: u('res'), focus: u('focus'), scale: u('scale'), off: u('off'), radius: u('radius'), open: u('open'), haze: u('haze') };
  let W = 1, H = 1, last: { sw: number; sh: number; f: { x: number; y: number; r: number; open: number } } | null = null;
  const paint = () => {
    if (!last) return;
    const { sw, sh, f } = last, c = cover(W, H, sw, sh);
    gl.uniform2f(U.res, W, H);
    gl.uniform2f(U.focus, f.x, f.y);
    gl.uniform2f(U.scale, W / c.w, H / c.h);
    gl.uniform2f(U.off, -c.x / c.w, -c.y / c.h);
    gl.uniform1f(U.radius, f.r);
    gl.uniform1f(U.open, f.open);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const tone = (dark: boolean) => { if (dark) gl.uniform4f(U.haze, 0.03, 0.05, 0.1, 0.5); else gl.uniform4f(U.haze, 0.92, 0.935, 0.96, 0.22); };
  tone(false);
  return {
    tone,
    size(w, h) {
      W = w; H = h;
      const dpr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.25 : 1.5);
      const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (canvas.width === cw && canvas.height === ch) return;
      canvas.width = cw;
      canvas.height = ch;
      gl.viewport(0, 0, cw, ch);
      // A new size empties the canvas, so the last picture goes back on it at once, before anybody can see the gap.
      paint();
    },
    draw(source, fresh, f) {
      const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
      const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
      if (!sw || !sh || (!fresh && !last)) return false;
      if (fresh) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      last = { sw, sh, f };
      paint();
      return !gl.isContextLost();
    },
    real() {
      if (!last) return false;
      // The film's own small copy, about forty dots wide, before any haze is laid over it.
      const level = Math.max(0, Math.floor(Math.log2(last.sw / 40))), w = Math.max(1, last.sw >> level), h = Math.max(1, last.sh >> level), dots = new Uint8Array(w * h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, probe);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, film, level);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, dots);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      let light = 0;
      for (let i = 0; i < dots.length; i += 4) light += Math.max(dots[i], dots[i + 1], dots[i + 2]);
      return light / (w * h) > 24;
    },
    end() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

/** Where a picture lands when it covers a box, the same as object-fit: cover with object-position: 50% 0. Faces are in the upper part, so nothing is cut off above them. */
export function cover(W: number, H: number, sw: number, sh: number) {
  const k = Math.max(W / sw, H / sh);
  const w = sw * k, h = sh * k;
  return { w, h, x: (W - w) * 0.5, y: 0 };
}
