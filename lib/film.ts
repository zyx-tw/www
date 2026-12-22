import sceneFile from "@/lib/home-scene.json"
import { cellSize, glyphFont } from "@/lib/glyph-grid"

/**
 * The film look (#294): one WebGL layer behind every page. The home's star
 * is the light: warm on one side, cool on the other, dark between them. Its
 * glow lights the page, and film grain lies over the picture and never over
 * the text, which is drawn above this canvas.
 *
 * Three takes share the star, the lights and the grain:
 * a: the star in characters, and only its own glow around it.
 * b: a smooth star, and the whole page is lit film.
 * c: the star eclipses its own light; the inner pages see its corona from
 *    nearer, with the star mostly out of frame.
 */
export type Take = "a" | "b" | "c"
/** Where the page sees the star from. */
export type View = "home" | "work" | "info" | "project" | "other"

/** Frames of grain per second, as film. */
const GRAIN_FPS = 12
/** Frames of the picture per second, while nothing is dragged. */
const FPS = 24
const RAMP = " .:-=+*#%@"
/** The field's grid across the mark, and the clear cells around it. */
const GRID = 176
const PAD = 6
/** Half the star's thickness, where its half width is 1. */
const THICK = 0.42
/** CSS pixels to one side of the grain tile, and its texels per pixel. */
const TILE = 320
const TILE_SCALE = 2
const LEVELS = 7

type Shot = { x: number; y: number; size: number; light: number }

/**
 * The star's place (in shares of the viewport from its middle), its width
 * (a share of the shorter side) and how much light reaches the page.
 */
const SHOTS: Record<Take, Record<View, { wide: Shot; tall: Shot }>> = {
  // On the inner pages of a and b the star is out of frame: only its light
  // comes in.
  a: {
    home: both(0, 0, 0.5, 1),
    work: aside(1, -0.62, 0.6, 0.55),
    info: aside(-1, -0.62, 0.6, 0.55),
    project: aside(1, 0.62, 0.6, 0.55),
    other: both(0, -0.86, 0.6, 0.5),
  },
  b: {
    home: both(0, 0, 0.56, 1),
    work: aside(1, -0.5, 0.8, 0.62),
    info: aside(-1, -0.5, 0.8, 0.62),
    project: aside(1, 0.5, 0.8, 0.62),
    other: both(0, -1, 0.8, 0.55),
  },
  c: {
    home: both(0, 0, 0.5, 1),
    work: {
      wide: { x: 0.76, y: 0.08, size: 1.3, light: 0.5 },
      tall: { x: 0.98, y: 0.3, size: 1.5, light: 0.27 },
    },
    info: {
      wide: { x: -0.76, y: 0.08, size: 1.3, light: 0.5 },
      tall: { x: -0.98, y: 0.3, size: 1.5, light: 0.27 },
    },
    project: {
      wide: { x: 0.74, y: -0.08, size: 1.3, light: 0.5 },
      tall: { x: 0.98, y: -0.02, size: 1.5, light: 0.27 },
    },
    other: {
      wide: { x: 0, y: 0.9, size: 1.3, light: 0.4 },
      tall: { x: 0, y: 0.8, size: 1.5, light: 0.27 },
    },
  },
}

/** Out of frame to one side (1 right, -1 left), whatever the window's shape. */
function aside(way: number, y: number, size: number, light: number) {
  return {
    wide: { x: way * 0.82, y, size, light },
    tall: { x: way * 1.02, y, size, light },
  }
}

function both(x: number, y: number, size: number, light: number) {
  return { wide: { x, y, size, light }, tall: { x, y, size, light } }
}

const HEAD = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
`

const NOISE = /* glsl */ `
float hash3(ivec3 p) {
  uint h = uint(p.x) * 374761393u ^ uint(p.y) * 668265263u ^ uint(p.z) * 2246822519u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float((h ^ (h >> 16u)) & 0xffffffu) / 16777215.0;
}
float vnoise(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i + ivec3(1, 0, 0)), f.x),
        mix(hash3(i + ivec3(0, 1, 0)), hash3(i + ivec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + ivec3(0, 0, 1)), hash3(i + ivec3(1, 0, 1)), f.x),
        mix(hash3(i + ivec3(0, 1, 1)), hash3(i + ivec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return s / 0.9375;
}
`

// The colours of the two lights, dim to bright. Each side passes through
// more than one hue, so the picture never locks to two.
const LIGHTS = /* glsl */ `
vec3 warmRamp(float t) {
  vec3 c = mix(vec3(0.05, 0.02, 0.07), vec3(0.44, 0.10, 0.22), smoothstep(0.0, 0.35, t));
  c = mix(c, vec3(0.93, 0.40, 0.20), smoothstep(0.25, 0.68, t));
  return mix(c, vec3(1.0, 0.76, 0.52), smoothstep(0.66, 1.0, t));
}
vec3 coolRamp(float t) {
  vec3 c = mix(vec3(0.03, 0.03, 0.08), vec3(0.17, 0.13, 0.42), smoothstep(0.0, 0.35, t));
  c = mix(c, vec3(0.16, 0.40, 0.80), smoothstep(0.25, 0.68, t));
  return mix(c, vec3(0.56, 0.82, 0.84), smoothstep(0.66, 1.0, t));
}
vec3 over(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - clamp(b, 0.0, 1.0)); }
`

const STAR_VERTEX = `${HEAD}
layout(location = 0) in vec4 aPoint; // x, y, height, and which side
uniform mat3 uTurn;
uniform vec4 uPlace; // middle and half width in clip space, per axis
uniform float uFar;
out vec3 vBody;
out float vSide;
void main() {
  vBody = aPoint.xyz;
  vSide = aPoint.w;
  vec3 p = uTurn * aPoint.xyz;
  float w = 1.0 - p.z / uFar;
  gl_Position = vec4(uPlace.xy * w + p.xy * uPlace.zw, -p.z * 0.25 * w, w);
}`

const STAR_FRAGMENT = `${HEAD}${NOISE}${LIGHTS}
in vec3 vBody;
in float vSide;
uniform sampler2D uField; // height squared, its slope, and the mark's shape
uniform vec2 uSpan;
uniform mat3 uTurn;
uniform vec3 uWarm;
uniform vec3 uCool;
uniform vec3 uAccent;
uniform int uTake;
out vec4 color;
void main() {
  vec4 field = texture(uField, vBody.xy / uSpan * 0.5 + 0.5);
  float lift = sqrt(max(field.x, 0.0));
  vec3 n = normalize(vec3(-THICK * field.yz, 2.0 * lift * vSide));
  // The surface is worn, not polished: fine streaks run along it.
  vec3 q = vBody * vec3(3.2, 3.2, 3.0);
  float cloud = fbm(q + 4.0);
  float streak = fbm(vec3(vBody.x * 5.0 + cloud * 3.0, vBody.y * 15.0 + cloud * 5.0, vBody.z * 9.0));
  n = normalize(uTurn * normalize(n + (vec3(cloud, streak, fbm(q + 31.0)) - 0.5) * 0.34));
  float worn = 0.62 + 0.76 * mix(cloud, streak, 0.55);
  float w = pow(clamp(dot(n, uWarm) * 0.82 + 0.18, 0.0, 1.0), 1.45) * worn;
  float c = pow(clamp(dot(n, uCool) * 0.82 + 0.18, 0.0, 1.0), 1.45) * worn;
  float edge = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.5);
  vec3 body = over(warmRamp(w), coolRamp(c) * 0.95);
  // The day's colour (Monday red to Sunday violet) lives where the two
  // lights meet.
  float meet = smoothstep(0.05, 0.32, w) * smoothstep(0.05, 0.32, c) + (1.0 - smoothstep(0.0, 0.5, max(w, c))) * 0.2;
  body = over(body, uAccent * meet * 0.34 * worn);
  if (uTake == 2) {
    // The eclipse: only the rim catches light.
    float rim = smoothstep(0.35, 1.0, edge);
    body = body * (0.10 + 0.75 * rim);
  }
  color = vec4(body, 1.0);
}`

const SCREEN_VERTEX = `${HEAD}
out vec2 vUv;
void main() {
  vUv = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}`

const DOWN_FRAGMENT = `${HEAD}
in vec2 vUv;
uniform sampler2D uFrom;
uniform vec2 uTexel;
out vec4 color;
void main() {
  color = texture(uFrom, vUv) * 0.5 + 0.125 * (
    texture(uFrom, vUv + uTexel) + texture(uFrom, vUv - uTexel) +
    texture(uFrom, vUv + uTexel * vec2(1.0, -1.0)) + texture(uFrom, vUv + uTexel * vec2(-1.0, 1.0)));
}`

const UP_FRAGMENT = `${HEAD}
in vec2 vUv;
uniform sampler2D uFrom;
uniform sampler2D uOwn;
uniform vec2 uTexel;
uniform float uWide;
out vec4 color;
void main() {
  vec4 s = texture(uFrom, vUv) * 0.25;
  for (int i = 0; i < 4; i++) {
    float a = float(i) * 1.5708;
    vec2 d = vec2(cos(a), sin(a));
    s += texture(uFrom, vUv + d * uTexel) * 0.125;
    s += texture(uFrom, vUv + vec2(d.x - d.y, d.x + d.y) * uTexel) * 0.0625;
  }
  color = mix(texture(uOwn, vUv), s, uWide);
}`

const PAGE_FRAGMENT = `${HEAD}${NOISE}${LIGHTS}
in vec2 vUv;
uniform sampler2D uStar;
uniform sampler2D uGlow;  // the star's light, spread near
uniform sampler2D uFar;   // and spread wide
uniform sampler2D uGrain;
uniform sampler2D uAtlas;
uniform vec2 uSize;       // the page in CSS pixels
uniform float uDpr;
uniform vec2 uCell;
uniform vec4 uShot;       // the star's middle and half width in CSS pixels, and the light
uniform vec2 uAxis;       // from the cool side to the warm side
uniform float uTime;
uniform float uIn;
uniform vec2 uShift;
uniform float uGrainScale;
uniform float uGrainSize;
uniform int uTake;
uniform float uHome;
uniform vec3 uAccent;
uniform float uFlat;
uniform float uColumn;     // half the text column, 0 where there is none
out vec4 color;

vec3 soft(sampler2D from, vec2 uv, vec2 r) {
  return texture(from, uv).rgb * 0.36
    + 0.16 * (texture(from, uv + vec2(r.x, 0.0)).rgb + texture(from, uv - vec2(r.x, 0.0)).rgb
    + texture(from, uv + vec2(0.0, r.y)).rgb + texture(from, uv - vec2(0.0, r.y)).rgb);
}

void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  vec2 d = p - uShot.xy;
  float shorter = min(uSize.x, uSize.y);
  vec2 dir = normalize(d + 1e-4);
  float r = length(d) / uShot.z;       // 1 at the star's half width
  // Which light this side of the page faces: 1 warm, 0 cool.
  float side = dot(dir, vec2(uAxis.x, -uAxis.y)) * smoothstep(0.0, 1.2, r);
  float warm = smoothstep(-0.75, 0.75, side);
  vec4 glow = texture(uGlow, vUv);
  vec4 far = texture(uFar, vUv);
  // The corners' text sits on the top and bottom lines: less light there.
  float light = uShot.w * uIn * mix(0.3, 1.0, smoothstep(36.0, 170.0, min(p.y, uSize.y - p.y)));
  // Beside the column the light is free; on it, the text comes first. A
  // phone's column is the whole screen.
  float text = (1.0 - uHome) * (uColumn > 0.0 ? 1.0 - smoothstep(uColumn - 60.0, uColumn + 120.0, abs(p.x - uSize.x * 0.5)) : 1.0);
  if (uColumn > 0.0) light *= 1.0 - 0.45 * text;
  float strength = 1.0;                // of the grain
  vec3 page;

  if (uTake == 0) {
    page = vec3(0.013, 0.012, 0.017);
    page = over(page, far.rgb * 0.55 * light + glow.rgb * 0.18 * light);
    // Out of frame, the star still lights its corner of the page.
    float reach = exp(-max(r - 0.9, 0.0) * 1.25) * (1.0 - uHome);
    page = over(page, mix(coolRamp(0.42), warmRamp(0.40), warm) * reach * 0.55 * light);
    vec2 at = floor(p / uCell);
    vec2 mid = (at + 0.5) * uCell / uSize;
    vec4 cell = texture(uStar, vec2(mid.x, 1.0 - mid.y));
    float drawn = 0.0;
    if (cell.a > 0.5) {
      float lum = dot(cell.rgb, vec3(0.30, 0.59, 0.11));
      float g = clamp(floor(pow(lum, 0.72) * 9.6 + 0.6), 1.0, 9.0);
      vec2 inCell = fract(p / uCell);
      float ink = texture(uAtlas, vec2((g + inCell.x) / 10.0, inCell.y)).r;
      vec3 tone = cell.rgb / max(max(cell.r, cell.g), max(cell.b, 0.05));
      vec3 lit = mix(cell.rgb, tone, 0.42 + 0.3 * lum) * (0.42 + 0.75 * sqrt(lum));
      page = over(page * 0.8, cell.rgb * 0.30 * uIn);
      page = mix(page, lit, ink * 0.94 * uIn);
      drawn = 1.0;
    }
    // Grain belongs to the light: the dark page keeps just enough to hide the
    // steps of a slow gradient.
    strength = clamp(drawn + smoothstep(0.0, 0.5, max(far.a, glow.a)) + smoothstep(0.02, 0.4, reach), 0.26, 1.0);
  } else {
    // Fog in the dark, moving slower than anyone notices.
    vec2 f = p / shorter;
    float fog = fbm(vec3(f * 1.7 + 3.0, uTime * 0.02));
    float fine = fbm(vec3(f * 4.3 + fog * 1.6, uTime * 0.03 + 7.0));
    float air = fog * 0.7 + fine * 0.3;
    if (uTake == 1) {
      float fall = exp(-max(r - 0.6, 0.0) * mix(1.1, 0.62, uHome));
      vec3 deep = mix(vec3(0.020, 0.030, 0.075), vec3(0.060, 0.022, 0.034), warm);
      page = deep * (0.55 + 0.9 * air);
      vec3 pool = mix(coolRamp(0.30 + 0.34 * air), warmRamp(0.27 + 0.36 * air), warm);
      page = over(page, pool * fall * (0.25 + 0.95 * air) * mix(0.55, 0.62, uHome) * light);
      page = over(page, vec3(0.40, 0.20, 0.55) * exp(-side * side * 9.0) * fall * air * 0.30 * light);
      page = over(page, glow.rgb * 0.34 * light + far.rgb * 0.34 * light);
      vec3 star = soft(uStar, vUv, 1.1 / uSize);
      float cover = texture(uStar, vUv).a;
      page = mix(page, over(star, glow.rgb * 0.16), smoothstep(0.1, 0.9, cover) * uIn);
    } else {
      // The corona: filaments streaming from the star's outline. The wide
      // glow's coverage falls away from that outline, so it stands for the
      // distance from the star whatever way the star is turned.
      // The blur's tail is close to a bell, so its log gives the distance.
      float away = sqrt(max(-log(max(far.a, 1e-5)), 0.0));
      float q = clamp(1.0 - (away - 0.62) / 2.1, 0.0, 1.0);
      float bend = (fbm(vec3(dir * 1.7, r * 0.8 - uTime * 0.035)) - 0.5) * 1.0;
      vec2 swirl = vec2(dir.x * cos(bend) - dir.y * sin(bend), dir.x * sin(bend) + dir.y * cos(bend));
      float cloud = fbm(vec3(swirl * 2.6, away * 1.3 - uTime * 0.05 + 40.0));
      float hair = fbm(vec3(swirl * 8.0, away * 0.9 - uTime * 0.05 + 20.0));
      float thread = 1.0 - abs(fbm(vec3(swirl * 15.0 + cloud * 2.0, away * 1.1 - uTime * 0.07)) * 2.0 - 1.0);
      thread = pow(clamp(thread, 0.0, 1.0), 3.5);
      // Each filament has its own length, so the corona has no outline.
      float body = smoothstep(0.0, 1.0, q + (hair - 0.5) * 1.15 + (cloud - 0.5) * 0.7);
      float fire = body * (0.30 + 0.62 * hair + 0.42 * thread) * smoothstep(0.0, 0.25, q) * (0.35 + 0.75 * q);
      vec3 flame = mix(coolRamp(clamp(fire * 1.15, 0.0, 1.0)), warmRamp(clamp(fire * 1.1, 0.0, 1.0)), warm);
      // Where the lights meet, and along single threads, other hues show.
      vec3 other = mix(vec3(0.46, 0.72, 0.72), vec3(0.74, 0.42, 0.90), smoothstep(0.38, 0.6, fbm(vec3(swirl * 3.0, away * 1.5 + 5.0))));
      other = mix(other, uAccent, 0.18);
      float meet = exp(-side * side * 5.0);
      flame = mix(flame, other * fire * 1.15, clamp(meet * 0.6 + thread * 0.55 * smoothstep(0.3, 0.8, q), 0.0, 0.85));
      page = mix(vec3(0.014, 0.022, 0.052), vec3(0.040, 0.018, 0.028), warm) * (0.5 + 1.0 * air);
      page = over(page, flame * light);
      vec3 star = soft(uStar, vUv, 1.1 / uSize);
      float cover = texture(uStar, vUv).a;
      page = mix(page, over(vec3(0.014, 0.014, 0.030), star * mix(0.5, 1.0, uHome)), smoothstep(0.1, 0.9, cover) * uIn);
    }
  }

  if (uFlat > 0.0) { page = vec3(uFlat); strength = 1.0 / mix(0.7, 1.0, uHome); }
  // However the star turns, the light behind text stays under a ceiling that
  // keeps the dimmest text above 4.5:1.
  float lum = max(dot(page, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  if (uFlat == 0.0) page *= mix(1.0, 0.16 * (1.0 - exp(-lum / 0.16)) / lum, text);
  float l = clamp(dot(page, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
  float n = (texture(uGrain, p / (TILE * uGrainSize) + uShift).r - 0.5) * 6.375;
  page += n * uGrainScale * strength * mix(0.7, 1.0, uHome) * (0.48 + 2.1 * l * (1.0 - l)) / 255.0;
  color = vec4(clamp(page, 0.0, 1.0), 1.0);
}`

type Target = {
  texture: WebGLTexture
  frame: WebGLFramebuffer
  width: number
  height: number
}
type Program = {
  use: WebGLProgram
  at: (name: string) => WebGLUniformLocation | null
}
type Vec3 = [number, number, number]
/** A turn as a quaternion. */
type Turn = [number, number, number, number]

export class Film {
  private gl: WebGL2RenderingContext
  private programs: Record<"star" | "down" | "up" | "page", Program>
  private mesh: { array: WebGLVertexArrayObject; count: number }
  private field: WebGLTexture
  private grain: WebGLTexture
  private atlas: WebGLTexture
  private span: [number, number]
  private half: boolean
  private star!: Target
  /** Where the star is drawn, with 4 samples a pixel. */
  private raw!: {
    frame: WebGLFramebuffer
    buffers: WebGLRenderbuffer[]
  }
  private down: Target[] = []
  private up: Target[] = []
  private width = 0
  private height = 0
  private dpr = 1
  private cell = { width: 8, height: 12 }
  private view: View = "home"
  private shot: Shot | null = null
  private home = 1
  private accent: Vec3 = [1, 1, 1]
  private motion = true
  private raf = 0
  private last = 0
  private time = 0
  private shown = 0
  private grainFrame = -1
  private shift: [number, number] = [0, 0]
  private turn: Turn = [0, 0, 0, 1]
  private spin: Vec3 = [0, 0, 0]
  private angle = 2.5
  private aim: number | null = null
  private drag: { at: Vec3; t: number; id: number } | null = null
  /** A flat grey under the grain, to calibrate it against film.py. */
  flat = 0
  /** Called after each frame, for layers that copy a part of it. */
  onDraw: (() => void) | null = null

  constructor(
    readonly canvas: HTMLCanvasElement,
    private take: Take,
    private family: string
  ) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
    })
    if (!gl) throw new Error("no webgl2")
    this.gl = gl
    this.half = !!gl.getExtension("EXT_color_buffer_float")
    gl.getExtension("OES_texture_float_linear")
    this.programs = {
      star: this.program(
        STAR_VERTEX,
        STAR_FRAGMENT.replaceAll("THICK", THICK.toFixed(3))
      ),
      down: this.program(SCREEN_VERTEX, DOWN_FRAGMENT),
      up: this.program(SCREEN_VERTEX, UP_FRAGMENT),
      page: this.program(
        SCREEN_VERTEX,
        PAGE_FRAGMENT.replaceAll("TILE", TILE.toFixed(1))
      ),
    }
    const field = markField()
    this.span = field.span
    this.mesh = this.build(field)
    this.field = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA16F,
      field.cols,
      field.rows,
      0,
      gl.RGBA,
      gl.FLOAT,
      field.data
    )
    this.grain = this.texture(gl.LINEAR, gl.REPEAT)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      TILE * TILE_SCALE,
      TILE * TILE_SCALE,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      grainTile()
    )
    this.atlas = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE)
    canvas.addEventListener("pointerdown", this.onDown)
    canvas.addEventListener("pointermove", this.onMove)
    canvas.addEventListener("pointerup", this.onUp)
    canvas.addEventListener("pointercancel", this.onUp)
    canvas.addEventListener("touchstart", this.onTouch, { passive: false })
    window.addEventListener("pointermove", this.onHover, { passive: true })
  }

  setView(view: View, accent: Vec3) {
    this.view = view
    this.accent = accent
    this.start()
  }

  setMotion(motion: boolean) {
    this.motion = motion
    this.start()
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas
    if (!width || !height) return
    this.width = width
    this.height = height
    // Characters need every pixel; a soft picture does not.
    this.dpr = Math.min(
      window.devicePixelRatio || 1,
      this.take === "a" ? 2 : 1.5
    )
    this.canvas.width = Math.round(width * this.dpr)
    this.canvas.height = Math.round(height * this.dpr)
    const { gl } = this
    for (const target of [...this.down, ...this.up]) this.drop(target)
    if (this.star) {
      this.drop(this.star)
      gl.deleteFramebuffer(this.raw.frame)
      this.raw.buffers.forEach((buffer) => gl.deleteRenderbuffer(buffer))
    }
    this.star = this.target(width, height)
    const frame = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    const buffers = (
      [
        [this.half ? gl.RGBA16F : gl.RGBA8, gl.COLOR_ATTACHMENT0],
        [gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT],
      ] as const
    ).map(([format, point]) => {
      const buffer = gl.createRenderbuffer()!
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer)
      gl.renderbufferStorageMultisample(
        gl.RENDERBUFFER,
        4,
        format,
        this.star.width,
        this.star.height
      )
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, buffer)
      return buffer
    })
    this.raw = { frame, buffers }
    this.down = []
    this.up = []
    for (let i = 1; i <= LEVELS; i++) {
      this.down.push(this.target(width / 2 ** i, height / 2 ** i))
      this.up.push(this.target(width / 2 ** i, height / 2 ** i))
    }
    this.cell = cellSize(width, 0.6)
    this.drawAtlas()
    this.start()
  }

  /** Draw the glyphs again, once the page's font is in. */
  drawAtlas() {
    const { gl } = this
    const w = Math.round(this.cell.width * this.dpr)
    const h = Math.round(this.cell.height * this.dpr)
    const atlas = document.createElement("canvas")
    atlas.width = w * RAMP.length
    atlas.height = h
    const ctx = atlas.getContext("2d")!
    ctx.fillStyle = "white"
    ctx.font = glyphFont(h, this.family)
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    Array.from(RAMP).forEach((glyph, i) =>
      ctx.fillText(glyph, i * w + w / 2, h / 2)
    )
    gl.bindTexture(gl.TEXTURE_2D, this.atlas)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas)
  }

  start() {
    cancelAnimationFrame(this.raf)
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    window.removeEventListener("pointermove", this.onHover)
    this.canvas.removeEventListener("pointerdown", this.onDown)
    this.canvas.removeEventListener("pointermove", this.onMove)
    this.canvas.removeEventListener("pointerup", this.onUp)
    this.canvas.removeEventListener("pointercancel", this.onUp)
    this.canvas.removeEventListener("touchstart", this.onTouch)
    this.onDraw = null
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick)
    if (!this.width) return
    const want =
      SHOTS[this.take][this.view][this.width > this.height ? "wide" : "tall"]
    const moving = !this.shot || far(this.shot, want) || this.shown < 1
    const frame = Math.floor((now / 1000) * GRAIN_FPS)
    // The star sways at film rate too, and follows a hand at the screen's.
    const held = !!this.drag || Math.hypot(...this.spin) > 1e-2
    if (this.motion && !moving && !held && now - this.last < 1000 / FPS - 4)
      return
    // Away from the home only the grain and the fog move, at film rate.
    if (
      this.motion &&
      this.view !== "home" &&
      !moving &&
      frame === this.grainFrame
    )
      return
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    if (frame !== this.grainFrame && this.motion) {
      this.grainFrame = frame
      this.shift = [Math.random(), Math.random()]
    }
    const ease = this.motion ? 1 - Math.exp(-3.2 * dt) : 1
    this.shot ??= { ...want }
    for (const key of ["x", "y", "size", "light"] as const)
      this.shot[key] += (want[key] - this.shot[key]) * ease
    this.home += ((this.view === "home" ? 1 : 0) - this.home) * ease
    this.shown = this.motion ? Math.min(1, this.shown + dt / 0.9) : 1
    if (this.motion) this.time += dt
    const rate = Math.hypot(...this.spin)
    if (!this.drag) {
      if (rate > 1e-4)
        this.turn = times(
          about(this.spin.map((v) => v / rate) as Vec3, rate * dt),
          this.turn
        )
      this.spin = this.spin.map((v) => v * Math.exp(-1.6 * dt)) as Vec3
      const back = (1 - Math.exp(-1.4 * dt)) * Math.max(0, 1 - rate / 2)
      const sign = this.turn[3] < 0 ? -1 : 1
      this.turn = unit([
        this.turn[0] * (1 - back),
        this.turn[1] * (1 - back),
        this.turn[2] * (1 - back),
        this.turn[3] * (1 - back) + sign * back,
      ])
    }
    // The warm light follows the pointer; with none it drifts.
    const goal = this.aim ?? 2.5 + Math.sin(this.time * 0.16) * 0.7
    const gap = Math.atan2(
      Math.sin(goal - this.angle),
      Math.cos(goal - this.angle)
    )
    this.angle += gap * (this.motion ? 1 - Math.exp(-2 * dt) : 0)
    this.draw()
    const settled =
      !this.drag && rate < 1e-3 && Math.abs(this.turn[3]) > 0.99999
    // Held still, the loop stops once the star has settled.
    if (!this.motion && settled) cancelAnimationFrame(this.raf)
  }

  private draw() {
    const { gl, programs, star, width, height, take } = this
    const shot = this.shot!
    const middle = [(0.5 + shot.x) * width, (0.5 + shot.y) * height] as const
    const size = (Math.min(width, height) * shot.size) / 2
    const sway = this.motion ? 1 : 0
    const turn = times(
      this.turn,
      times(
        about([1, 0, 0], 0.18 * Math.sin(this.time * 0.23) * sway),
        about([0, 1, 0], 0.55 * Math.sin(this.time * 0.35) * sway)
      )
    )
    const matrix = toMatrix(turn)
    const axis = [Math.cos(this.angle), Math.sin(this.angle)] as const

    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.raw.frame)
    gl.viewport(0, 0, star.width, star.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(programs.star.use)
    const s = programs.star.at
    gl.uniformMatrix3fv(s("uTurn"), false, matrix)
    gl.uniform4f(
      s("uPlace"),
      (middle[0] / width) * 2 - 1,
      1 - (middle[1] / height) * 2,
      (size / width) * 2,
      (size / height) * 2
    )
    gl.uniform1f(s("uFar"), 5.2)
    gl.uniform2f(s("uSpan"), ...this.span)
    gl.uniform3f(s("uWarm"), ...toward(axis[0], axis[1], 0.12))
    gl.uniform3f(s("uCool"), ...toward(-axis[0], -axis[1], 0.08))
    gl.uniform3f(s("uAccent"), ...this.accent)
    gl.uniform1i(s("uTake"), "abc".indexOf(take))
    this.sample(0, this.field, s("uField"))
    gl.bindVertexArray(this.mesh.array)
    gl.drawElements(gl.TRIANGLES, this.mesh.count, gl.UNSIGNED_INT, 0)
    gl.bindVertexArray(null)
    gl.disable(gl.DEPTH_TEST)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.raw.frame)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, star.frame)
    gl.blitFramebuffer(
      0,
      0,
      star.width,
      star.height,
      0,
      0,
      star.width,
      star.height,
      gl.COLOR_BUFFER_BIT,
      gl.NEAREST
    )

    // The light spreads: down six halvings, and back up.
    gl.useProgram(programs.down.use)
    this.down.forEach((to, i) => {
      const from = i ? this.down[i - 1]! : star
      this.bind(to)
      this.sample(0, from.texture, programs.down.at("uFrom"))
      gl.uniform2f(programs.down.at("uTexel"), 1 / from.width, 1 / from.height)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    })
    gl.useProgram(programs.up.use)
    for (let i = LEVELS - 1; i >= 0; i--) {
      const from = i === LEVELS - 1 ? this.down[i]! : this.up[i + 1]!
      this.bind(this.up[i]!)
      this.sample(0, from.texture, programs.up.at("uFrom"))
      this.sample(1, this.down[i]!.texture, programs.up.at("uOwn"))
      gl.uniform2f(programs.up.at("uTexel"), 1 / from.width, 1 / from.height)
      gl.uniform1f(programs.up.at("uWide"), i < 2 ? 0.72 : 0.62)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.useProgram(programs.page.use)
    const u = programs.page.at
    this.sample(0, star.texture, u("uStar"))
    this.sample(1, this.up[0]!.texture, u("uGlow"))
    this.sample(2, this.up[this.take === "c" ? 4 : 3]!.texture, u("uFar"))
    this.sample(3, this.grain, u("uGrain"))
    this.sample(4, this.atlas, u("uAtlas"))
    gl.uniform2f(u("uSize"), width, height)
    gl.uniform1f(u("uDpr"), this.dpr)
    gl.uniform2f(u("uCell"), this.cell.width, this.cell.height)
    gl.uniform4f(u("uShot"), middle[0], middle[1], size, shot.light)
    gl.uniform2f(u("uAxis"), ...axis)
    gl.uniform1f(u("uTime"), this.time)
    const shown = this.shown
    gl.uniform1f(u("uIn"), shown * shown * (3 - 2 * shown))
    gl.uniform2f(u("uShift"), ...this.shift)
    gl.uniform1f(u("uGrainScale"), 11)
    // A phone is held nearer and its pixels are finer.
    gl.uniform1f(u("uGrainSize"), width < 640 ? 0.75 : 1)
    gl.uniform1i(u("uTake"), "abc".indexOf(take))
    gl.uniform1f(u("uHome"), this.home)
    gl.uniform3f(u("uAccent"), ...this.accent)
    gl.uniform1f(u("uFlat"), this.flat)
    // The column's three widths (lib/layout.ts); a phone's fills the screen,
    // and its shots are dimmer already.
    gl.uniform1f(
      u("uColumn"),
      width < 640 ? 0 : width < 1024 ? 288 : width < 1536 ? 384 : 512
    )
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.onDraw?.()
  }

  private bind(target: Target) {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, target.frame)
    this.gl.viewport(0, 0, target.width, target.height)
  }

  private sample(
    slot: number,
    texture: WebGLTexture,
    at: WebGLUniformLocation | null
  ) {
    const { gl } = this
    gl.activeTexture(gl.TEXTURE0 + slot)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(at, slot)
  }

  private texture(filter: number, wrap: number) {
    const { gl } = this
    const texture = gl.createTexture()!
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
    return texture
  }

  private target(w: number, h: number): Target {
    const { gl } = this
    const width = Math.max(1, Math.round(w))
    const height = Math.max(1, Math.round(h))
    const texture = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      this.half ? gl.RGBA16F : gl.RGBA8,
      width,
      height,
      0,
      gl.RGBA,
      this.half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
      null
    )
    const frame = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0
    )
    return { texture, frame, width, height }
  }

  private drop({ texture, frame }: Target) {
    this.gl.deleteTexture(texture)
    this.gl.deleteFramebuffer(frame)
  }

  private program(vertex: string, fragment: string): Program {
    const { gl } = this
    const use = gl.createProgram()!
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(use, shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) ?? "shader")
    }
    gl.linkProgram(use)
    const places = new Map<string, WebGLUniformLocation | null>()
    return {
      use,
      at: (name) => {
        if (!places.has(name))
          places.set(name, gl.getUniformLocation(use, name))
        return places.get(name)!
      },
    }
  }

  /** The star's two sides over the field's grid; the shader cuts the outline. */
  private build(field: ReturnType<typeof markField>) {
    const { gl } = this
    const { cols, rows, data, span } = field
    const across = cols
    const down = rows
    const inner = (at: number) => data[at * 4 + 3]! > 0.5
    // Where the outline crosses the grid, between a cell in and a cell out.
    const outline: [number, number][] = []
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < cols - 1; i++) {
        const at = j * cols + i
        for (const [next, x, y] of [
          [at + 1, 1, 0],
          [at + cols, 0, 1],
        ] as const) {
          if (inner(at) === inner(next)) continue
          const a = data[at * 4 + 3]!
          const t = (0.5 - a) / (data[next * 4 + 3]! - a)
          outline.push([i + x * t, j + y * t])
        }
      }
    // Cells just outside move onto the outline, so the star ends there.
    const place = new Float32Array(cols * rows * 2)
    const inside: boolean[] = []
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const at = j * cols + i
        let to: [number, number] = [i, j]
        if (!inner(at)) {
          let best = 4
          for (const point of outline) {
            const d = (point[0] - i) ** 2 + (point[1] - j) ** 2
            if (d < best) [best, to] = [d, point]
          }
        }
        place.set(to, at * 2)
        inside.push(inner(at))
      }
    const points: number[] = []
    for (const side of [1, -1])
      for (let at = 0; at < cols * rows; at++)
        points.push(
          (((place[at * 2]! + 0.5) / cols) * 2 - 1) * span[0],
          (((place[at * 2 + 1]! + 0.5) / rows) * 2 - 1) * span[1],
          side * THICK * Math.sqrt(Math.max(0, data[at * 4]!)),
          side
        )
    const faces: number[] = []
    for (let k = 0; k < 2; k++)
      for (let j = 0; j < down - 1; j++)
        for (let i = 0; i < across - 1; i++) {
          const a = (k * down + j) * across + i
          const quad = [a, a + 1, a + across, a + across + 1] as const
          if (!quad.some((v) => inside[v % inside.length])) continue
          faces.push(quad[0], quad[1], quad[2], quad[1], quad[3], quad[2])
        }
    const array = gl.createVertexArray()!
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint32Array(faces),
      gl.STATIC_DRAW
    )
    gl.bindVertexArray(null)
    return { array, count: faces.length }
  }

  private local(event: { clientX: number; clientY: number }) {
    const shot = this.shot ?? { x: 0, y: 0, size: 0.5 }
    const half = (Math.min(this.width, this.height) * shot.size) / 2
    return {
      x: (event.clientX - (0.5 + shot.x) * this.width) / half,
      y: -(event.clientY - (0.5 + shot.y) * this.height) / half,
    }
  }

  /** Near enough to the star to grab it. */
  private covers(event: { clientX: number; clientY: number }) {
    const { x, y } = this.local(event)
    return this.view === "home" && x * x + y * y < 1
  }

  /** A point on the drag's ball, so a drag turns the star any way. */
  private onBall(event: PointerEvent): Vec3 {
    const p = this.local(event)
    const x = p.x / 1.4
    const y = p.y / 1.4
    const d = x * x + y * y
    const z = d <= 0.5 ? Math.sqrt(1 - d) : 0.5 / Math.sqrt(d)
    const length = Math.hypot(x, y, z)
    return [x / length, y / length, z / length]
  }

  private onTouch = (event: TouchEvent) => {
    const touch = event.touches[0]
    if (touch && event.touches.length === 1 && this.covers(touch))
      event.preventDefault()
  }

  private onHover = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || this.drag || this.view !== "home")
      return
    const { x, y } = this.local(event)
    if (Math.hypot(x, y) > 0.3) this.aim = Math.atan2(y, x)
  }

  private onDown = (event: PointerEvent) => {
    if (!this.covers(event)) return
    this.canvas.setPointerCapture(event.pointerId)
    this.drag = {
      at: this.onBall(event),
      t: event.timeStamp,
      id: event.pointerId,
    }
    this.spin = [0, 0, 0]
    this.canvas.dataset.dragging = ""
    this.start()
  }

  private onMove = (event: PointerEvent) => {
    const { drag } = this
    if (!drag || drag.id !== event.pointerId) {
      if (this.covers(event)) this.canvas.dataset.over = ""
      else delete this.canvas.dataset.over
      return
    }
    const to = this.onBall(event)
    const from = drag.at
    const axis: Vec3 = [
      from[1] * to[2] - from[2] * to[1],
      from[2] * to[0] - from[0] * to[2],
      from[0] * to[1] - from[1] * to[0],
    ]
    const sine = Math.hypot(...axis)
    const angle = Math.asin(Math.min(1, sine))
    const dt = Math.max(1 / 240, (event.timeStamp - drag.t) / 1000)
    this.drag = { at: to, t: event.timeStamp, id: drag.id }
    const way = axis.map((v) => v / (sine || 1)) as Vec3
    this.turn = times(about(way, angle), this.turn)
    this.spin = this.spin.map(
      (v, i) => v * 0.5 + ((way[i]! * angle) / dt) * 0.5
    ) as Vec3
  }

  private onUp = (event: PointerEvent) => {
    if (this.drag?.id !== event.pointerId) return
    // A drag that stopped before letting go throws nothing.
    if (event.timeStamp - this.drag.t > 80) this.spin = [0, 0, 0]
    this.drag = null
    delete this.canvas.dataset.dragging
  }
}

function far(a: Shot, b: Shot) {
  return (
    Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.size - b.size) > 2e-3
  )
}

function toward(x: number, y: number, z: number): Vec3 {
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}

function about(axis: Vec3, angle: number): Turn {
  const s = Math.sin(angle / 2)
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]
}

function times(a: Turn, b: Turn): Turn {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ]
}

function unit(q: Turn): Turn {
  const length = Math.hypot(...q)
  return q.map((v) => v / length) as Turn
}

/** Column by column, as WebGL reads it. */
function toMatrix([x, y, z, w]: Turn) {
  return new Float32Array([
    1 - 2 * (y * y + z * z),
    2 * (x * y + z * w),
    2 * (x * z - y * w),
    2 * (x * y - z * w),
    1 - 2 * (x * x + z * z),
    2 * (y * z + x * w),
    2 * (x * z + y * w),
    2 * (y * z - x * w),
    1 - 2 * (x * x + y * y),
  ])
}

/**
 * The mark as a cushion: inside its outline, solve for a skin pushed up
 * evenly from below (the Laplacian is constant, the outline is held at 0).
 * The square root of that is a round body with no creases. Rows run bottom
 * to top. Each cell keeps the skin, its slope and the outline's coverage.
 */
function markField() {
  const svg = sceneFile.shape.svg
  const path = new Path2D(/ d="([^"]+)"/.exec(svg)![1])
  const ratio = 3615 / 4096
  const cols = GRID + PAD * 2
  const rows = Math.round(GRID * ratio) + PAD * 2
  const canvas = document.createElement("canvas")
  canvas.width = cols
  canvas.height = rows
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  // Rows bottom to top.
  ctx.setTransform(GRID / 4096, 0, 0, -GRID / 4096, PAD, rows - PAD)
  ctx.fill(path)
  const pixels = ctx.getImageData(0, 0, cols, rows).data
  const count = cols * rows
  const cover = new Float32Array(count)
  const inner: number[] = []
  for (let i = 0; i < count; i++) {
    cover[i] = pixels[i * 4 + 3]! / 255
    if (cover[i]! > 0.5) inner.push(i)
  }
  const skin = new Float32Array(count)
  for (let round = 0; round < 260; round++)
    for (const i of inner) {
      const next =
        (skin[i - 1]! + skin[i + 1]! + skin[i - cols]! + skin[i + cols]! + 1) /
        4
      skin[i]! += (next - skin[i]!) * 1.93
    }
  let top = 0
  for (const i of inner) top = Math.max(top, skin[i]!)
  for (const i of inner) skin[i]! /= top
  const span: [number, number] = [cols / GRID, rows / GRID]
  const perUnit = GRID / 2
  const data = new Float32Array(count * 4)
  for (let j = 1; j < rows - 1; j++)
    for (let i = 1; i < cols - 1; i++) {
      const at = j * cols + i
      data[at * 4] = skin[at]!
      data[at * 4 + 1] = ((skin[at + 1]! - skin[at - 1]!) / 2) * perUnit
      data[at * 4 + 2] = ((skin[at + cols]! - skin[at - cols]!) / 2) * perUnit
      data[at * 4 + 3] = cover[at]!
    }
  return { cols, rows, data, span }
}

/**
 * Film grain as a tile that repeats: noise blurred until its clumps are
 * about 2 CSS pixels wide, one sigma to 40 steps.
 */
function grainTile() {
  const side = TILE * TILE_SCALE
  const sigma = 0.88 * TILE_SCALE
  const reach = 6
  const kernel = Array.from({ length: reach * 2 + 1 }, (_, i) =>
    Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma))
  )
  let from = new Float32Array(side * side)
  for (let i = 0; i < from.length; i++)
    from[i] = Math.random() + Math.random() + Math.random() - 1.5
  for (const down of [false, true]) {
    const to = new Float32Array(from.length)
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        let sum = 0
        for (let k = 0; k < kernel.length; k++) {
          const o = k - reach
          sum +=
            kernel[k]! *
            (down
              ? from[((y + o + side) % side) * side + x]!
              : from[y * side + ((x + o + side) % side)]!)
        }
        to[y * side + x] = sum
      }
    from = to
  }
  let power = 0
  for (const v of from) power += v * v
  const scale = 40 / Math.sqrt(power / from.length)
  return Uint8Array.from(from, (v) =>
    Math.max(0, Math.min(255, Math.round(127.5 + v * scale)))
  )
}
