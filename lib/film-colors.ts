/**
 * The film's colours (#294): two lights that pull against each other, each
 * dim, middle and bright, and a third that bounces back between them. The
 * sets come from the style library (dev.zyx.tw/style-library), and differ in
 * depth and strength, not in hue alone. The light drifts from one to the next
 * and round again.
 */
export type Rgb = [number, number, number]
export type Palette = {
  key: [Rgb, Rgb, Rgb]
  fill: [Rgb, Rgb, Rgb]
  third: Rgb
}

/**
 * In this order the warm light goes back and forth between purple and green
 * by way of red and yellow. Going round the whole wheel, it would have to
 * pass the cool light's blue, and for a while the picture would be one hue.
 */
const PALETTES: Record<string, Palette> = {
  /** The reels, and Pushed film: desert orange against sky, lilac between. */
  ember: {
    key: [
      [0.46, 0.1, 0.18],
      [0.95, 0.42, 0.2],
      [1.0, 0.78, 0.54],
    ],
    fill: [
      [0.1, 0.14, 0.42],
      [0.16, 0.42, 0.84],
      [0.58, 0.84, 0.88],
    ],
    third: [0.74, 0.46, 0.92],
  },
  /** Memphis: pink against teal, pale and bright, a little sun. */
  reef: {
    key: [
      [0.64, 0.24, 0.41],
      [1.0, 0.48, 0.67],
      [1.0, 0.88, 0.92],
    ],
    fill: [
      [0.06, 0.42, 0.41],
      [0.18, 0.77, 0.71],
      [0.78, 1.0, 0.95],
    ],
    third: [1.0, 0.82, 0.25],
  },
  /** The interface's purple (#c77dff) in front, sea green behind, a warm lamp. */
  violet: {
    key: [
      [0.3, 0.1, 0.52],
      [0.78, 0.49, 1.0],
      [0.94, 0.84, 1.0],
    ],
    fill: [
      [0.02, 0.13, 0.18],
      [0.06, 0.44, 0.47],
      [0.44, 0.82, 0.74],
    ],
    third: [1.0, 0.58, 0.3],
  },
  /** Ukiyo-e: faded red against indigo and grey blue, paper between. */
  woodblock: {
    key: [
      [0.29, 0.12, 0.1],
      [0.77, 0.33, 0.23],
      [0.91, 0.8, 0.69],
    ],
    fill: [
      [0.08, 0.15, 0.25],
      [0.24, 0.39, 0.53],
      [0.66, 0.76, 0.8],
    ],
    third: [0.91, 0.86, 0.75],
  },
  /** The star's old yellow (#ffe04a) alone in the dark, over Duotone's ink blue. */
  honey: {
    key: [
      [0.42, 0.26, 0.0],
      [1.0, 0.88, 0.29],
      [1.0, 0.96, 0.72],
    ],
    fill: [
      [0.04, 0.06, 0.23],
      [0.1, 0.16, 0.61],
      [0.49, 0.55, 0.94],
    ],
    third: [0.85, 0.28, 0.11],
  },
  /** Psychedelic: green against deep purple, hot pink at the seam. */
  aurora: {
    key: [
      [0.04, 0.29, 0.18],
      [0.12, 0.72, 0.42],
      [0.71, 1.0, 0.69],
    ],
    fill: [
      [0.16, 0.07, 0.38],
      [0.35, 0.18, 0.77],
      [0.73, 0.61, 1.0],
    ],
    third: [0.94, 0.13, 0.56],
  },
}

/** How many sets there are; a place on the loop runs from 0 to this. */
export const SETS = Object.keys(PALETTES).length

/** Seconds from one set to the next: 3 minutes for the loop. */
const PACE = 30

/**
 * Where the loop is, by the clock alone: a reload, another page and another
 * tab all show the same colours. It lingers a little at each set.
 */
export function placeAt(ms: number) {
  const at = (ms / 1000 / PACE) % SETS
  const turn = 2 * Math.PI
  return at - (0.4 * Math.sin(at * turn)) / turn
}

/** The grain of the film, which lies over the picture and never over text. */
export const GRAIN = {
  /** A clump's width against 2 CSS pixels; a phone is held nearer. */
  size: { screen: 2, phone: 1.5 },
  /** How far it moves a mid tone, in steps of 255. */
  strength: 14,
  /** New grain this many times a second, as film. */
  fps: 12,
}

type Oklch = { l: number; c: number; h: number }
/**
 * A colour as a mix of black, white and the strongest colour of its hue.
 * Mixed this way, green turns to orange through a bright yellow; mixed by
 * plain lightness it would pass a muddy olive.
 */
type Mix = { pure: number; white: number; h: number }

const linear = (v: number) =>
  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
const gamma = (v: number) =>
  v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055

function toOklch(rgb: Rgb): Oklch {
  const [r, g, b] = rgb.map(linear) as Rgb
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(x, y),
    h: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
  }
}

function toRgb({ l, c, h }: Oklch): Rgb {
  const x = c * Math.cos((h * Math.PI) / 180)
  const y = c * Math.sin((h * Math.PI) / 180)
  const a = (l + 0.3963377774 * x + 0.2158037573 * y) ** 3
  const b = (l - 0.1055613458 * x - 0.0638541728 * y) ** 3
  const d = (l - 0.0894841775 * x - 1.291485548 * y) ** 3
  return [
    4.0767416621 * a - 3.3077115913 * b + 0.2309699292 * d,
    -1.2684380046 * a + 2.6097574011 * b - 0.3413193965 * d,
    -0.0041960863 * a - 0.7034186147 * b + 1.707614701 * d,
  ].map((v) => gamma(Math.min(1, Math.max(0, v)))) as Rgb
}

/** The strongest colours a screen has: once round the RGB cube. */
const RIM = Array.from({ length: 720 }, (_, i) => {
  const at = i / 120
  const rise = (from: number) =>
    Math.min(1, Math.max(0, 2 - Math.abs(((at - from + 9) % 6) - 3)))
  return toOklch([rise(0), rise(2), rise(4)])
})

/** Degrees from one hue to another, the short way. */
const turnTo = (from: number, to: number) => ((to - from + 540) % 360) - 180

/**
 * The strongest colour of each degree of hue, averaged with its neighbours.
 * The rim itself folds back at blue, where a slow drift would jump; and its
 * greens glare next to every set here, so they give up a quarter.
 */
const STRONGEST = Array.from({ length: 360 }, (_, h) => {
  let sum = 0
  let l = 0
  let c = 0
  for (const one of RIM) {
    const near = Math.exp(-((turnTo(h, one.h) / 7) ** 2) / 2)
    sum += near
    l += one.l * near
    c += one.c * near
  }
  const green = Math.exp(-((turnTo(h, 132) / 20) ** 2) / 2)
  return { l: l / sum, c: (c / sum) * (1 - 0.25 * green) }
})

function strongest(h: number) {
  const a = STRONGEST[Math.floor(h) % 360]!
  const b = STRONGEST[(Math.floor(h) + 1) % 360]!
  const t = h % 1
  return { l: a.l + (b.l - a.l) * t, c: a.c + (b.c - a.c) * t }
}

function toMix(rgb: Rgb): Mix {
  const { l, c, h } = toOklch(rgb)
  const top = strongest(h)
  const pure = c / top.c
  return { pure, white: l - pure * top.l, h }
}

function between(a: Mix, b: Mix, t: number): Rgb {
  const h = (a.h + turnTo(a.h, b.h) * t + 360) % 360
  const pure = a.pure + (b.pure - a.pure) * t
  const top = strongest(h)
  return toRgb({
    l: pure * top.l + a.white + (b.white - a.white) * t,
    c: pure * top.c,
    h,
  })
}

const STOPS = Object.values(PALETTES).map(({ key, fill, third }) =>
  [...key, ...fill, third].map(toMix)
)

/** The colours at a place on the loop; each of the 7 travels on its own. */
export function paletteAt(place: number): Palette {
  const at = ((place % SETS) + SETS) % SETS
  const from = STOPS[Math.floor(at)]!
  const to = STOPS[(Math.floor(at) + 1) % SETS]!
  const [a, b, c, d, e, f, g] = from.map((one, i) =>
    between(one, to[i]!, at % 1)
  ) as [Rgb, Rgb, Rgb, Rgb, Rgb, Rgb, Rgb]
  return { key: [a, b, c], fill: [d, e, f], third: g }
}
