/**
 * The film's colours (#294): two lights that pull against each other, each
 * dim, middle and bright, and a third that bounces back between them. The
 * sets come from the style library (dev.zyx.tw/style-library), and differ in
 * depth and strength, not in hue alone.
 */
export type Rgb = [number, number, number]
export type Palette = {
  key: [Rgb, Rgb, Rgb]
  fill: [Rgb, Rgb, Rgb]
  third: Rgb
}

export const PALETTES = {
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
} satisfies Record<string, Palette>

export type ColorName = keyof typeof PALETTES
