/**
 * The receiver. Takes the studio camera's picture (a small canvas, about the
 * real detail of a 1968 broadcast) and shows it the way a colour set of the day
 * did, by simulating the signal rather than filtering an image:
 *
 * 1. Encode to YIQ, the broadcast colour space. Luma keeps its detail; the I
 *    and Q colour channels are band-limited as they were on air, I to about a
 *    third, Q to about a tenth, so colour smears sideways past sharp outlines.
 *    The colour also arrives a touch late, as it did.
 * 2. The set's "peaking" circuit sharpens luma, leaving the faint bright halos
 *    beside dark edges that every old picture had.
 * 3. Fine detail near the colour carrier's frequency crawls with rainbow
 *    cross-colour.
 * 4. Multipath ghosts, timebase wobble, a vertical roll and snow, when the
 *    signal falters.
 * 5. Phosphor persistence: each frame is laid over the fading glow of the last,
 *    so anything moving leaves a short trail, green longest, blue shortest.
 * 6. Halation from a blurred copy, curved glass, focus falling off toward the
 *    corners, a grey faceplate lifting the blacks, and a warm P22 grade.
 *
 * It runs at the broadcast's own resolution and at 30 frames a second, and only
 * while something is changing. Without WebGL, a plainer version runs in 2D.
 */

export const SIGNAL_W = 512;
export const SIGNAL_H = 384;

export interface SignalState {
  /** Seconds, for the moving parts of the signal. */
  time: number;
  /** Multipath ghost strength, 0 to about 0.4. */
  ghost: number;
  /** Timebase wobble, in signal pixels. */
  wobble: number;
  /** Vertical roll, as a fraction of the frame. */
  roll: number;
  /** Snow, 0 to 1. */
  snow: number;
  saturation: number;
  /** Tint, in radians. */
  hue: number;
  brightness: number;
  /** 0 is black, 1 the full picture: for the tube warming up and switching off. */
  power: number;
}

export const STEADY: SignalState = { time: 0, ghost: 0.05, wobble: 0, roll: 0, snow: 0, saturation: 1, hue: 0, brightness: 1, power: 1 };

const VERTEX = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

/** Pass 1: the signal itself, at broadcast resolution, with phosphor persistence. */
const SIGNAL = `
precision highp float;
uniform sampler2D u_cam;
uniform sampler2D u_prev;
uniform vec2 u_res;
uniform float u_time;
uniform float u_ghost;
uniform float u_wobble;
uniform float u_roll;
uniform float u_snow;
uniform float u_sat;
uniform float u_hue;
uniform float u_frame;
varying vec2 v_uv;

vec3 toYIQ(vec3 c) {
  return vec3(dot(c, vec3(0.299, 0.587, 0.114)), dot(c, vec3(0.596, -0.274, -0.322)), dot(c, vec3(0.211, -0.523, 0.312)));
}
vec3 toRGB(vec3 y) {
  return vec3(y.x + 0.956 * y.y + 0.621 * y.z, y.x - 0.272 * y.y - 0.647 * y.z, y.x - 1.106 * y.y + 1.703 * y.z);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 uv = v_uv;
  uv.y = fract(uv.y + u_roll);
  float line = floor(uv.y * u_res.y);
  // Timebase wobble: each line lands a little off, smoothly, never in steps.
  float w = sin(line * 0.045 + u_time * 2.7) * 0.6 + sin(line * 0.011 - u_time * 1.3) * 0.8;
  uv.x += w * u_wobble / u_res.x;
  float px = 1.0 / u_res.x;

  float Y = 0.0;
  vec2 IQ = vec2(0.0);
  float sumI = 0.0;
  float sumQ = 0.0;
  float centre = 0.0;
  float ring = 0.0;
  for (int i = -9; i <= 9; i++) {
    float f = float(i);
    // Colour comes in about a pixel and a half behind the brightness.
    vec3 s = toYIQ(texture2D(u_cam, uv + vec2((f - 2.0) * px, 0.0)).rgb);
    float wi = exp(-f * f / 14.0);
    float wq = exp(-f * f / 44.0);
    IQ += vec2(s.y * wi, s.z * wq);
    sumI += wi;
    sumQ += wq;
  }
  for (int i = -2; i <= 2; i++) {
    float f = float(i);
    float l = toYIQ(texture2D(u_cam, uv + vec2(f * px, 0.0)).rgb).x;
    if (i == 0) centre = l; else if (i == -2 || i == 2) ring += l * 0.5; else Y += l * 0.5;
  }
  // Luma softened by the channel, then peaked by the set: overshoot beside every edge.
  float soft = centre * 0.72 + Y * 0.28;
  Y = soft + (soft - ring) * 0.3;
  IQ = vec2(IQ.x / sumI, IQ.y / sumQ);

  // Cross-colour: fine luma detail near the subcarrier turns into a crawling rainbow.
  float detail = centre - ring;
  float phase = uv.x * u_res.x * 1.5708 + line * 3.1416 + u_frame * 3.1416;
  IQ += detail * 0.22 * smoothstep(0.12, 0.35, abs(detail)) * vec2(cos(phase), sin(phase));

  // The ghost: the same signal, bounced off something, arriving late and faint.
  float echo = toYIQ(texture2D(u_cam, uv - vec2(u_res.x * 0.011 * px, 0.0)).rgb).x;
  Y += (echo - 0.3) * u_ghost;

  // Tint and colour controls act on the colour signal, as the knobs did.
  float c = cos(u_hue);
  float s = sin(u_hue);
  IQ = mat2(c, -s, s, c) * IQ * u_sat;

  // Snow: the signal sinking into noise, and the colour killer cutting in.
  float n = hash(vec2(uv.x * u_res.x, line) + fract(u_time * 7.13) * 97.0);
  Y = mix(Y, n, u_snow);
  IQ *= 1.0 - smoothstep(0.25, 0.6, u_snow);

  vec3 rgb = clamp(toRGB(vec3(Y, IQ)), 0.0, 1.0);
  // Phosphors: each frame over the fading glow of the last. Green lingers, blue doesn't.
  vec3 before = texture2D(u_prev, v_uv).rgb;
  rgb = max(rgb, before * vec3(0.55, 0.66, 0.42));
  gl_FragColor = vec4(rgb, 1.0);
}`;

/** Pass 2: halation, from a small blurred copy. */
const HALO = `
precision mediump float;
uniform sampler2D u_src;
uniform vec2 u_step;
uniform float u_threshold;
varying vec2 v_uv;
void main() {
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = -4; i <= 4; i++) {
    float f = float(i);
    float w = exp(-f * f / 8.0);
    vec3 c = texture2D(u_src, v_uv + u_step * f).rgb;
    sum += max(c - u_threshold, 0.0) * w;
    total += w;
  }
  gl_FragColor = vec4(sum / total, 1.0);
}`;

/** Pass 3: the glass. Curvature, halation, focus, the grey faceplate and the phosphors' colour. */
const GLASS = `
precision highp float;
uniform sampler2D u_signal;
uniform sampler2D u_halo;
uniform vec2 u_res;
uniform float u_brightness;
uniform float u_power;
uniform float u_time;
uniform vec2 u_sig;
varying vec2 v_uv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 c = v_uv * 2.0 - 1.0;
  float r2 = dot(c, c);
  // The curved faceplate bows the picture; a little is lost at the corners.
  vec2 uv = 0.5 + c * (0.985 + 0.035 * r2) * 0.5;
  float inside = smoothstep(0.0, 0.012, uv.x) * smoothstep(1.0, 0.988, uv.x) * smoothstep(0.0, 0.016, uv.y) * smoothstep(1.0, 0.984, uv.y);
  vec3 col = texture2D(u_signal, uv).rgb;
  // Focus falls away toward the corners.
  vec2 d = (1.0 / u_sig) * smoothstep(0.6, 1.9, r2);
  vec3 soft = (texture2D(u_signal, uv + d).rgb + texture2D(u_signal, uv - d).rgb + texture2D(u_signal, uv + vec2(d.x, -d.y)).rgb + texture2D(u_signal, uv - vec2(d.x, -d.y)).rgb) * 0.25;
  col = mix(col, soft, smoothstep(0.6, 1.8, r2));
  // Halation: bright areas glow out into the glass, a little warm.
  col += texture2D(u_halo, uv).rgb * vec3(1.0, 0.86, 0.72) * 0.6;
  // P22 phosphors and a warm set: reds lean orange, greens lean yellow.
  col = mat3(1.0, 0.03, 0.0, 0.05, 0.97, 0.04, -0.02, 0.0, 0.92) * col;
  col = pow(col, vec3(0.94));
  // The faceplate's grey glass never lets black be black.
  col = col * 0.93 + vec3(0.03, 0.028, 0.026);
  col *= u_brightness;
  // Light falls off toward the edges of the tube.
  col *= 1.0 - 0.32 * smoothstep(0.5, 2.0, r2);
  // The room, reflected in the faceplate: a window's light across the upper left, a sheen at the top.
  float band = smoothstep(0.0, 0.02, v_uv.x + (1.0 - v_uv.y) * 0.55 - 0.2) * smoothstep(0.12, 0.1, v_uv.x + (1.0 - v_uv.y) * 0.55 - 0.2);
  float band2 = smoothstep(0.0, 0.01, v_uv.x + (1.0 - v_uv.y) * 0.55 - 0.34) * smoothstep(0.06, 0.05, v_uv.x + (1.0 - v_uv.y) * 0.55 - 0.34);
  col += vec3(1.0, 0.97, 0.9) * (band * 0.045 + band2 * 0.03) * inside;
  col += vec3(1.0, 0.98, 0.94) * 0.035 * smoothstep(0.72, 1.0, v_uv.y) * (1.0 - abs(c.x) * 0.6);
  // A whisper of grain, always.
  col += (hash(v_uv * u_res + fract(u_time) * 61.0) - 0.5) * 0.025;
  col *= inside * u_power;
  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
  return shader;
}

interface Program {
  program: WebGLProgram;
  uniform: (name: string) => WebGLUniformLocation | null;
}

function link(gl: WebGLRenderingContext, fragment: string): Program {
  const program = gl.createProgram();
  if (!program) throw new Error("program");
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
  gl.bindAttribLocation(program, 0, "a_pos");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
  const cache = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    uniform: (name) => {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
      return cache.get(name) ?? null;
    },
  };
}

interface Target {
  texture: WebGLTexture;
  buffer: WebGLFramebuffer;
  width: number;
  height: number;
}

function target(gl: WebGLRenderingContext, width: number, height: number): Target {
  const texture = gl.createTexture();
  const buffer = gl.createFramebuffer();
  if (!texture || !buffer) throw new Error("target");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { texture, buffer, width, height };
}

export interface Receiver {
  /** Shows one frame of the camera's picture. */
  show(camera: HTMLCanvasElement, state: SignalState): void;
  /** Matches the output to the size it's displayed at. */
  resize(width: number, height: number): void;
  readonly kind: "webgl" | "2d";
}

/** The WebGL receiver: the full signal chain. */
function webglReceiver(canvas: HTMLCanvasElement): Receiver | null {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false, powerPreference: "low-power" });
  if (!gl) return null;
  let signal: Program;
  let halo: Program;
  let glass: Program;
  try {
    signal = link(gl, SIGNAL);
    halo = link(gl, HALO);
    glass = link(gl, GLASS);
  } catch {
    return null;
  }
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const cam = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, cam);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // Two signal frames, alternating, so each can see the glow of the one before. They
  // follow the camera's size, which depends on the shape of the tube.
  let sw = 0;
  let sh = 0;
  let frames: Target[] = [];
  let haloA: Target;
  let haloB: Target;
  const sizeTo = (width: number, height: number) => {
    if (width === sw && height === sh) return;
    [...frames, ...(sw ? [haloA, haloB] : [])].forEach((t) => {
      gl.deleteTexture(t.texture);
      gl.deleteFramebuffer(t.buffer);
    });
    sw = width;
    sh = height;
    frames = [target(gl, sw, sh), target(gl, sw, sh)];
    haloA = target(gl, Math.ceil(sw / 4), Math.ceil(sh / 4));
    haloB = target(gl, Math.ceil(sw / 4), Math.ceil(sh / 4));
  };
  let flip = 0;
  let frameCount = 0;

  const draw = (to: Target | null, width: number, height: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.buffer : null);
    gl.viewport(0, 0, width, height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const bind = (unit: number, texture: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  };

  return {
    kind: "webgl",
    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
    },
    show(camera, state) {
      sizeTo(camera.width, camera.height);
      frameCount += 1;
      const now = frames[flip] as Target;
      const before = frames[1 - flip] as Target;
      flip = 1 - flip;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, cam);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, camera);

      gl.useProgram(signal.program);
      gl.uniform1i(signal.uniform("u_cam"), 0);
      bind(1, before.texture);
      gl.uniform1i(signal.uniform("u_prev"), 1);
      gl.uniform2f(signal.uniform("u_res"), sw, sh);
      gl.uniform1f(signal.uniform("u_time"), state.time);
      gl.uniform1f(signal.uniform("u_ghost"), state.ghost);
      gl.uniform1f(signal.uniform("u_wobble"), state.wobble);
      gl.uniform1f(signal.uniform("u_roll"), state.roll);
      gl.uniform1f(signal.uniform("u_snow"), state.snow);
      gl.uniform1f(signal.uniform("u_sat"), state.saturation);
      gl.uniform1f(signal.uniform("u_hue"), state.hue);
      gl.uniform1f(signal.uniform("u_frame"), frameCount % 2);
      draw(now, sw, sh);

      // Halation: threshold and blur across, then down.
      gl.useProgram(halo.program);
      bind(0, now.texture);
      gl.uniform1i(halo.uniform("u_src"), 0);
      gl.uniform2f(halo.uniform("u_step"), (1.6 / sw) * 4, 0);
      gl.uniform1f(halo.uniform("u_threshold"), 0.58);
      draw(haloA, haloA.width, haloA.height);
      bind(0, haloA.texture);
      gl.uniform2f(halo.uniform("u_step"), 0, (1.6 / sh) * 4);
      gl.uniform1f(halo.uniform("u_threshold"), 0);
      draw(haloB, haloB.width, haloB.height);

      gl.useProgram(glass.program);
      bind(0, now.texture);
      gl.uniform1i(glass.uniform("u_signal"), 0);
      bind(1, haloB.texture);
      gl.uniform1i(glass.uniform("u_halo"), 1);
      gl.uniform2f(glass.uniform("u_res"), canvas.width, canvas.height);
      gl.uniform1f(glass.uniform("u_brightness"), state.brightness);
      gl.uniform1f(glass.uniform("u_power"), state.power);
      gl.uniform1f(glass.uniform("u_time"), state.time);
      gl.uniform2f(glass.uniform("u_sig"), sw, sh);
      draw(null, canvas.width, canvas.height);
    },
  };
}

/**
 * Without WebGL: the same idea in 2D, more simply. Colour is smeared by drawing
 * it from a narrow copy of the frame, brightness keeps its detail, the set's
 * warmth and faceplate are laid over it.
 */
function flatReceiver(canvas: HTMLCanvasElement): Receiver {
  const ctx = canvas.getContext("2d", { alpha: false });
  const narrow = document.createElement("canvas");
  narrow.width = Math.round(SIGNAL_W / 6);
  narrow.height = SIGNAL_H;
  const narrowCtx = narrow.getContext("2d");
  return {
    kind: "2d",
    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
    },
    show(camera, state) {
      if (!ctx || !narrowCtx) return;
      if (narrow.height !== camera.height) {
        narrow.width = Math.round(camera.width / 6);
        narrow.height = camera.height;
      }
      const { width, height } = canvas;
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.filter = "none";
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(camera, 0, 0, width, height);
      // Colour, band-limited: a sixth of the detail, laid back over the sharp picture.
      narrowCtx.drawImage(camera, 0, 0, narrow.width, narrow.height);
      ctx.globalCompositeOperation = "color";
      ctx.globalAlpha = 0.9 * state.saturation;
      ctx.drawImage(narrow, 2, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      // The faceplate, the warmth and the fall-off toward the edges.
      const g = ctx.createRadialGradient(width / 2, height / 2, height * 0.3, width / 2, height / 2, height * 0.85);
      g.addColorStop(0, "rgba(255,200,150,0.04)");
      g.addColorStop(1, "rgba(0,0,0,0.45)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = `rgba(40,36,32,${0.12 + (1 - state.brightness) * 0.5})`;
      ctx.globalCompositeOperation = "lighten";
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
      if (state.snow > 0.01) {
        ctx.globalAlpha = state.snow;
        for (let i = 0; i < 300; i++) {
          ctx.fillStyle = Math.random() > 0.5 ? "#ddd" : "#222";
          ctx.fillRect(Math.random() * width, Math.random() * height, 3, 2);
        }
        ctx.globalAlpha = 1;
      }
      if (state.power < 1) {
        ctx.fillStyle = `rgba(0,0,0,${1 - state.power})`;
        ctx.fillRect(0, 0, width, height);
      }
    },
  };
}

export function createReceiver(canvas: HTMLCanvasElement): Receiver {
  return webglReceiver(canvas) ?? flatReceiver(canvas);
}
