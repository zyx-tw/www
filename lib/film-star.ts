import sceneFile from "@/lib/home-scene.json"

/**
 * The film's star (#294), built from the zyx mark's own outline. `grow`
 * thickens every arm by the same amount and then fits the mark's width
 * again, so the tips stay where the logo has them. The star is a slab: a
 * nearly flat face, a small round edge, and a wall. Lengths are in half
 * widths of the mark.
 */
export type StarShape = {
  grow: number
  wall: number
  edge: number
  dome: number
  /** Half the thickness of the first round's balloon, in place of a slab. */
  balloon?: number
  /** The home star's width, as a share of the shorter side: wide, tall. */
  size: [number, number]
}

export const SHAPES: StarShape[] = [
  { grow: 0, wall: 0, edge: 0, dome: 0, balloon: 0.42, size: [0.5, 0.5] },
  { grow: 0.05, wall: 0.16, edge: 0.09, dome: 0.05, size: [0.58, 0.66] },
  { grow: 0.22, wall: 0.3, edge: 0.12, dome: 0.08, size: [0.62, 0.7] },
]

/** The grid across the mark, and the clear cells around it. */
const GRID = 176
const PAD = 22
const UNIT = GRID / 2

type Point = [number, number]

/** Triangles of x, y, z and a normal: 6 numbers a point. */
export function starMesh(shape: StarShape) {
  const cols = GRID + PAD * 2
  const rows = Math.round((GRID * 3615) / 4096) + PAD * 2
  const count = cols * rows
  const cover = markCover(cols, rows)
  // How far each cell is inside the outline, in cells; negative outside.
  const edge = crossings(cover, 0.5, cols, rows)
  const rough = new Float32Array(count)
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      let best = Infinity
      for (const [x, y] of edge)
        best = Math.min(best, (x - i) ** 2 + (y - j) ** 2)
      const at = j * cols + i
      rough[at] = Math.sqrt(best) * (cover[at]! > 0.5 ? 1 : -1)
    }
  const depth = new Float32Array(count).fill(-PAD)
  for (let j = 1; j < rows - 1; j++)
    for (let i = 1; i < cols - 1; i++) {
      const at = j * cols + i
      let sum = 0
      for (const y of [-1, 0, 1])
        for (const x of [-1, 0, 1])
          sum +=
            rough[at + y * cols + x]! * (2 - Math.abs(x)) * (2 - Math.abs(y))
      depth[at] = sum / 16 + shape.grow * UNIT
    }
  const inside = Array.from(depth, (d) => d > 0)
  const skin = cushion(inside, cols)
  const outline = crossings(depth, 0, cols, rows)

  let left = Infinity
  let right = -Infinity
  let low = Infinity
  let high = -Infinity
  for (const [x, y] of outline) {
    left = Math.min(left, x)
    right = Math.max(right, x)
    low = Math.min(low, y)
    high = Math.max(high, y)
  }
  const scale = 2 / (right - left)
  const middle: Point = [(left + right) / 2, (low + high) / 2]
  const slope = (of: Float32Array, at: number): Point => [
    ((of[at + 1] ?? 0) - (of[at - 1] ?? 0)) / 2,
    ((of[at + cols] ?? 0) - (of[at - cols] ?? 0)) / 2,
  ]

  const points: number[] = []
  for (const side of [1, -1])
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const at = j * cols + i
        // Cells just outside move onto the outline, so the star ends there.
        let to: Point = [i, j]
        if (!inside[at]) {
          let best = 4
          for (const point of outline) {
            const d = (point[0] - i) ** 2 + (point[1] - j) ** 2
            if (d < best) [best, to] = [d, point]
          }
        }
        const [sx, sy] = slope(skin, at)
        let z: number
        let normal: [number, number, number]
        if (shape.balloon) {
          const lift = Math.sqrt(skin[at]!)
          z = shape.balloon * lift
          normal = [
            -shape.balloon * sx * UNIT,
            -shape.balloon * sy * UNIT,
            2 * lift,
          ]
        } else {
          const t = Math.min(1, Math.max(0, depth[at]!) / (shape.edge * UNIT))
          const round = Math.sqrt(1 - (1 - t) ** 2)
          const [dx, dy] = slope(depth, at)
          z = shape.wall + shape.edge * round + shape.dome * skin[at]!
          const lean = round * shape.dome * UNIT
          normal = [-(1 - t) * dx - lean * sx, -(1 - t) * dy - lean * sy, round]
        }
        const length = Math.hypot(...normal) || 1
        points.push(
          (to[0] - middle[0]) * scale,
          (to[1] - middle[1]) * scale,
          side * z,
          normal[0] / length,
          normal[1] / length,
          (side * normal[2]) / length
        )
      }

  const faces: number[] = []
  // A face's side that no other face shares is on the outline: the wall
  // hangs there, from the front to the back.
  const open = new Map<string, Point>()
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i
      const quad = [a, a + 1, a + cols, a + cols + 1] as const
      if (!quad.some((at) => inside[at])) continue
      for (const [p, q, r] of [
        [quad[0], quad[1], quad[2]],
        [quad[1], quad[3], quad[2]],
      ] as const) {
        faces.push(p, q, r, p + count, q + count, r + count)
        for (const [from, to] of [
          [p, q],
          [q, r],
          [r, p],
        ] as Point[]) {
          if (!open.delete(`${to},${from}`))
            open.set(`${from},${to}`, [from, to])
        }
      }
    }
  if (!shape.balloon)
    for (const [from, to] of open.values())
      faces.push(from, to, from + count, to, to + count, from + count)
  return { points: new Float32Array(points), faces: new Uint32Array(faces) }
}

/** The mark drawn on the grid, 0 to 1, rows from the bottom up. */
function markCover(cols: number, rows: number) {
  const path = new Path2D(/ d="([^"]+)"/.exec(sceneFile.shape.svg)![1])
  const canvas = document.createElement("canvas")
  canvas.width = cols
  canvas.height = rows
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  ctx.setTransform(GRID / 4096, 0, 0, -GRID / 4096, PAD, rows - PAD)
  ctx.fill(path)
  const { data } = ctx.getImageData(0, 0, cols, rows)
  return Float32Array.from(
    { length: cols * rows },
    (_, i) => data[i * 4 + 3]! / 255
  )
}

/** Where a value crosses `level` between neighbouring cells. */
function crossings(
  of: Float32Array,
  level: number,
  cols: number,
  rows: number
) {
  const points: Point[] = []
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const at = j * cols + i
      const a = of[at]!
      for (const [b, x, y] of [
        [of[at + 1]!, 1, 0],
        [of[at + cols]!, 0, 1],
      ] as const) {
        if (a > level === b > level) continue
        const t = (level - a) / (b - a)
        points.push([i + x * t, j + y * t])
      }
    }
  return points
}

/**
 * A skin held at the outline and pushed up evenly from below (its Laplacian
 * is constant), highest at 1: a round form with no creases.
 */
function cushion(inside: boolean[], cols: number) {
  const skin = new Float32Array(inside.length)
  const cells = inside.flatMap((is, at) => (is ? [at] : []))
  for (let round = 0; round < 260; round++)
    for (const at of cells) {
      const next =
        (skin[at - 1]! +
          skin[at + 1]! +
          skin[at - cols]! +
          skin[at + cols]! +
          1) /
        4
      skin[at]! += (next - skin[at]!) * 1.93
    }
  const top = cells.reduce((most, at) => Math.max(most, skin[at]!), 0)
  for (const at of cells) skin[at]! /= top
  return skin
}
