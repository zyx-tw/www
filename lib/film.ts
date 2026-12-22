import {
  GRAIN,
  paletteAt,
  placeAt,
  SETS,
  type Palette,
} from "@/lib/film-colors"
import { GRAIN_SIDE, grainTile } from "@/lib/film-grain"
import { starMesh } from "@/lib/film-star"
import { cellSize } from "@/lib/glyph-grid"

/**
 * The film look (#294): one WebGL layer behind every page. The home's star,
 * drawn in characters, is the light: warm on one side, cool on the other,
 * dark between them. Its glow lights the page, and film grain lies over the
 * picture and never over the text, which is drawn above this canvas. Its
 * colours drift from set to set by the clock (lib/film-colors.ts).
 */

/** Where the page sees the star from. */
export type View = "home" | "work" | "info" | "project" | "other"

/**
 * How it moves: on; held where it is, as the visitor paused it; or none, on a
 * still made for reduced motion.
 */
export type Motion = "on" | "held" | "none"

/** A character cell, against the site's own. */
const COARSE = 2

/** Frames of the picture per second, while nothing is dragged. */
const FPS = 24
const RAMP = " .:-=+*#%@"
const LEVELS = 7
/** Texels to one side of the page's random numbers. */
const NOISE_SIDE = 128
/** This many frames in a row over `LATE` ms, and a weak GPU draws half the pixels. */
const PATIENCE = 24
const LATE = 45

/**
 * The star's place (in shares of the viewport from its middle), its width
 * (a share of the shorter side) and how much light reaches the page.
 */
type Shot = { x: number; y: number; size: number; light: number }

/**
 * Home, the star is in the middle. On every other page it waits at one side
 * (-1 left, 1 right), half out of frame, and lights the page from there.
 */
const HOME = { wide: 0.6, tall: 0.74 }
const ASIDE: Record<Exclude<View, "home">, { side: number; y: number }> = {
  work: { side: -1, y: -0.02 },
  project: { side: -1, y: 0.06 },
  info: { side: 1, y: 0.02 },
  other: { side: 1, y: 0.06 },
}
const ASIDE_SIZE = 0.62
const ASIDE_LIGHT = 0.9

/** Half the text column by the page's width (lib/layout.ts). */
const columnOf = (width: number) =>
  width < 640 ? width / 2 : width < 1024 ? 288 : width < 1536 ? 384 : 512

/**
 * How fast the star follows the page: it is 98% there after half a second.
 * A spring, so a page change on the way turns it around without a jolt.
 */
const PULL = 12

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
uniform vec3 uKey[3];
uniform vec3 uFill[3];
uniform vec3 uThird;
vec3 warmRamp(float t) {
  vec3 c = mix(uKey[0] * 0.13, uKey[0], smoothstep(0.0, 0.35, t));
  return mix(mix(c, uKey[1], smoothstep(0.25, 0.68, t)), uKey[2], smoothstep(0.66, 1.0, t));
}
vec3 coolRamp(float t) {
  vec3 c = mix(uFill[0] * 0.17, uFill[0], smoothstep(0.0, 0.35, t));
  return mix(mix(c, uFill[1], smoothstep(0.25, 0.68, t)), uFill[2], smoothstep(0.66, 1.0, t));
}
vec3 over(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - clamp(b, 0.0, 1.0)); }
`

const STAR_VERTEX = `${HEAD}
layout(location = 0) in vec3 aPoint;
layout(location = 1) in vec3 aNormal;
uniform mat3 uTurn;
uniform vec4 uPlace; // middle and half width in clip space, per axis
uniform float uFar;
out vec3 vBody;
out vec3 vNormal;
out vec3 vSpace;
void main() {
  vBody = aPoint;
  vNormal = aNormal;
  vSpace = uTurn * aPoint;
  float w = 1.0 - vSpace.z / uFar;
  gl_Position = vec4(uPlace.xy * w + vSpace.xy * uPlace.zw, -vSpace.z * 0.25 * w, w);
}`

const STAR_FRAGMENT = `${HEAD}${NOISE}${LIGHTS}
in vec3 vBody;
in vec3 vNormal;
in vec3 vSpace;
uniform mat3 uTurn;
uniform vec3 uWarm;
uniform vec3 uCool;
out vec4 color;
void main() {
  vec3 n = normalize(vNormal);
  // The surface is worn, not polished: fine streaks run along it.
  vec3 q = vBody * vec3(3.2, 3.2, 3.0);
  float cloud = fbm(q + 4.0);
  float streak = fbm(vec3(vBody.x * 5.0 + cloud * 3.0, vBody.y * 15.0 + cloud * 5.0, vBody.z * 9.0));
  n = normalize(uTurn * normalize(n + (vec3(cloud, streak, fbm(q + 31.0)) - 0.5) * 0.16));
  float worn = mix(1.0, 0.62 + 0.76 * mix(cloud, streak, 0.55), 0.6);
  // Two lamps close to the star: its flat face runs from one light to the
  // other, and its edges and walls catch them.
  vec3 toWarm = uWarm * vec3(1.75, 1.75, 0.0) + vec3(0.0, 0.0, 1.05) - vSpace;
  vec3 toCool = uCool * vec3(1.75, 1.75, 0.0) + vec3(0.0, 0.0, 0.85) - vSpace;
  float w = pow(max(dot(n, normalize(toWarm)), 0.0), 1.25) * min(2.6 / dot(toWarm, toWarm), 1.25) * worn;
  float c = pow(max(dot(n, normalize(toCool)), 0.0), 1.25) * min(2.3 / dot(toCool, toCool), 1.25) * worn;
  // The third colour comes back from below, off to one side of both.
  vec3 back = normalize(vec3(uWarm.y, -uWarm.x, 0.0) * sign(uWarm.x + 1e-3) + vec3(0.0, 0.0, 0.12));
  float bounce = pow(max(dot(n, back), 0.0), 1.6) * worn * 0.95;
  vec3 body = over(over(warmRamp(w), coolRamp(c) * 0.95), uThird * bounce);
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
uniform sampler2D uBody;   // the star itself, soft
uniform sampler2D uGrain;
uniform sampler2D uNoise;  // even random numbers
uniform sampler2D uAtlas;
uniform vec2 uSize;       // the page in CSS pixels
uniform vec2 uCell;
uniform vec4 uShot;       // the star's middle and half width in CSS pixels, and the light
uniform vec2 uAxis;       // from the cool side to the warm side
uniform float uIn;
uniform ivec2 uShift;      // this frame's place in the grain
uniform float uGrainScale;
uniform float uTime;
uniform float uHome;       // 1 at home, 0 on the other pages, between on the way
uniform float uText;       // 1 where the page has text over the film
uniform vec3 uTint;        // the dark of the page, from the colours
uniform float uColumn;     // half the text column, 0 where there is none
out vec4 color;

// Four smooth noises at once, one blob to a unit.
vec4 soft(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return texture(uNoise, (i + f + 0.5) / float(NOISE_SIDE));
}

void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  vec2 d = p - uShot.xy;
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
  float home = clamp(uHome, 0.0, 1.0);
  float text = clamp(uText, 0.0, 1.0) * (uColumn > 0.0 ? 1.0 - smoothstep(uColumn - 60.0, uColumn + 120.0, abs(p.x - uSize.x * 0.5)) : 1.0);
  if (uColumn > 0.0) light *= 1.0 - 0.45 * text;
  // So does the text in the corners, on the top and bottom lines.
  text = max(text, clamp(uText, 0.0, 1.0) * (1.0 - smoothstep(64.0, 120.0, min(p.y, uSize.y - p.y))));
  vec3 page = uTint;
  page = over(page, far.rgb * 0.55 * light + glow.rgb * 0.18 * light);
  // Out of frame, the star still lights its corner of the page.
  float reach = exp(-max(r - 0.9, 0.0) * 1.25) * (1.0 - home);
  page = over(page, mix(coolRamp(0.42), warmRamp(0.40), warm) * reach * 0.9 * light);
  vec2 at = floor(p / uCell);
  vec2 mid = (at + 0.5) * uCell / uSize;
  vec4 cell = texture(uStar, vec2(mid.x, 1.0 - mid.y));
  float drawn = 0.0;
  // The body under the letters is one surface, so no cell shows as a box.
  vec4 body = texture(uBody, vUv);
  page = over(page * (1.0 - 0.2 * body.a), body.rgb * 0.20 * uIn);
  if (cell.a > 0.5) {
    float lum = dot(cell.rgb, vec3(0.30, 0.59, 0.11));
    float g = clamp(floor(pow(lum, 0.62) * 9.6 + 0.8), 1.0, 9.0);
    vec2 inCell = fract(p / uCell);
    float ink = texture(uAtlas, vec2((g + inCell.x) / 10.0, inCell.y)).r;
    vec3 tone = cell.rgb / max(max(cell.r, cell.g), max(cell.b, 0.05));
    vec3 lit = mix(cell.rgb, tone, 0.42 + 0.3 * lum) * (0.72 + 0.62 * sqrt(lum));
    page = mix(page, lit, ink * 0.94 * uIn);
    drawn = ink * uIn;
  }
  // However the star turns, the light behind text stays under a ceiling that
  // keeps the dimmest text above 7:1 (scripts/check-contrast.mjs).
  // Measured as contrast is, in linear light, so no hue slips past it.
  float lum = max(dot(pow(page, vec3(2.2)), vec3(0.2126, 0.7152, 0.0722)), 1e-6);
  float most = 0.009 * (1.0 - exp(-lum / 0.009));
  page *= mix(1.0, pow(most / lum, 1.0 / 2.2), text);
  // Grain. Clusters and quiet spots drift slowly; the grains in them change
  // with every frame of film, but hold still behind text.
  float l = clamp(dot(page, vec3(0.2126, 0.7152, 0.0722)) - 0.03, 0.0, 1.0);
  if (l > 0.0) {
    vec2 q = mat2(0.819, 0.574, -0.574, 0.819) * p;
    vec4 wide = soft(q / 74.0);
    vec4 near = soft(q.yx / 17.0 + 0.37);
    vec2 now = vec2(cos(uTime * 0.11), sin(uTime * 0.11));
    float crowd = 0.5 + dot(0.6 * wide.xy + 0.4 * near.xy - 0.5, now);
    float cluster = 0.45 + 1.1 * smoothstep(0.18, 0.82, crowd);
    ivec2 spot = ivec2(gl_FragCoord.xy) + (text > 0.1 + 0.4 * (wide.z + near.z) ? ivec2(0) : uShift);
    // Patches of no fixed shape each read the tile from a place of their own,
    // so it does not show as a tile.
    spot += ivec2(texelFetch(uNoise, ivec2(wide.zw * 6.0) + 11, 0).xy * float(GRAIN_SIDE));
    vec4 grain = texelFetch(uGrain, spot & (GRAIN_SIDE - 1), 0);
    // Fine and close in the light, larger and further apart toward its edge.
    float fine = clamp(1.45 * pow(l, 0.72) * cluster, 0.02, 0.74);
    float coarse = 0.26 * smoothstep(0.012, 0.07, l) * (1.0 - 0.75 * smoothstep(0.12, 0.42, l)) * cluster * cluster;
    // The three layers of colour film do not start at quite the same light.
    vec3 lean = 1.0 + 0.07 * vec3(1.0, -0.4, -1.0) * (grain.b * 2.0 - 1.0);
    vec3 lit = step(vec3(grain.r), fine * lean) * (0.65 + 1.05 * grain.b * grain.b) / fine;
    // One coarse grain in 5 is a dark one.
    lit = mix(lit, vec3(grain.a < 0.2 ? 0.1 : 1.6 + 1.6 * grain.a), step(grain.g, coarse));
    // Both average to 1, so the grain moves the light about and adds none.
    lit /= 1.0 + 1.07 * coarse;
    // Where grains are few they would shine too bright, so they carry less.
    float strength = uGrainScale * min(1.0, l / 0.02) * min(1.0, fine / 0.24) * (1.0 - 0.8 * drawn) * (1.0 - 0.6 * text) * uIn;
    // In light, near enough: a square and its root.
    page = sqrt(page * page * mix(vec3(1.0), lit, strength));
  }
  // No grain behind text is lighter than its contrast allows.
  float peak = dot(pow(max(page, 0.0), vec3(2.2)), vec3(0.2126, 0.7152, 0.0722));
  page *= mix(1.0, pow(min(1.0, 0.021 / max(peak, 1e-6)), 1.0 / 2.2), text);
  // The dark has no grain to hide the steps between two shades: a still
  // dither of one step does, too faint to see.
  page += (texelFetch(uNoise, ivec2(gl_FragCoord.xy) & (NOISE_SIDE - 1), 0).rgb - 0.5) * 1.6 / 255.0;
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
  private grain: WebGLTexture
  private noise: WebGLTexture
  private atlas: WebGLTexture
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
  private grained = false
  /** Screen pixels to one side of a pixel of the film. */
  private coarse = 1
  private beat = 0
  private late = 0
  private cell = { width: 8, height: 12 }
  private view: View = "home"
  private shot: Shot | null = null
  private offset: [number, number] = [0, 0]
  private home = 1
  private text = 0
  /** The speed of each part of the shot, and of `home`. */
  private speed = { x: 0, y: 0, size: 0, light: 0, home: 0 }
  private motion = true
  /** 1 while the star may stand turned, 0 for the still. */
  private sway = 1
  /** How far the colours are behind the clock, after a pause. */
  private behind = 0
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
  /** A fixed place on the loop of colours, for reduced motion and pictures. */
  pinned: number | null = null
  private palette!: Palette
  /** How much of the light the grain carries, 0 to 1. */
  strength = GRAIN.strength
  /** How far the screen saver has carried the star, in CSS pixels. */
  carried: (() => readonly [number, number]) | null = null
  /** Called after each frame, for layers that copy a part of it. */
  onDraw: (() => void) | null = null

  constructor(
    readonly canvas: HTMLCanvasElement,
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
      star: this.program(STAR_VERTEX, STAR_FRAGMENT),
      down: this.program(SCREEN_VERTEX, DOWN_FRAGMENT),
      up: this.program(SCREEN_VERTEX, UP_FRAGMENT),
      page: this.program(
        SCREEN_VERTEX,
        PAGE_FRAGMENT.replaceAll("GRAIN_SIDE", `${GRAIN_SIDE}`).replaceAll(
          "NOISE_SIDE",
          `${NOISE_SIDE}`
        )
      ),
    }
    this.mesh = this.build()
    this.grain = this.texture(gl.NEAREST, gl.REPEAT)
    this.noise = this.texture(gl.LINEAR, gl.REPEAT)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      NOISE_SIDE,
      NOISE_SIDE,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      Uint8Array.from(
        { length: NOISE_SIDE ** 2 * 4 },
        () => Math.random() * 256
      )
    )
    this.atlas = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE)
    canvas.addEventListener("pointerdown", this.onDown)
    canvas.addEventListener("pointermove", this.onMove)
    canvas.addEventListener("pointerup", this.onUp)
    canvas.addEventListener("pointercancel", this.onUp)
    canvas.addEventListener("touchstart", this.onTouch, { passive: false })
    window.addEventListener("pointermove", this.onHover, { passive: true })
    document.addEventListener("visibilitychange", this.onVisible)
  }

  setView(view: View) {
    this.view = view
    this.start()
  }

  /**
   * Without motion the colours stay on the set nearest to now. Held, the
   * picture stops as it is, and goes on from there.
   */
  setMotion(motion: Motion) {
    this.motion = motion === "on"
    if (motion === "none") {
      this.sway = 0
      this.pinned ??= Math.round(placeAt(Date.now()))
    } else {
      this.sway = 1
      const now = this.place()
      if (motion === "held") this.pinned = now
      else if (this.pinned !== null) {
        // The clock went on without it: catch up the shorter way round.
        const gap = now - placeAt(Date.now())
        this.behind = gap - SETS * Math.round(gap / SETS)
        this.pinned = null
      }
    }
    this.start()
  }

  /** Where the colours are on their loop. */
  private place() {
    return this.pinned ?? placeAt(Date.now()) + this.behind
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas
    if (!width || !height) return
    this.width = width
    this.height = height
    // Characters need every pixel; a soft picture does not.
    // One pixel of the film is one of the screen's, or 2 by 2 of them on a
    // weak GPU: anything between would blur the grain.
    const dpr = (window.devicePixelRatio || 1) / this.coarse
    this.canvas.style.imageRendering = this.coarse > 1 ? "pixelated" : ""
    if (dpr !== this.dpr || !this.grained) this.scatter(dpr)
    this.dpr = dpr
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
    const cell = cellSize(width, 0.6)
    this.cell = {
      width: Math.round(cell.width * COARSE * 2) / 2,
      height: Math.round(cell.width * COARSE * 1.45),
    }
    this.drawAtlas()
    this.start()
  }

  /** Lay the grain, sized for this screen's pixels. */
  private scatter(dpr: number) {
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, this.grain)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      GRAIN_SIDE,
      GRAIN_SIDE,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      grainTile(dpr)
    )
    this.grained = true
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
    ctx.font = `600 ${Math.round(h * 0.88)}px ${this.family}`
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
    this.last = this.beat = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    window.removeEventListener("pointermove", this.onHover)
    document.removeEventListener("visibilitychange", this.onVisible)
    this.canvas.removeEventListener("pointerdown", this.onDown)
    this.canvas.removeEventListener("pointermove", this.onMove)
    this.canvas.removeEventListener("pointerup", this.onUp)
    this.canvas.removeEventListener("pointercancel", this.onUp)
    this.canvas.removeEventListener("touchstart", this.onTouch)
    this.onDraw = null
  }

  /** A hidden tab draws nothing at all. */
  private onVisible = () => {
    if (document.hidden) cancelAnimationFrame(this.raf)
    else this.start()
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick)
    if (!this.width) return
    this.late = now - this.beat > LATE ? this.late + 1 : 0
    this.beat = now
    if (this.late > PATIENCE && this.coarse === 1 && this.dpr >= 2) {
      this.coarse = 2
      this.resize()
      return
    }
    const want = this.want()
    const moving =
      !this.shot ||
      far(this.shot, want) ||
      Math.abs(this.speed.x) + Math.abs(this.speed.y) > 2e-3 ||
      this.shown < 1
    const frame = Math.floor((now / 1000) * GRAIN.fps)
    // The star sways at film rate too, and follows a hand at the screen's.
    const [away, down] = this.carried?.() ?? [0, 0]
    const held =
      !!this.drag || Math.hypot(...this.spin) > 1e-2 || !!away || !!down
    if (this.motion && !moving && !held && now - this.last < 1000 / FPS - 4)
      return
    // Away from the home the star turns at film rate, with the grain.
    if (
      this.motion &&
      this.view !== "home" &&
      !moving &&
      frame === this.grainFrame
    )
      return
    // The fade keeps its time where frames are slow. A frame's own time can
    // be earlier than the start() before it, and time must not run back: the
    // easing below would then run away from its goal, and the grain with it.
    const gone = Math.max(0, now - this.last) / 1000
    const dt = Math.min(0.1, gone)
    this.last = now
    if (frame !== this.grainFrame && this.motion) {
      this.grainFrame = frame
      this.shift = [Math.random(), Math.random()].map((v) =>
        Math.floor(v * GRAIN_SIDE)
      ) as [number, number]
    }
    const home = this.view === "home" ? 1 : 0
    // The first frame is already the page's own, not on its way from home.
    if (!this.shot) {
      this.shot = { ...want }
      this.home = home
      this.text = 1 - home
    }
    this.offset = [away, down]
    if (this.motion) {
      const { shot, speed } = this
      for (const key of ["x", "y", "size", "light"] as const)
        [shot[key], speed[key]] = follow(shot[key], speed[key], want[key], dt)
      const [to, rate] = follow(this.home, speed.home, home, dt)
      this.home = Math.min(1, Math.max(0, to))
      speed.home = rate
      // Text is there at once, so its shade is too: the star passes under it.
      this.text += (1 - home - this.text) * (1 - Math.exp(-30 * dt))
    } else {
      this.shot = { ...want }
      this.home = home
      this.text = 1 - home
    }
    this.shown = this.motion ? Math.min(1, this.shown + gone / 0.9) : 1
    if (this.motion) {
      this.time += dt
      this.behind *= Math.exp(-0.7 * dt)
    }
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
    const { gl, programs, star, width, height } = this
    const shot = this.shot!
    const middle = [
      (0.5 + shot.x) * width + this.offset[0],
      (0.5 + shot.y) * height + this.offset[1],
    ] as const
    this.palette = paletteAt(this.place())
    const size = (Math.min(width, height) * shot.size) / 2
    const { sway } = this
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
    gl.uniform3f(s("uWarm"), ...toward(axis[0], axis[1], 0.12))
    gl.uniform3f(s("uCool"), ...toward(-axis[0], -axis[1], 0.08))
    this.paint(s)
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
    this.sample(2, this.up[3]!.texture, u("uFar"))
    this.sample(3, this.grain, u("uGrain"))
    this.sample(4, this.atlas, u("uAtlas"))
    this.sample(5, this.down[2]!.texture, u("uBody"))
    this.sample(6, this.noise, u("uNoise"))
    gl.uniform2f(u("uSize"), width, height)
    gl.uniform2f(u("uCell"), this.cell.width, this.cell.height)
    gl.uniform4f(u("uShot"), middle[0], middle[1], size, shot.light)
    gl.uniform2f(u("uAxis"), ...axis)
    const shown = this.shown
    gl.uniform1f(u("uIn"), shown * shown * (3 - 2 * shown))
    gl.uniform2i(u("uShift"), ...this.shift)
    gl.uniform1f(u("uTime"), this.time)
    gl.uniform1f(u("uGrainScale"), this.strength)
    gl.uniform1f(u("uHome"), this.home)
    gl.uniform1f(u("uText"), this.text)
    this.paint(u)
    const { fill } = this.palette
    gl.uniform3f(u("uTint"), ...(fill[0].map((v) => 0.01 + v * 0.05) as Vec3))
    // A phone's column fills the screen.
    gl.uniform1f(u("uColumn"), width < 640 ? 0 : columnOf(width))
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

  private paint(at: Program["at"]) {
    const { gl } = this
    const { key, fill, third } = this.palette
    gl.uniform3fv(at("uKey"), key.flat())
    gl.uniform3fv(at("uFill"), fill.flat())
    gl.uniform3f(at("uThird"), ...third)
  }

  private build() {
    const { gl } = this
    const { points, faces } = starMesh()
    const array = gl.createVertexArray()!
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)
    for (const at of [0, 1]) {
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 24, at * 12)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW)
    gl.bindVertexArray(null)
    return { array, count: faces.length }
  }

  /**
   * Stop at one moment, for pictures that compare: the same turn, light and
   * grain every time. `front` faces the star forward, as the logo is.
   */
  still(time: number, front = false, place = this.pinned) {
    cancelAnimationFrame(this.raf)
    this.shot = { ...this.want() }
    this.home = this.view === "home" ? 1 : 0
    this.text = 1 - this.home
    this.shown = 1
    this.time = time
    this.pinned = place
    this.turn = [0, 0, 0, 1]
    this.angle = 2.5
    this.shift = [154, 358]
    const { sway } = this
    if (front) this.sway = 0
    this.draw()
    this.sway = sway
  }

  /** The shot this page asks for. */
  private want(): Shot {
    const { view, width, height } = this
    if (view === "home")
      return {
        x: 0,
        y: 0,
        size: width > height ? HOME.wide : HOME.tall,
        light: 1,
      }
    const { side, y } = ASIDE[view]
    // Half of it shows where the margin has room; a narrow margin pushes it
    // out until it clears the text.
    const half = (Math.min(width, height) * ASIDE_SIZE) / 2
    const margin = width / 2 - columnOf(width)
    const out = Math.max(0, half * 1.05 - margin)
    return {
      x: side * (0.5 + out / width),
      y,
      size: ASIDE_SIZE,
      light: ASIDE_LIGHT,
    }
  }

  /** The part of the page the star covers; the screen saver bounces it. */
  box() {
    const { x, y, size } = this.want()
    const half = (Math.min(this.width, this.height) * size) / 2
    const left = (0.5 + x) * this.width - half
    const top = (0.5 + y) * this.height - half * 0.9
    return new DOMRect(left, top, half * 2, half * 1.8)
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

/**
 * One step of a critically damped spring from `at`, moving at `speed`, to
 * `goal`. It is the exact motion, so a slow frame lands where many quick ones
 * would.
 */
function follow(at: number, speed: number, goal: number, dt: number) {
  const gap = at - goal
  const push = speed + PULL * gap
  const fade = Math.exp(-PULL * dt)
  return [
    goal + (gap + push * dt) * fade,
    (speed - PULL * push * dt) * fade,
  ] as const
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
