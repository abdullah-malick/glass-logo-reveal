/**
 * The glass logo reveal for a web page: draws it on a square canvas over an
 * inline SVG logo, frame by frame, at device resolution.
 *
 * The timeline, the shader and every constant match `glass.html` at the root
 * of this repo, so tune the look there first, then copy the change here.
 * Times are frames of a 30 fps clip and lengths are pixels of a 966 px frame;
 * `U` scales them to the canvas, so nothing needs retuning per screen.
 *
 * This only draws. The page decides when, by calling `draw(frame)` with
 * frame = seconds * 30. See `web/README.md` for a full intro around it.
 */

/** The canvas's side in reference px: the glass at rest (542) plus its outline. */
export const BOX = 566;
/** The glass is fully gone by here and the flat logo is all that is left. */
export const LAST_FRAME = 39;

type Keys = [number, number][];

const KEYS: Record<string, Keys> = {
  // centre magnification of the logo seen through the glass
  M: [[3.5, 2.15], [5, 2.03], [6, 1.92], [7, 1.82], [8, 1.74], [9, 1.66], [10, 1.56], [11, 1.505],
      [12, 1.49], [13, 1.478], [14, 1.466], [15, 1.448], [16, 1.425], [17, 1.402], [18, 1.377],
      [19, 1.354], [20, 1.332], [21, 1.311], [22, 1.291], [23, 1.274], [24, 1.262], [25, 1.252],
      [26, 1.244], [27, 1.237], [28, 1.229], [29, 1.217], [30, 1.202], [31, 1.188], [32, 1.173],
      [33, 1.152], [34, 1.118], [35, 1.088], [36, 1.04], [37, 1.0], [40, 1.0]],
  blur: [[3.5, 16], [5, 12], [6, 8.5], [7, 3], [8, 1.2], [9, 0.4], [10, 0]], // content defocus, px
  fadeIn: [[3.5, 0], [4, 0.32], [5, 0.97], [6, 1]],
  fadeOut: [[33.2, 1], [34, 0.82], [35, 0.55], [36, 0.25], [37, 0]],
  frost: [[3.5, 1], [6, 1], [7, 0.95], [7.6, 0.5], [8, 0.18], [8.4, 0]], // early white rim
  ring: [[3.5, 0.68], [6, 0.68], [7, 0.5], [8, 0.36], [9.3, 0.2]], // its width, fraction of the bevel
  kedge: [[3.5, 0.45], [11, 0.45], [12, 0.35], [14, 0.15], [16, 0.04], [18, 0]], // young glass pulls harder at the edge
  shiftX: [[3.5, 14], [6, 14], [7, 5], [8, 0]], // the view drifts into place
  shiftY: [[3.5, -31], [6, -31], [7, -14], [8, 0]],
  shape: [[9, 2], [10, 4.0], [11, 4.45], [12, 4.8], [16, 4.85], [23, 5.1]], // superellipse exponent
  lca: [[3.5, 0.075], [6, 0.075], [7, 0.045], [8, 0.015], [9, 0]], // lens-wide colour split while blurred
};
const T_START = 3.5; // the glass appears
const H_FINAL = 271; // glass half-size at rest

/** Monotone cubic (Fritsch–Carlson), so keyframes never overshoot. */
function pchip(keys: Keys) {
  const n = keys.length;
  const x = keys.map((k) => k[0]);
  const y = keys.map((k) => k[1]);
  const d: number[] = [];
  const m = new Array<number>(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (f: number) => {
    if (f <= x[0]) return y[0];
    if (f >= x[n - 1]) return y[n - 1];
    let i = 0;
    while (f > x[i + 1]) i++;
    const h = x[i + 1] - x[i];
    const t = (f - x[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i]
      + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

const C = Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [k, pchip(v)]));

function stateAt(f: number) {
  const fx = C.fadeOut(f); // the glass effects dissolve; the content stays put
  let h = f < T_START ? 0 : H_FINAL - 141 * Math.exp(-0.23 * (f - T_START));
  h *= 1 - 0.03 * (1 - fx); // settles a touch smaller as it dissolves
  const frost = C.frost(f);
  return {
    h,
    n: C.shape(f), // 2 = circle, ~5 = squircle
    zone: 0.28 * h, // width of the refracting rim
    crease: 0.215 * h, // where the flat top meets the bevel
    kmax: 0.56 * (1 - 0.85 * frost), // inward pull, fraction of the radius
    kedge: C.kedge(f) * (1 - 0.85 * frost),
    shift: [C.shiftX(f), C.shiftY(f)],
    M: C.M(f),
    blur: C.blur(f),
    opacity: f < T_START || f >= 38 ? 0 : C.fadeIn(f),
    fx,
    frost,
    ring: C.ring(f),
    lca: C.lca(f),
    base: f >= 30 ? 1 : 0,
  };
}

const VS = `#version 300 es
in vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2  uRes;
uniform vec2  uCenter;
uniform float uU;          // device px per reference px
uniform float uH, uN, uZone, uCrease, uKmax, uKedge, uM, uBlur, uOpacity, uFx, uFrost, uRing, uBase, uLca;
uniform vec2  uShift;      // early drift of the view through the lens, device px at 1x
uniform int   uSS;
uniform vec3  uBg, uInk;
uniform vec4  uLogo;       // logo texture rect in device px: centre.xy, half-size.zw
uniform float uTexPx;      // texture px per device px at 1x
uniform sampler2D uTex;
out vec4 outColor;

const float PROFILE = 0.6;    // rim refraction falloff, fitted to the reference
const float DISP = 0.08;      // spread of the refraction across the spectrum (doubles while the glass is young)
const float SOFT = 0.032;     // refracted content softens with the pull
const int   NS = 7;           // spectral samples

float logoA(vec2 p, float lod) {
  vec2 uv = (p - uLogo.xy) / (2.0 * uLogo.zw) + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
  return textureLod(uTex, uv, lod).a;
}

// Logo coverage seen through the lens at device px p, softened by blur (device px).
// m scales the magnification per wavelength (lateral chromatic aberration).
float lens(vec2 p, float blur, float m) {
  vec2 c = uCenter + (p - uCenter) / (uM * m) + uShift;
  float r = blur / uM;
  if (r < 0.35) return logoA(c, max(0.0, log2(uTexPx / (uM * m * float(uSS)))));
  float lod = max(0.0, log2(r * uTexPx * 0.7));
  float o = r * 0.75;
  return 0.25 * (logoA(c + vec2(o, 0.3 * o), lod) + logoA(c - vec2(o, 0.3 * o), lod)
               + logoA(c + vec2(-0.3 * o, o), lod) + logoA(c - vec2(-0.3 * o, o), lod));
}

vec3 shade(vec2 p) {
  // superellipse |x|^n + |y|^n = 1: approximate signed distance and outward normal
  vec2 lp = p - uCenter;
  vec2 a = max(abs(lp) / uH, vec2(1e-5));
  float rho = pow(pow(a.x, uN) + pow(a.y, uN), 1.0 / uN);
  vec2 g = pow(rho, 1.0 - uN) * pow(a, vec2(uN - 1.0)) * sign(lp) / uH;
  float gl = max(length(g), 1e-6);
  float d = -(rho - 1.0) / gl;                      // depth inside the glass, px
  vec2 n = g / gl;
  float U = uU;

  vec3 base = mix(uBg, uInk, logoA(p, max(0.0, log2(uTexPx / float(uSS)))) * uBase);

  vec2 L = normalize(vec2(1.0, 1.0));               // bottom-right rim catches the light
  float facing = dot(n, L);

  float outline = exp(-pow((d + 2.5 * U) / (1.6 * U), 2.0));
  base *= 1.0 - 0.045 * outline * uOpacity * uFx * (0.4 + 0.6 * max(-facing, 0.0));

  if (uOpacity <= 0.0 || d < -1.5) return base;

  // rim refraction: inside the zone the glass pulls the view towards the centre,
  // hardest at the edge, with the spectrum spread across the pull
  float uz = d / uZone;
  float s1 = 1.0 - clamp(uz, 0.0, 1.0);
  float k = uz < 1.0 ? (uKmax * pow(s1, PROFILE) + uKedge * s1 * s1 * s1) * uFx : 0.0;
  float D = k * length(lp);                         // pull in px
  vec3 cov;
  if (D < 0.5) {
    cov = uLca > 0.001
      ? vec3(lens(p, uBlur, 1.0 - 0.4 * uLca), lens(p, uBlur, 1.0), lens(p, uBlur, 1.0 + 0.4 * uLca))
      : vec3(lens(p, uBlur, 1.0));
  } else {
    float blur = sqrt(uBlur * uBlur + pow(SOFT * D, 2.0));
    vec3 acc = vec3(0.0), ws = vec3(0.0);
    for (int i = 0; i < NS; i++) {
      float t = (float(i) + 0.5) / float(NS);       // 0 red end .. 1 violet end
      float kk = D * (1.0 + DISP * (1.0 + 2.0 * uKedge / 0.45) * (t - 0.5) * 2.4);
      vec3 w = vec3(exp(-pow((t - 0.12) / 0.2, 2.0)), exp(-pow((t - 0.48) / 0.2, 2.0)), exp(-pow((t - 0.86) / 0.2, 2.0)));
      acc += w * lens(p - normalize(lp) * kk, blur, 1.0 + uLca * (t - 0.5) * 0.8);
      ws += w;
    }
    cov = acc / ws;
  }
  vec3 col = mix(uBg, uInk, cov);
  col *= mix(vec3(1.0), vec3(0.99, 1.0, 1.018), uFx);   // faint cool body tint

  float uc = d / uCrease;                            // 0 at the edge, 1 at the crease
  float inRim = smoothstep(-0.5, 0.5, d) * (1.0 - smoothstep(uCrease - 0.5, uCrease + 0.5, d));

  // early frosted rim: a thick white ring that thins and cools to cyan as it clears
  float ring = 1.0 - smoothstep(uRing * 0.72, uRing * 1.12, uc);
  vec3 frostCol = mix(vec3(0.86, 0.99, 1.0), vec3(0.995, 0.997, 1.0), smoothstep(0.35, 0.8, uRing));
  col = mix(col, frostCol, uFrost * ring * smoothstep(-0.5, 0.5, d));

  // cyan-white glow in the bottom-right corner of the rim
  float across = exp(-pow((uc - 0.36) / 0.34, 2.0));
  float glow = across * pow(max(facing, 0.0), 8.0) * inRim;
  col = mix(col, vec3(0.9, 1.0, 1.0), glow * 0.95 * uFx);

  // highlight on the outer edge, screened, one width per channel: blue reaches
  // deepest, so over a dark smear it reads as a violet fringe
  vec3 rimW = vec3(4.1, 3.4, 5.8) * U;
  vec3 rim = exp(-(d * d) / (rimW * rimW)) * vec3(0.92, 0.95, 1.0);
  col = 1.0 - (1.0 - col) * (1.0 - rim * smoothstep(-0.5, 0.5, d) * uFx);

  // crease where the flat top meets the bevel: light just outside, shade just inside
  float hi = exp(-pow((d - (uCrease - 2.0 * U)) / (1.3 * U), 2.0));
  float lo = exp(-pow((d - (uCrease + 2.2 * U)) / (1.8 * U), 2.0));
  col += (vec3(0.1) * hi - vec3(0.07) * lo) * uFx;

  float cover = clamp(d + 0.5, 0.0, 1.0) * uOpacity;
  return mix(base, clamp(col, 0.0, 1.0), cover);
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec3 acc = vec3(0.0);
  for (int j = 0; j < 2; j++) {
    if (j >= uSS) break;
    for (int i = 0; i < 2; i++) {
      if (i >= uSS) break;
      vec2 o = (vec2(float(i), float(j)) + 0.5) / float(uSS) - 0.5;
      acc += shade(frag + o);
    }
  }
  outColor = vec4(acc / float(uSS * uSS), 1.0);
}`;

/** `#ebf3ff` or `rgb(235, 243, 255)` → [0.92, 0.95, 1]. */
function rgb(css: string): [number, number, number] {
  const hex = css.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    const v = parseInt(full, 16);
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  }
  const [r, g, b] = (css.match(/[\d.]+/g) ?? ['0', '0', '0']).map(Number);
  return [r / 255, g / 255, b / 255];
}

export interface Glass {
  /** Draws frame `f` of the 30 fps original. */
  draw(f: number): void;
  /** Gives the GPU context back. */
  dispose(): void;
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/**
 * Sets the glass up on `canvas`, taking the logo from the inline `svg` (its
 * paths, viewBox and fill) so there is one copy of it, and the field colour from
 * `bg`. Resolves once the shader is built and the GPU has caught up, or null
 * if there is no WebGL2, the renderer is a CPU one, or `inTime()` says it is too
 * late. Never blocks the main thread waiting for the GPU: when it is not ready
 * in time it gives up, so the page can show the plain logo instead.
 *
 * `bg` takes `#rrggbb` or a computed `rgb(…)` colour. The logo must be inline,
 * with a viewBox and `<path>` shapes; its first path's fill is the ink.
 */
export async function createGlass(
  canvas: HTMLCanvasElement,
  svg: SVGSVGElement,
  bg: string,
  inTime: () => boolean = () => true,
): Promise<Glass | null> {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
  });
  if (!gl) return null;
  const lose = () => gl.getExtension('WEBGL_lose_context')?.loseContext();

  // A CPU rasteriser takes seconds over each frame of this shader, and holds
  // up the compositor (and the reader's input) while it does. Chromium and
  // Safari mask RENDERER and need the debug extension; Firefox answers directly
  // and warns if asked for the extension.
  let renderer = String(gl.getParameter(gl.RENDERER));
  if (/webkit/i.test(renderer)) {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (info) renderer = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  }
  if (/swiftshader|llvmpipe|softpipe|software|basic render|warp/i.test(renderer)) return lose(), null;

  // A device-pixel canvas, capped at 2x; below 1.5x the shader supersamples.
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.max(2, Math.round(canvas.getBoundingClientRect().width * dpr));
  canvas.width = canvas.height = W;
  const U = W / BOX;
  const ss = dpr < 1.5 ? 2 : 1;

  // Compile off the main thread where the browser can: asking for the status
  // straight away would wait for the compiler.
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const shader = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  };
  const vs = shader(gl.VERTEX_SHADER, VS);
  const fs = shader(gl.FRAGMENT_SHADER, FS);
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  while (parallel && !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) {
    if (!inTime()) return lose(), null;
    await nextFrame();
  }
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog);
    lose();
    throw new Error(log ?? 'glass shader');
  }
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const loc: Record<string, WebGLUniformLocation | null> = {};
  const u = (name: string) => (loc[name] ??= gl.getUniformLocation(prog, name));

  // The logo as a coverage mask, with room round it. Rasterised at about twice
  // its size at rest, so the 2x magnification at the start is still sharp and
  // the mipmaps filter it at 1x.
  const { width: vw, height: vh } = svg.viewBox.baseVal;
  const paths = [...svg.querySelectorAll('path')];
  const logoW = 300 * U; // device px at rest
  const scale = Math.min(2.2 * logoW, 3200) / vw; // texture px per viewBox unit
  const pad = 0.1;
  const mask = document.createElement('canvas');
  mask.width = Math.ceil(vw * scale * (1 + 2 * pad));
  mask.height = Math.ceil(vh * scale + vw * scale * 2 * pad);
  const g = mask.getContext('2d')!;
  g.translate(vw * scale * pad, vw * scale * pad);
  g.scale(scale, scale);
  g.fillStyle = '#fff';
  for (const p of paths) g.fill(new Path2D(p.getAttribute('d') ?? ''));

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const k = logoW / vw; // device px per viewBox unit
  const c = W / 2;
  gl.viewport(0, 0, W, W);
  gl.uniform2f(u('uRes'), W, W);
  gl.uniform2f(u('uCenter'), c, c);
  gl.uniform1f(u('uU'), U);
  gl.uniform3fv(u('uBg'), rgb(bg));
  gl.uniform3fv(u('uInk'), rgb(getComputedStyle(paths[0] ?? svg).fill));
  gl.uniform4f(u('uLogo'), c, c, (mask.width / scale) * k / 2, (mask.height / scale) * k / 2);
  gl.uniform1f(u('uTexPx'), scale / k);
  gl.uniform1i(u('uTex'), 0);

  const draw = (frame: number) => {
    const s = stateAt(Math.min(Math.max(frame, 0), LAST_FRAME));
    gl.uniform1f(u('uH'), s.h * U);
    gl.uniform1f(u('uN'), s.n);
    gl.uniform1f(u('uZone'), Math.max(s.zone * U, 1e-3));
    gl.uniform1f(u('uCrease'), Math.max(s.crease * U, 1e-3));
    gl.uniform1f(u('uKmax'), s.kmax);
    gl.uniform1f(u('uKedge'), s.kedge);
    gl.uniform2f(u('uShift'), s.shift[0] * U, s.shift[1] * U);
    gl.uniform1f(u('uM'), s.M);
    gl.uniform1f(u('uBlur'), s.blur * U);
    gl.uniform1f(u('uOpacity'), s.opacity);
    gl.uniform1f(u('uFx'), s.fx);
    gl.uniform1f(u('uFrost'), s.frost);
    gl.uniform1f(u('uRing'), s.ring);
    gl.uniform1f(u('uLca'), s.lca);
    gl.uniform1f(u('uBase'), s.base);
    gl.uniform1i(u('uSS'), s.blur > 2 ? 1 : ss);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // Warm up before the clock starts: the first draw is where some drivers
  // finish compiling, and paying for it mid-reveal skips the opening frames.
  // Scissored to 16 pixels, so it costs the compile and not a frame. The empty
  // frame drawn after it is what shows. A fence says when the GPU is through,
  // polled once a frame rather than waited on.
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, 4, 4);
  draw(12);
  gl.disable(gl.SCISSOR_TEST);
  draw(0);
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  while (fence && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
    if (!inTime()) return gl.deleteSync(fence), lose(), null;
    await nextFrame();
  }
  if (fence) gl.deleteSync(fence);
  if (!inTime()) return lose(), null;

  return { draw, dispose: lose };
}
