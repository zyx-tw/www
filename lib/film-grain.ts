/**
 * Film grain as film has it: silver crystals, round and hard edged, of many
 * sizes, that lie where the light fell. It is the Boolean model of Newson et
 * al., "Realistic Film Grain Rendering" (IPOL 2017): discs dropped at random
 * with log-normal radii, so that a share c of the ground is covered where the
 * picture is c bright. The light is told by how close the grains lie. The
 * paper then blurs them for the eye; here they stay as sharp as the screen.
 *
 * The tile holds, for every pixel, the least coverage at which a grain lies
 * there. The shader compares it with the light, so one tile serves every
 * brightness, and a grain appears whole as the light passes its value.
 */
export const GRAIN_SIDE = 512

/**
 * Radii in pixels of a 2x screen, the median and the log's sigma, and the
 * most ground the shader asks each kind to cover.
 */
const KINDS = [
  { radius: 0.62, spread: 0.42, cover: 0.8 },
  { radius: 1.2, spread: 0.38, cover: 0.5 },
] as const

/** Red and green: the coverage of fine and coarse grains; blue and alpha: their tones. */
export function grainTile(dpr: number) {
  const tile = new Uint8Array(GRAIN_SIDE * GRAIN_SIDE * 4).fill(255)
  const scale = Math.max(0.75, dpr / 2)
  KINDS.forEach(({ radius, spread, cover }, at) =>
    scatter(tile, at, radius * scale, spread, cover)
  )
  return tile
}

function scatter(
  tile: Uint8Array,
  at: number,
  radius: number,
  spread: number,
  cover: number
) {
  const side = GRAIN_SIDE
  const wrap = side - 1
  const radii = Float32Array.from({ length: 4096 }, () => {
    const wide = Math.sqrt(-2 * Math.log(1 - Math.random()))
    const turn = Math.cos(2 * Math.PI * Math.random())
    return radius * Math.min(2.8, Math.exp(spread * wide * turn))
  })
  const goal = cover * side * side
  let covered = 0
  // Grains land one by one: the first to cover a pixel is the one seen there.
  while (covered < goal) {
    const r = radii[(Math.random() * 4096) | 0]!
    const x = Math.random() * side
    const y = Math.random() * side
    const tone = (Math.random() * 256) | 0
    const share = Math.min(254, ((covered / (side * side)) * 255) | 0)
    // A grain smaller than a pixel still marks the one it is in.
    const ownX = x | 0
    const ownY = y | 0
    for (let j = Math.floor(y - r); j <= y + r; j++)
      for (let i = Math.floor(x - r); i <= x + r; i++) {
        const dx = i + 0.5 - x
        const dy = j + 0.5 - y
        if (dx * dx + dy * dy > r * r && (i !== ownX || j !== ownY)) continue
        const to = ((j & wrap) * side + (i & wrap)) * 4 + at
        if (tile[to] !== 255) continue
        tile[to] = share
        tile[to + 2] = tone
        covered++
      }
  }
}
