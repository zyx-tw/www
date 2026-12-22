// Everything visual must come from the base tokens (DESIGN.md in zyx-tw/ui). This
// rejects the ways around them: sizes outside text-display / title / body /
// caption, a radius outside the tokens, removed color tokens, Tailwind
// palette colors, color literals, inline styles, raw font sizes, arbitrary
// values and stray durations. Page code (outside components/ui)
// also may not draw layer-2 surfaces.
import { readdir, readFile } from "node:fs/promises"
import { join, relative } from "node:path"

const root = new URL("..", import.meta.url).pathname
const scanned = ["app", "components", "hooks", "lib", "styles"]
const skippedDirs = new Set([
  "node_modules",
  ".next",
  "out",
  "public",
  ".turbo",
  "fonts",
  // lib/3d is a copy of the Plump renderer (zyx-tw/plump): scene colors,
  // not page chrome.
  "3d",
])

// Files that render content rather than chrome, each with its reason. A
// rule is waived only for the file named here, never for a directory.
const exempt = {
  // The stylesheet defines the tokens themselves.
  "styles/globals.css": "all",
  // The site's own stylesheet sets www's black theme over the shared tokens.
  "app/globals.css": ["color literal"],
  // Open Graph images render through Satori, which takes inline styles and
  // literal colors, not Tailwind classes or CSS variables.
  "components/og-image.tsx": "all",
  // The GitHub contribution grid is data: one character per day, laid out by
  // inline grid columns and set at the size that makes a week one column.
  "components/status.tsx": ["inline style", "arbitrary value", "raw font size"],
  // The 3D stage's background comes from the exported scene, at runtime.
  "app/page.tsx": ["inline style"],
  // theme-color is a meta tag: a color string, not a class (the page's
  // black, --background in app/globals.css).
  "app/layout.tsx": ["inline style", "color literal"],
  // Black and white there are an alpha mask (the paper's deckled edge), not
  // colors anyone sees.
  "lib/card-scene.ts": ["color literal"],
  // A drawing's boxes are content: the frame is what a line reaches.
  "components/flow.tsx": [
    "frame on a page (use spacing or border-t / border-b)",
  ],
  // A copy of the ui registry's button (zyx-tw/ui): its press scales, so
  // its transition names scale with the colors.
  "components/ui/button.tsx": ["arbitrary value"],
  // The works window draws each screenshot as characters in the
  // screenshot's own colors.
  "lib/ascii-preview.ts": ["color literal"],
  // The phone's folded nav opens as a floating panel over the page, a layer
  // like a popover, so it takes the window's border and shadow.
  "components/corner-tip.tsx": [
    "shadow on a page",
    "frame on a page (use spacing or border-t / border-b)",
  ],
  // The device room is content: pixel pictures set where the page places
  // them, links in the colors of the blocks they stand for, and labels drawn
  // in an SVG sized in pixels.
  "components/device-room.tsx": [
    "inline style",
    "color literal",
    "raw font size",
  ],
  "lib/room.ts": ["color literal"],
  // ASCII redraws a picture in its own colors on a canvas, and its shader
  // and gradients take color values at runtime.
  "components/ascii.tsx": ["color literal", "inline style"],
  // Glyph charts color each cell by its value (color-mix of the data hues)
  // and measure a cell with an off-screen probe.
  "components/glyph-chart.tsx": ["inline style"],
  // A window's viewer opens at its content's ratio, no taller than 70% of
  // the viewport: the width cap comes from that ratio, inline, as in ui.
  "components/ui/window.tsx": ["inline style"],
  "components/card-window.tsx": ["inline style"],
  "components/board-window.tsx": ["inline style"],
  "components/screens-viewer.tsx": ["inline style"],
  "components/pdf-viewer.tsx": ["inline style"],
  // The map is content: a cockpit display in the color of its phosphor.
  "lib/map-palette.ts": ["color literal"],
}

const palette =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white"
const colorUtilities =
  "bg|text|border|ring|outline|fill|stroke|from|via|to|decoration|divide|placeholder|caret|accent|shadow"

const classRules = [
  {
    name: "size outside the scale",
    regex: /\btext-(?:xs|sm|base|lg|xl|[2-9]xl)\b/g,
  },
  // Arbitrary values such as rounded-[10px]; arbitrary variants such as
  // data-[state=open]: or group-data-[state=open]/name: end in ":" or "/"
  // and stay allowed.
  {
    name: "arbitrary value",
    regex: /(?<![\w-])-?[a-z][\w-]*-\[[^\]\s]+\](?![:/\]])/g,
  },
  // One corner radius (DESIGN.md in zyx-tw/ui, Corners): control on every
  // box, inner for a row inside a window and the checkbox, full for pills, or
  // none to clear a library's radius.
  {
    name: "radius (use rounded-control, rounded-inner, rounded-window or rounded-full)",
    regex:
      /\brounded(?:-(?:t|b|l|r|s|e|tl|tr|bl|br|ss|se|es|ee))?(?!-(?:none|inner|control|full|window)\b)(?:-[\w-]+)?(?![\w-])/g,
  },
  {
    name: "palette color",
    regex: new RegExp(`\\b(?:${colorUtilities})-(?:${palette})\\b`, "g"),
  },
  // secondary, accent, card and popover duplicated other colors, charts use
  // the existing colors, and there is no sidebar in the two-layer model.
  {
    name: "removed color token",
    regex:
      /(?:\b(?:bg|text|border|ring|outline|fill|stroke|from|via|to|divide|shadow|decoration|placeholder|caret)-|--color-|var\(--)(?:secondary|accent|card|popover|sidebar|chart)(?![\w])(?:-[\w-]+)?/g,
  },
  // Motion is duration-state and duration-overlay (DESIGN.md, Motion);
  // page entrances use tw-animate-css, whose own durations stay allowed.
  { name: "stray duration", regex: /(?<![\w-])(?:duration|delay)-\d+\b/g },
]

const sourceRules = [
  {
    name: "color literal",
    regex: /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/g,
  },
  { name: "inline style", regex: /\bstyle=\{/g },
  {
    name: "radius literal (use a radius token)",
    regex: /\bborder-radius\s*:(?!\s*(?:0\b|inherit\b|var\(--radius))/g,
  },
  // CSS may only name the scale: font-size: var(--text-body).
  {
    name: "raw font size",
    regex:
      /\bfont-size\s*:(?!\s*var\(--text-(?:display|title|body|caption)\))|\bfontSize\b/g,
  },
]

// Layer 1 (the page) groups by spacing and dividers only.
const pageRules = [
  { name: "shadow on a page", regex: /(?<![\w-])shadow(?:-[\w/]+)?(?![\w-])/g },
  {
    name: "frame on a page (use spacing or border-t / border-b)",
    regex: /(?<![\w-])border(?:-[xy])?(?![\w-])/g,
  },
]

// Space between things on a page has 4 steps and no others (lib/layout.ts):
// the line (--text-leading), rows of one group (--row), a heading or a
// picture and its text (--lead), and parts (--block). A file joins this list
// when it is moved onto them; the room inside a control or a box is its own.
const stepped = new Set([
  "app/not-found.tsx",
  "app/site/page.tsx",
  "app/work/page.tsx",
  "app/work/[slug]/page.tsx",
  "app/info/page.tsx",
  "components/git-log.tsx",
  "components/hero.tsx",
  "components/legal-page.tsx",
  "components/project-demo.tsx",
  "components/rows.tsx",
])
const widthRule = {
  name: "a width of its own (the column in lib/layout.ts sets it)",
  regex: /(?<![\w:-])max-w-(?!full\b|none\b)[\w-]+/g,
}
const spacingRule = {
  name: "spacing outside the 4 steps (use --row, --lead or --block)",
  regex:
    /(?<![\w-])-?(?:mt|mb|my|pt|pb|py|gap-y|space-y|leading)-(?!0\b)(?:\d|\[)[\w.\]]*/g,
}

const componentRoot = "components/ui/"

async function* files(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (skippedDirs.has(entry.name)) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* files(path)
    else if (/\.(tsx?|css)$/.test(entry.name) && !entry.name.endsWith(".d.ts"))
      yield path
  }
}

let failures = 0
for (const dir of scanned) {
  for await (const path of files(join(root, dir))) {
    const file = relative(root, path)
    const waived = exempt[file]
    if (waived === "all") continue
    const isComponent = file.startsWith(componentRoot)
    const rules = [
      ...classRules,
      ...sourceRules,
      ...(isComponent || !file.endsWith(".tsx") ? [] : pageRules),
      ...(stepped.has(file) ? [spacingRule, widthRule] : []),
    ].filter(({ name }) => !waived?.includes(name))
    const lines = (await readFile(path, "utf8")).split("\n")
    lines.forEach((line, index) => {
      if (/^\s*(?:\/\/|\*|\/\*)/.test(line)) return
      for (const { name, regex } of rules) {
        for (const match of line.matchAll(regex)) {
          console.error(`${file}:${index + 1}: ${name}: ${match[0]}`)
          failures++
        }
      }
    })
  }
}

if (failures) {
  console.error(`\n${failures} uses outside the tokens`)
  process.exit(1)
}
console.log("everything uses the tokens")
