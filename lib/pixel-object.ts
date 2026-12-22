import { GRAIN, paletteAt, placeAt, type Rgb } from "@/lib/film-colors"

/**
 * Small objects drawn the way the star map is drawn (components/star-map.tsx):
 * a low canvas of square pixels, 2 CSS pixels each, with lines stepped one
 * pixel at a time and dotted by painting one pixel in `every`. Each pixel
 * keeps how near it is, so a part hides what is behind it whatever the order
 * the parts are written in. The paper between the lines is left clear, so the
 * page shows through and the object needs no frame.
 *
 * The object stands in the star's light (lib/film-colors.ts): its left sides
 * face the warm lamp and its right sides the cool one, its lines run from one
 * to the other, the sign that moves is the light at full strength, and film
 * grain lies over all of it.
 *
 * An object is a list of parts, in any order. x is across, y is toward the
 * viewer and z is up; a unit is about a body's width. Every object is seen
 * from the same place and stands in the same ring on the ground.
 */

/** CSS pixels per square pixel, as the star map. */
const PIXEL = 2

const PAPER = 0
/** The ground, the stars and what matters less. */
export const DIM = 1
/** The body. */
export const INK = 2
/** The one sign that moves. */
export const MARK = 3
/** The sides of a body, by the way they face: the lamps, and up. */
const WARM = 4
const COOL = 5
const UP = 6

type Color = typeof DIM | typeof INK | typeof MARK

/** A rectangle outlined on a face, in the face's own 0 to 1 coordinates. */
export type Outline = [
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  color: Color,
  every?: number,
]

type Faces = { front?: Outline[] }

type Part =
  | { kind: "box"; from: Point; to: Point; color: Color; faces: Faces }
  | {
      kind: "dome"
      at: Point
      radius: number
      tall: number
      layers: number
      color: Color
    }
  | { kind: "ring"; at: Point; radius: number; color: Color; every: number }
  | {
      kind: "line"
      from: Point
      to: Point
      color: Color
      every: number
      phase: number
    }

type Point = [x: number, y: number, z: number]
type Flat = [x: number, y: number]

export type PixelObject = {
  /** How tall it stands, so it and its ring are centered together. */
  tall: number
  /** Its parts at `time` seconds after it came on stage. */
  parts: (time: number) => Part[]
}

export function box(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  color: Color,
  faces: Faces = {}
): Part {
  return { kind: "box", from: [x0, y0, z0], to: [x1, y1, z1], color, faces }
}

/** A cube of side `side` standing at (x, y, z). */
export function cube(
  x: number,
  y: number,
  z: number,
  side: number,
  color: Color
): Part {
  const half = side / 2
  return box(x - half, y - half, z, x + half, y + half, z + side, color)
}

/** Rings laid one on another. */
export function dome(
  x: number,
  y: number,
  z: number,
  radius: number,
  tall: number,
  layers: number,
  color: Color
): Part {
  return { kind: "dome", at: [x, y, z], radius, tall, layers, color }
}

/** A flat circle, one pixel in `every`. */
export function ring(
  x: number,
  y: number,
  z: number,
  radius: number,
  color: Color,
  every = 1
): Part {
  return { kind: "ring", at: [x, y, z], radius, color, every }
}

/** A line, one pixel in `every`, starting `phase` pixels in. */
export function line(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  color: Color,
  every = 1,
  phase = 0
): Part {
  return {
    kind: "line",
    from: [x0, y0, z0],
    to: [x1, y1, z1],
    color,
    every,
    phase,
  }
}

/** A point on the canvas, and how near the viewer it is. */
type Spot = { x: number; y: number; d: number }

/** How far a line sits in front of the face it is drawn on. */
const BIAS = 0.03

class Screen {
  readonly cells: Uint8Array
  private readonly near: Float32Array

  constructor(
    readonly width: number,
    readonly height: number
  ) {
    this.cells = new Uint8Array(width * height)
    this.near = new Float32Array(width * height)
  }

  clear() {
    this.cells.fill(PAPER)
    this.near.fill(-Infinity)
  }

  private put(x: number, y: number, color: number, d: number) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    const i = y * this.width + x
    if (d < this.near[i]!) return
    this.cells[i] = color
    this.near[i] = d
  }

  /** A line as square pixels (Bresenham). */
  line(a: Spot, b: Spot, color: number, every = 1, phase = 0) {
    let x = Math.round(a.x)
    let y = Math.round(a.y)
    const endX = Math.round(b.x)
    const endY = Math.round(b.y)
    const dx = Math.abs(endX - x)
    const dy = -Math.abs(endY - y)
    const stepX = x < endX ? 1 : -1
    const stepY = y < endY ? 1 : -1
    const steps = Math.max(dx, -dy) || 1
    let error = dx + dy
    let count = 0
    for (;;) {
      if ((count + phase) % every === 0)
        this.put(x, y, color, a.d + ((b.d - a.d) * count) / steps + BIAS)
      count++
      if (x === endX && y === endY) break
      const twice = error * 2
      if (twice >= dy) {
        error += dy
        x += stepX
      }
      if (twice <= dx) {
        error += dx
        y += stepY
      }
    }
  }

  loop(points: Spot[], color: number, every?: number) {
    for (const [a, b] of edges(points)) this.line(a, b, color, every)
  }

  /** A flat convex shape filled with one color. */
  fill(points: Spot[], color: number) {
    // How near any pixel of its plane is: d = A x + B y + C.
    const [p, q] = points
    const r = points[Math.ceil(points.length / 2)]
    if (!p || !q || !r) return
    const det = (q.x - p.x) * (r.y - p.y) - (r.x - p.x) * (q.y - p.y)
    // Seen edge on, it covers nothing.
    if (Math.abs(det) < 0.5) return
    const A = ((q.d - p.d) * (r.y - p.y) - (r.d - p.d) * (q.y - p.y)) / det
    const B = ((q.x - p.x) * (r.d - p.d) - (r.x - p.x) * (q.d - p.d)) / det
    const C = p.d - A * p.x - B * p.y
    let top = Infinity
    let bottom = -Infinity
    for (const point of points) {
      top = Math.min(top, point.y)
      bottom = Math.max(bottom, point.y)
    }
    const sides = edges(points)
    for (let y = Math.ceil(top); y <= Math.floor(bottom); y++) {
      let left = Infinity
      let right = -Infinity
      for (const [a, b] of sides) {
        if (!((a.y <= y && b.y >= y) || (b.y <= y && a.y >= y))) continue
        // A level edge counts from end to end.
        const level = a.y === b.y
        const x = level ? a.x : a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)
        left = Math.min(left, x, level ? b.x : x)
        right = Math.max(right, x, level ? b.x : x)
      }
      for (let x = Math.round(left); x <= Math.round(right); x++)
        this.put(x, y, color, A * x + B * y + C)
    }
  }

  /** A square behind everything. */
  dot(x: number, y: number, size: number, color: number) {
    const left = Math.round(x - size / 2)
    const top = Math.round(y - size / 2)
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) this.put(left + i, top + j, color, -1e9)
  }
}

/** Each point with the one after it, going round. */
function edges(points: Spot[]) {
  return points.map((point, i): [Spot, Spot] => [
    point,
    points[(i + 1) % points.length] ?? point,
  ])
}

/** Stars that keep their place whatever the size. */
function stars(count: number, seed: number) {
  let state = seed
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
  return Array.from({ length: count }, () => ({
    x: next(),
    y: next(),
    size: next() > 0.75 ? 2 : 1,
  }))
}
const SKY = stars(10, 7)

/** Where every object is seen from: turned a little, from above. */
const TURN = 0.5
const TILT = 0.46
const RISE = Math.sqrt(1 - TILT * TILT)
const COS = Math.cos(TURN)
const SIN = Math.sin(TURN)
/** The radius of the ring on the ground. */
const GROUND = 1.25

function draw(screen: Screen, object: PixelObject, time: number) {
  const { width, height } = screen
  screen.clear()
  const unit = Math.min(width / 3.1, height / 2.25)
  const cx = width / 2
  // The object and the ring it stands in, centered together.
  const cy = height / 2 + ((object.tall * RISE - GROUND * TILT) * unit) / 2
  const at = (x: number, y: number, z: number): Spot => {
    const across = x * COS - y * SIN
    const toward = x * SIN + y * COS
    return {
      x: cx + across * unit,
      y: cy + (toward * TILT - z * RISE) * unit,
      d: toward * RISE + z * TILT,
    }
  }
  const circle = (
    x: number,
    y: number,
    z: number,
    radius: number,
    steps = 48
  ) =>
    Array.from({ length: steps }, (_, i) => {
      const angle = (i / steps) * Math.PI * 2
      return at(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z)
    })

  for (const star of SKY)
    screen.dot(star.x * width, star.y * height * 0.95, star.size, DIM)
  screen.loop(circle(0, 0, 0, GROUND), DIM, 4)

  for (const part of object.parts(time)) {
    if (part.kind === "box") {
      const [x0, y0, z0] = part.from
      const [x1, y1, z1] = part.to
      // Each side: the way it faces, and its two ends on the ground.
      const sides: [Flat, Flat, Flat, Outline[]?][] = [
        [[0, 1], [x0, y1], [x1, y1], part.faces.front],
        [
          [1, 0],
          [x1, y1],
          [x1, y0],
        ],
        [
          [0, -1],
          [x1, y0],
          [x0, y0],
        ],
        [
          [-1, 0],
          [x0, y0],
          [x0, y1],
        ],
      ]
      for (const [[faceX, faceY], [ax, ay], [bx, by], outlines = []] of sides) {
        // Only the sides that face the viewer.
        if (faceX * SIN + faceY * COS <= 0.001) continue
        const on = (u: number, v: number) =>
          at(ax + (bx - ax) * u, ay + (by - ay) * u, z0 + (z1 - z0) * v)
        const face = [on(0, 0), on(1, 0), on(1, 1), on(0, 1)]
        screen.fill(face, faceX * COS - faceY * SIN < 0 ? WARM : COOL)
        screen.loop(face, part.color)
        for (const [u0, v0, u1, v1, color, every] of outlines)
          screen.loop(
            [on(u0, v0), on(u1, v0), on(u1, v1), on(u0, v1)],
            color,
            every
          )
      }
      const top = [
        at(x0, y0, z1),
        at(x1, y0, z1),
        at(x1, y1, z1),
        at(x0, y1, z1),
      ]
      screen.fill(top, UP)
      screen.loop(top, part.color)
    } else if (part.kind === "dome") {
      const [x, y, z] = part.at
      for (let i = 0; i <= part.layers; i++) {
        const lift = (i / part.layers) * (Math.PI / 2)
        const layer = circle(
          x,
          y,
          z + part.tall * Math.sin(lift),
          Math.max(part.radius * Math.cos(lift * 0.9), 0.02),
          24
        )
        screen.fill(layer, i === part.layers ? UP : i % 2 ? COOL : WARM)
        screen.loop(layer, part.color)
      }
    } else if (part.kind === "ring") {
      screen.loop(circle(...part.at, part.radius), part.color, part.every)
    } else {
      screen.line(
        at(...part.from),
        at(...part.to),
        part.color,
        part.every,
        part.phase
      )
    }
  }
}

/**
 * The time a still object is drawn at, for reduced motion: every object's
 * sign is in view then.
 */
const STILL = 1

/** The object moves at the film's own pace. */
const FPS = 24

/**
 * A canvas that shows one object at a time, in the colours the star has now.
 * On a light ground (a window) the same colours are deep enough to read. The
 * canvas keeps to square pixels at any size.
 */
export class PixelStage {
  private readonly context: CanvasRenderingContext2D
  private readonly resize: ResizeObserver
  private screen = new Screen(1, 1)
  private image: ImageData
  private light = false
  private object: PixelObject | null = null
  private animate = false
  private start = 0
  private painted = 0
  /** When the picture started to leave, and over how long. */
  private leaving: { at: number; over: number } | null = null
  private frame = 0

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.context = canvas.getContext("2d")!
    this.image = this.context.createImageData(1, 1)
    this.measure()
    // A new size clears the canvas, so it is painted again at once.
    this.resize = new ResizeObserver(() => {
      this.measure()
      this.paint(performance.now())
    })
    this.resize.observe(canvas)
  }

  /** Put `object` on stage from its first moment, moving or still. */
  show(object: PixelObject, animate: boolean) {
    this.object = object
    this.animate = animate
    this.start = performance.now()
    this.leaving = null
    this.run()
  }

  /** Take the picture away from the bottom up over `over` milliseconds. */
  leave(over: number) {
    this.leaving = { at: performance.now(), over }
    this.run()
  }

  destroy() {
    cancelAnimationFrame(this.frame)
    this.resize.disconnect()
  }

  private measure() {
    // The size it is laid out at, whatever scale it is shown in on its way.
    const width = Math.max(1, Math.round(this.canvas.clientWidth / PIXEL))
    const height = Math.max(1, Math.round(this.canvas.clientHeight / PIXEL))
    this.canvas.width = width
    this.canvas.height = height
    this.screen = new Screen(width, height)
    this.image = this.context.createImageData(width, height)
    this.light = onLight(this.canvas)
  }

  /** Paint now, so a hidden tab still gets the picture, then keep time. */
  private run() {
    cancelAnimationFrame(this.frame)
    const tick = (now: number) => {
      if (now - this.painted >= 1000 / FPS - 4) this.paint(now)
      if (this.animate || this.leaving) this.frame = requestAnimationFrame(tick)
    }
    this.painted = 0
    tick(performance.now())
  }

  private paint(now: number) {
    const { screen, image, object } = this
    if (!object) return
    this.painted = now
    const time = this.animate ? Math.max(0, now - this.start) / 1000 : STILL
    draw(screen, object, time)
    const gone = this.leaving
      ? Math.min(1, Math.max(0, now - this.leaving.at) / this.leaving.over)
      : 0
    const kept = Math.round(screen.height * (1 - gone)) * screen.width
    // Held still, the colours keep to the nearest set, as the film's do.
    const place = placeAt(Date.now())
    const inks = inksAt(this.animate ? place : Math.round(place), this.light)
    const film = this.animate ? Math.floor((now / 1000) * GRAIN.fps) : 0
    const { width } = screen
    const data = image.data
    screen.cells.forEach((cell, i) => {
      const ink = i < kept ? inks[cell] : undefined
      // Paper has no color: the page shows through.
      if (!ink) {
        data[i * 4 + 3] = 0
        return
      }
      const x = i % width
      const y = (i - x) / width
      // From the warm lamp, up on the left, to the cool one across from it.
      const across = Math.min(
        1,
        Math.max(0, (x / width + (0.4 * y) / screen.height - 0.32) / 0.8)
      )
      const shake = 1 + (noise(x, y, film) - 0.5) * ink.grain
      for (const c of [0, 1, 2] as const)
        data[i * 4 + c] =
          255 * shake * (ink.warm[c] + (ink.cool[c] - ink.warm[c]) * across)
      data[i * 4 + 3] = 255 * ink.alpha
    })
    this.context.putImageData(image, 0, 0)
    if (gone === 1) {
      this.animate = false
      this.leaving = null
      this.object = null
    }
  }
}

/** A cell's colour under each lamp, how much of the page it hides, its grain. */
type Ink = { warm: Rgb; cool: Rgb; alpha: number; grain: number }

const mix = (a: Rgb, b: Rgb, t: number) =>
  a.map((v, i) => v + (b[i]! - v) * t) as Rgb

/** The colours at a place on the star's loop, indexed by cell. */
function inksAt(place: number, light: boolean) {
  const { key, fill, third } = paletteAt(place)
  const inks: Ink[] = []
  if (light) {
    // The dim ends of both lights, darkened: ink on paper.
    const deep = (color: Rgb) => mix(color, [0, 0, 0], 0.45)
    const [warm, cool] = [deep(key[0]), deep(fill[0])]
    inks[DIM] = { warm, cool, alpha: 0.45, grain: 0.3 }
    inks[INK] = { warm, cool, alpha: 1, grain: 0.3 }
    inks[MARK] = { warm: key[1], cool: key[1], alpha: 1, grain: 0.2 }
    inks[WARM] = { warm: key[1], cool: key[1], alpha: 0.22, grain: 0.3 }
    inks[COOL] = { warm: fill[1], cool: fill[1], alpha: 0.26, grain: 0.3 }
    inks[UP] = { warm: key[1], cool: fill[1], alpha: 0.1, grain: 0.3 }
    return inks
  }
  inks[DIM] = {
    warm: mix(key[1], key[0], 0.4),
    cool: mix(fill[1], fill[0], 0.2),
    alpha: 0.8,
    grain: 0.7,
  }
  inks[INK] = {
    warm: mix(key[1], key[2], 0.7),
    cool: mix(fill[1], fill[2], 0.7),
    alpha: 1,
    grain: 0.5,
  }
  inks[MARK] = { warm: third, cool: third, alpha: 1, grain: 0.35 }
  inks[WARM] = { warm: key[1], cool: key[0], alpha: 0.42, grain: 1.1 }
  inks[COOL] = { warm: fill[1], cool: fill[1], alpha: 0.3, grain: 1.1 }
  inks[UP] = { warm: key[2], cool: fill[2], alpha: 0.16, grain: 1.1 }
  return inks
}

/** 0 to 1, new for each pixel and each frame of the film. */
function noise(x: number, y: number, frame: number) {
  let h =
    Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(frame, 974711)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/** Whether the page's text is dark here, so the ground is light. */
function onLight(element: HTMLElement) {
  const probe = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })!
  probe.fillStyle = getComputedStyle(element)
    .getPropertyValue("--foreground")
    .trim()
  probe.fillRect(0, 0, 1, 1)
  return probe.getImageData(0, 0, 1, 1).data[1]! < 128
}
