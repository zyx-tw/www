/**
 * The film's colours (#294): two lights that pull against each other, each
 * dim, middle and bright, and a third that bounces back between them.
 */
export type Rgb = [number, number, number]
export type Palette = {
  key: [Rgb, Rgb, Rgb]
  fill: [Rgb, Rgb, Rgb]
  third: Rgb
}

export const PALETTES = {
  /** The reels: desert orange against sky, lilac between. */
  ember: {
    key: [
      [0.46, 0.1, 0.18],
      [0.95, 0.42, 0.2],
      [1, 0.78, 0.54],
    ],
    fill: [
      [0.1, 0.14, 0.42],
      [0.16, 0.42, 0.84],
      [0.58, 0.84, 0.88],
    ],
    third: [0.74, 0.46, 0.92],
  },
  /** The interface's purple in front, sea green behind, a warm lamp. */
  violet: {
    key: [
      [0.3, 0.1, 0.52],
      [0.7, 0.38, 0.97],
      [0.92, 0.79, 1],
    ],
    fill: [
      [0.03, 0.17, 0.3],
      [0.08, 0.5, 0.58],
      [0.6, 0.94, 0.84],
    ],
    third: [1, 0.58, 0.3],
  },
  /** Near the yellow it was, over dusk blue, coral between. */
  honey: {
    key: [
      [0.46, 0.22, 0.03],
      [0.98, 0.74, 0.14],
      [1, 0.94, 0.66],
    ],
    fill: [
      [0.13, 0.1, 0.38],
      [0.32, 0.32, 0.8],
      [0.74, 0.78, 0.98],
    ],
    third: [0.97, 0.36, 0.34],
  },
  /** Coral against deep teal, a little sun. */
  reef: {
    key: [
      [0.46, 0.07, 0.2],
      [0.99, 0.42, 0.44],
      [1, 0.82, 0.76],
    ],
    fill: [
      [0.01, 0.2, 0.22],
      [0.04, 0.58, 0.54],
      [0.62, 0.95, 0.8],
    ],
    third: [1, 0.8, 0.3],
  },
  /** Northern green against indigo, pink at the seam. */
  aurora: {
    key: [
      [0.02, 0.28, 0.2],
      [0.22, 0.84, 0.5],
      [0.82, 1, 0.76],
    ],
    fill: [
      [0.17, 0.08, 0.44],
      [0.42, 0.28, 0.92],
      [0.8, 0.74, 1],
    ],
    third: [1, 0.44, 0.64],
  },
  /** A red lamp against cyan, pale gold between. */
  signal: {
    key: [
      [0.4, 0.02, 0.07],
      [0.94, 0.15, 0.16],
      [1, 0.68, 0.54],
    ],
    fill: [
      [0.02, 0.15, 0.27],
      [0.06, 0.62, 0.8],
      [0.76, 0.97, 0.97],
    ],
    third: [0.98, 0.84, 0.56],
  },
} satisfies Record<string, Palette>

export type ColorName = keyof typeof PALETTES
