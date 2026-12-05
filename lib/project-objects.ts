import {
  box,
  cube,
  DIM,
  dome,
  INK,
  line,
  MARK,
  ring,
  type Outline,
  type PixelObject,
} from "@/lib/pixel-object"

/*
 * One object for each project (lib/projects.json), by slug: a body in ink,
 * and one sign in the mark color that moves to show what the project does.
 * No people, no doors, no small parts.
 */

const TAU = Math.PI * 2
/** 0 to 1 and back, smoothly, once every `period` seconds. */
const swing = (time: number, period: number) =>
  (1 - Math.cos((time / period) * TAU)) / 2
const ease = (p: number) => p * p * (3 - 2 * p)
const clamp = (p: number) => Math.min(1, Math.max(0, p))
const lerp = (a: number, b: number, p: number) => a + (b - a) * p

type Place = [x: number, y: number]
type Spot = [x: number, y: number, z: number]
/** The item at `index`, going round the list. */
const around = <T>(list: [T, ...T[]], index: number) =>
  list[index % list.length] ?? list[0]

const OBJECTS: Record<string, PixelObject> = {
  // Three teammates, and a helper that hops from one to the next.
  aintern: {
    tall: 0.8,
    parts: (t) => {
      const team: [Place, ...Place[]] = [
        [-0.6, -0.25],
        [0.55, -0.35],
        [0.05, 0.5],
      ]
      const step = t / 1.6
      const from = around(team, Math.floor(step))
      const to = around(team, Math.floor(step) + 1)
      const p = ease(clamp(((step % 1) - 0.35) / 0.65))
      return [
        ...team.map(([x, y]) => cube(x, y, 0, 0.55, INK)),
        cube(
          lerp(from[0], to[0], p),
          lerp(from[1], to[1], p),
          0.55 + Math.sin(p * Math.PI) * 0.4,
          0.2,
          MARK
        ),
      ]
    },
  },
  // A rack of machines: one lights up and a line runs to who asked for it.
  carrel: {
    tall: 1.4,
    parts: (t) => {
      const lit = Math.floor(t / 1.6) % 6
      return [
        box(-0.4, -0.36, 0, 0.4, 0.36, 1.4, INK, {
          front: [0, 1, 2, 3, 4, 5].map((i): Outline => [
            0.12,
            0.08 + i * 0.15,
            0.88,
            0.18 + i * 0.15,
            i === lit ? MARK : DIM,
          ]),
        }),
        line(
          0,
          0.36,
          1.4 * (0.13 + lit * 0.15),
          0,
          1.0,
          0.2,
          MARK,
          3,
          Math.floor(t * 8)
        ),
        cube(0, 1.0, 0, 0.2, MARK),
      ]
    },
  },
  // A lighthouse: its lamp turns and keeps watch.
  golem: {
    tall: 1.35,
    parts: (t) => {
      const beam = (angle: number) =>
        line(
          Math.cos(angle) * 0.2,
          Math.sin(angle) * 0.2,
          1.13,
          Math.cos(angle) * 1.05,
          Math.sin(angle) * 1.05,
          1.13,
          MARK,
          2
        )
      return [
        box(-0.28, -0.28, 0, 0.28, 0.28, 0.92, INK, {
          front: [[0.34, 0.55, 0.66, 0.78, DIM]],
        }),
        box(-0.4, -0.4, 0.92, 0.4, 0.4, 1.0, INK),
        cube(0, 0, 1.0, 0.27, MARK),
        box(-0.22, -0.22, 1.27, 0.22, 0.22, 1.34, INK),
        beam(t * 1.3),
        beam(t * 1.3 + Math.PI),
      ]
    },
  },
  // A flat drawing pulled up into a solid.
  "3d": {
    tall: 1.1,
    parts: (t) => {
      const top = 0.05 + ease(swing(t, 5)) * 0.9
      const corners: [Place, ...Place[]] = [
        [-0.58, -0.58],
        [0.58, -0.58],
        [0.58, 0.58],
        [-0.58, 0.58],
      ]
      return [
        box(-0.5, -0.5, 0, 0.5, 0.5, top, INK),
        ...corners.flatMap(([x, y], i) => {
          const [nextX, nextY] = around(corners, i + 1)
          return [
            line(x, y, 0, x, y, 1.05, MARK, 3),
            line(x, y, 0, nextX, nextY, 0, MARK, 3),
            line(x, y, 1.05, nextX, nextY, 1.05, MARK, 3),
          ]
        }),
      ]
    },
  },
  // A dome that listens to the agents going round it.
  sensorium: {
    tall: 0.6,
    parts: (t) => {
      const agents = [0, 1, 2].map((i): Place => {
        const angle = t * 0.5 + (i * TAU) / 3
        return [Math.cos(angle), Math.sin(angle)]
      })
      return [
        dome(0, 0, 0, 0.52, 0.55, 5, INK),
        ring(0, 0, 0.09, 1.0, DIM, 3),
        ...agents.flatMap(([x, y]) => [
          cube(x, y, 0, 0.18, MARK),
          line(x, y, 0.18, 0, 0, 0.58, MARK, 4, Math.floor(t * 6)),
        ]),
      ]
    },
  },
  // An office building with columns, and AI at its door.
  ai: {
    tall: 1.05,
    parts: (t) => [
      box(-0.78, -0.5, 0, 0.78, 0.5, 0.12, INK),
      ...[-0.62, -0.21, 0.21, 0.62].map((x) =>
        box(x - 0.06, 0.3, 0.12, x + 0.06, 0.42, 0.85, INK)
      ),
      ...[-0.62, 0.62].map((x) =>
        box(x - 0.06, -0.42, 0.12, x + 0.06, -0.3, 0.85, INK)
      ),
      box(-0.78, -0.5, 0.85, 0.78, 0.5, 1.05, INK),
      cube(0, 0.36, 0.14 + swing(t, 3) * 0.2, 0.24, MARK),
    ],
  },
  // A lab bench with an antenna that sends out waves.
  winlab: {
    tall: 1.2,
    parts: (t) => [
      box(-0.7, -0.4, 0.5, 0.7, 0.4, 0.58, INK),
      ...[-0.62, 0.62].flatMap((x) =>
        [-0.32, 0.32].map((y) =>
          box(x - 0.05, y - 0.05, 0, x + 0.05, y + 0.05, 0.5, INK)
        )
      ),
      box(-0.16, -0.16, 0.58, 0.16, 0.16, 0.72, INK),
      box(-0.03, -0.03, 0.72, 0.03, 0.03, 1.2, INK),
      ...[0, 1, 2].map((i) => {
        const p = (t * 0.3 + i / 3) % 1
        return ring(0, 0, 1.2, 0.1 + p * 0.65, MARK, 1 + Math.floor(p * 3))
      }),
    ],
  },
  // A gate a member walks through.
  portal: {
    tall: 1.2,
    parts: (t) => [
      box(-0.62, -0.14, 0, -0.36, 0.14, 1.0, INK),
      box(0.36, -0.14, 0, 0.62, 0.14, 1.0, INK),
      box(-0.62, -0.14, 1.0, 0.62, 0.14, 1.2, INK),
      line(0, 1.1, 0, 0, -1.1, 0, DIM, 3),
      cube(0, 1.0 - ((t * 0.45) % 1) * 2.0, 0, 0.22, MARK),
    ],
  },
  // A shelf of tapes, and one pulled out.
  video: {
    tall: 0.7,
    parts: (t) => {
      const out = ease(swing(t, 4)) * 0.5
      return [
        box(-0.62, -0.32, 0, 0.62, 0.32, 0.08, INK),
        ...[0, 1, 2, 3, 4].map((i) => {
          const x = -0.52 + i * 0.22
          const y = i === 3 ? out : 0
          return box(
            x,
            -0.26 + y,
            0.08,
            x + 0.15,
            0.26 + y,
            0.7,
            i === 3 ? MARK : INK
          )
        }),
      ]
    },
  },
  // Four tiles, and an app dropped onto one after another.
  aias: {
    tall: 0.8,
    parts: (t) => {
      const tiles: [Place, ...Place[]] = [
        [-0.3, -0.3],
        [0.3, -0.3],
        [0.3, 0.3],
        [-0.3, 0.3],
      ]
      const step = t / 1.8
      const [x, y] = around(tiles, Math.floor(step))
      const fall = ease(clamp((step % 1) / 0.6))
      return [
        ...tiles.map(([tileX, tileY]) =>
          box(
            tileX - 0.26,
            tileY - 0.26,
            0,
            tileX + 0.26,
            tileY + 0.26,
            0.14,
            INK
          )
        ),
        cube(x, y, 0.14 + (1 - fall) * 0.8, 0.26, MARK),
      ]
    },
  },
  // A camera that sees, and a microphone that sound comes in to.
  sense: {
    tall: 0.8,
    parts: (t) => [
      box(-0.72, -0.36, 0, 0.72, 0.36, 0.08, INK),
      box(-0.58, -0.22, 0.08, -0.1, 0.22, 0.52, INK, {
        front: [[0.2, 0.2, 0.8, 0.8, MARK]],
      }),
      box(0.34, -0.03, 0.08, 0.4, 0.03, 0.6, INK),
      dome(0.37, 0, 0.6, 0.13, 0.15, 3, INK),
      ...[0, 1].map((i) => {
        const p = (t * 0.4 + i / 2) % 1
        return ring(0.37, 0, 0.68, 0.72 - p * 0.5, MARK, 4 - Math.floor(p * 3))
      }),
    ],
  },
  // Two screens and one pointer that crosses between them.
  quickvm: {
    tall: 0.75,
    parts: (t) => {
      const screen = (x: number) =>
        box(x, -0.06, 0, x + 0.86, 0.06, 0.72, INK, {
          front: [[0.1, 0.14, 0.9, 0.88, DIM]],
        })
      return [
        screen(-0.98),
        screen(0.12),
        line(-0.55, 0.42, 0, 0.55, 0.42, 0, DIM, 3),
        cube(-0.55 + ease(swing(t, 4)) * 1.1, 0.42, 0, 0.2, MARK),
      ]
    },
  },
  // Packets on the way: one is lost, then built again.
  perfectsocket: {
    tall: 0.5,
    parts: (t) => [
      box(-1.05, -0.24, 0, -0.62, 0.24, 0.44, INK),
      box(0.62, -0.24, 0, 1.05, 0.24, 0.44, INK),
      line(-0.62, 0, 0.14, 0.62, 0, 0.14, DIM, 3),
      ...[0, 1, 2, 3].flatMap((i) => {
        const p = (t * 0.22 + i / 4) % 1
        const lost = i === 2
        if (lost && p > 0.3 && p < 0.62) return []
        return [
          cube(-0.53 + p * 1.06, 0, 0.12, 0.19, lost && p >= 0.62 ? MARK : INK),
        ]
      }),
    ],
  },
  // A map with nodes on it: the links between them come and go.
  "mmwave-dashboard": {
    tall: 0.7,
    parts: (t) => {
      const nodes: [Spot, ...Spot[]] = [
        [-0.62, -0.3, 0.5],
        [0.58, -0.2, 0.72],
        [0.0, 0.38, 0.4],
      ]
      const down = Math.floor(t / 1.4) % 3
      return [
        box(-0.95, -0.62, 0, 0.95, 0.62, 0.06, INK),
        ...nodes.flatMap(([x, y, z], i) => {
          const [nextX, nextY, nextZ] = around(nodes, i + 1)
          return [
            box(x - 0.035, y - 0.035, 0.06, x + 0.035, y + 0.035, z, INK),
            cube(x, y, z, 0.12, MARK),
            ...(i === down
              ? []
              : [
                  line(
                    x,
                    y,
                    z + 0.06,
                    nextX,
                    nextY,
                    nextZ + 0.06,
                    MARK,
                    3,
                    Math.floor(t * 8)
                  ),
                ]),
          ]
        }),
      ]
    },
  },
  // A router whose waves stop at the limit AFC sets, as the limit moves.
  "openwifi-afc": {
    tall: 0.7,
    parts: (t) => {
      const limit = 0.6 + ease(swing(t, 8)) * 0.45
      return [
        box(-0.45, -0.26, 0, 0.45, 0.26, 0.16, INK),
        ...[-0.3, 0.3].map((x) =>
          box(x - 0.03, -0.18, 0.16, x + 0.03, -0.12, 0.7, INK)
        ),
        ring(0, -0.15, 0.7, limit, MARK, 3),
        ...[0, 1].map((i) => {
          const p = (t * 0.35 + i / 2) % 1
          return ring(0, -0.15, 0.7, Math.min(0.08 + p * 1.2, limit), MARK)
        }),
      ]
    },
  },
  // A terminal: lines of output, and a prompt that types.
  "jenkins-terminal": {
    tall: 0.9,
    parts: (t) => {
      const tick = Math.floor(t * 2.5)
      const u = 0.14 + (tick % 7) * 0.1
      // The cursor, on every other tick.
      const cursor: Outline[] =
        tick % 2 === 0
          ? [
              [u + 0.03, 0.14, u + 0.15, 0.32, MARK],
              [u + 0.06, 0.2, u + 0.12, 0.26, MARK],
            ]
          : []
      return [
        box(-0.16, -0.22, 0, 0.16, 0.02, 0.12, INK),
        box(-0.55, -0.3, 0.12, 0.55, 0.08, 0.9, INK, {
          front: [
            [0.12, 0.78, 0.7, 0.78, DIM],
            [0.12, 0.62, 0.5, 0.62, DIM],
            [0.12, 0.46, 0.62, 0.46, DIM],
            [0.14, 0.2, u, 0.2, MARK],
            ...cursor,
          ],
        }),
        box(-0.5, 0.38, 0, 0.5, 0.7, 0.06, INK),
      ]
    },
  },
}

/** The object drawn for a project, when it has one. */
export function projectObject(slug: string): PixelObject | undefined {
  return OBJECTS[slug]
}
