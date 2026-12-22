/**
 * How the pages read, measured in a real browser (zyx-tw/www#296):
 *
 * 1. Edges: the text, picture, drawing and rows of a page start and end on
 *    the column's 2 edges, and nothing scrolls sideways.
 * 2. Scale: running text has the size, line and length the reading scale in
 *    app/globals.css sets, and parts stand one step of it apart.
 * 3. Contrast: text keeps 7:1, and large text 4.5:1 (WCAG 1.4.6), over the
 *    film's brightest pixels in every set of its colours and between them.
 *
 *   node scripts/check-reading.mjs <base url> [layout|contrast]
 *
 * Needs playwright-core and a Chromium, as check-film.mjs does.
 */
import { createRequire } from "node:module"
import { join } from "node:path"

const { chromium } = createRequire(
  join(process.env.PLAYWRIGHT_DIR ?? process.cwd(), "package.json")
)("playwright-core")

const [base = "http://localhost:3000", only] = process.argv.slice(2)
const PAGES = [
  "/work/carrel",
  "/work/golem",
  "/work",
  "/info",
  "/privacy",
  "/terms",
  "/site",
  "/no-such-page",
]
const WIDTHS = [2560, 1440, 768, 390, 320]
const SCALE = {
  phone: { size: 17, line: 28 },
  desk: { size: 18, line: 30, least: 60, most: 70 },
}
/** Halfway points too: a mix of 2 sets can be brighter than either. */
const PLACES = Array.from({ length: 12 }, (_, at) => at / 2)
const PACE = 30_000

/** Runs in the page: what is off its edges or its scale. */
function layout(scale) {
  const main = document.querySelector("main")
  const style = getComputedStyle(main)
  const box = main.getBoundingClientRect()
  const left = box.left + parseFloat(style.paddingLeft)
  const right = box.right - parseFloat(style.paddingRight)
  const want = innerWidth >= 1024 ? scale.desk : scale.phone
  const off = []
  const near = (a, b) => Math.abs(a - b) <= 0.5
  const demo = main.querySelector("[data-slot=project-demo]")
  const sections = [...main.querySelectorAll("section")]
  const blocks = [
    ...[...main.children].filter(
      (child) => child.offsetWidth > 1 && child.dataset.slot !== "project-demo"
    ),
    ...(demo?.children ?? []),
    ...sections.flatMap((section) => [...section.children]),
  ]
  for (const block of blocks) {
    const at = block.getBoundingClientRect()
    if (!near(at.left, left) || !near(at.right, right))
      off.push(
        `${block.tagName.toLowerCase()} "${block.textContent.slice(0, 24)}" ${at.left}-${at.right}`
      )
  }
  if (!near(parseFloat(style.fontSize), want.size)) off.push(style.fontSize)
  if (!near(parseFloat(style.lineHeight), want.line)) off.push(style.lineHeight)
  const ruler = document.createElement("span")
  ruler.textContent = "0".repeat(100)
  ruler.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap"
  main.append(ruler)
  const line = Math.round(
    (right - left) / (ruler.getBoundingClientRect().width / 100)
  )
  ruler.remove()
  if (want.least && (line < want.least || line > want.most))
    off.push(`${line} characters a line`)
  const probe = document.createElement("div")
  probe.style.height = "var(--block)"
  main.append(probe)
  const part = probe.getBoundingClientRect().height
  probe.remove()
  sections.slice(1).forEach((section, index) => {
    const space =
      section.getBoundingClientRect().top -
      sections[index].getBoundingClientRect().bottom
    if (!near(space, part)) off.push(`${space}px between parts`)
  })
  const over = document.documentElement.scrollWidth - innerWidth
  if (over > 0) off.push(`scrolls ${over}px sideways`)
  return { left, right, line, blocks: blocks.length, off }
}

/** Runs in the page: where its text stands on the screen, and its colour. */
function texts() {
  const found = []
  const walk = document.createTreeWalker(
    document.querySelector("main"),
    NodeFilter.SHOW_TEXT
  )
  while (walk.nextNode()) {
    const node = walk.currentNode
    const from = node.parentElement
    if (!node.textContent.trim() || from.closest("button,.sr-only")) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const { x, y, width, height } = range.getBoundingClientRect()
    if (!width || y < 0 || y + height > innerHeight) continue
    const { color, fontSize, fontWeight, visibility } = getComputedStyle(from)
    if (visibility === "hidden") continue
    const size = parseFloat(fontSize)
    found.push({
      box: [x, y, width, height].map(Math.round),
      color: color
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number),
      large: size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700),
      text: node.textContent.trim().slice(0, 24),
    })
  }
  return found
}

/** Runs in the tool page: the least contrast of each text over a picture. */
async function contrast([data, found]) {
  const file = await fetch(`data:image/png;base64,${data}`)
  const image = await createImageBitmap(await file.blob())
  const context = new OffscreenCanvas(image.width, image.height).getContext(
    "2d"
  )
  context.drawImage(image, 0, 0)
  const linear = (v) =>
    v <= 10.31 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4
  const light = (r, g, b) =>
    0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
  return found.map(({ box, color, large, text }) => {
    const p = context.getImageData(...box).data
    const all = []
    for (let i = 0; i < p.length; i += 4)
      all.push(light(p[i], p[i + 1], p[i + 2]))
    all.sort((a, b) => a - b)
    // The brightest 1 in 100: grain has no one brightest pixel to speak of.
    const back = all[Math.floor(all.length * 0.99)]
    return { ratio: (light(...color) + 0.05) / (back + 0.05), large, text }
  })
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  // Hinting rounds each character of a headless Chromium on Linux to a whole
  // pixel (10.8 to 11), so a line would seem to hold less than it does.
  args: [
    "--font-render-hinting=none",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
})
let failed = 0
const report = (ok, line) => {
  if (!ok) failed++
  console.log(`${ok ? "ok  " : "FAIL"} ${line}`)
}

const still = await browser.newPage({ reducedMotion: "reduce" })
for (const path of only === "contrast" ? [] : PAGES)
  for (const width of WIDTHS) {
    await still.setViewportSize({ width, height: 900 })
    await still.goto(base + path, { waitUntil: "load" })
    await still.evaluate(() => document.fonts.ready)
    const { left, right, line, blocks, off } = await still.evaluate(
      layout,
      SCALE
    )
    report(
      !off.length,
      `${path} ${width}: ${blocks} blocks, ${left} to ${right}, ${line} characters a line${off.map((o) => `\n     ${o}`).join("")}`
    )
  }
await still.close()

const tool = await browser.newPage()
const SCREENS = [
  [1440, 900],
  [390, 844],
]
for (const [width, height] of only === "layout" ? [] : SCREENS) {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.addInitScript(() => {
    const now = Date.now.bind(Date)
    Date.now = () => window.filmAt ?? now()
  })
  await page.goto(`${base}/work/carrel`, { waitUntil: "load" })
  await page.waitForTimeout(1500)
  const found = await page.evaluate(texts)
  await page.addStyleTag({
    content: "main,header,footer{visibility:hidden!important}",
  })
  let worst = { small: { ratio: 99 }, large: { ratio: 99 } }
  for (const place of PLACES) {
    await page.evaluate((at) => (window.filmAt = at), place * PACE)
    await page.waitForTimeout(400)
    const picture = await page.screenshot({ scale: "css" })
    for (const text of await tool.evaluate(contrast, [
      picture.toString("base64"),
      found,
    ])) {
      const kind = text.large ? "large" : "small"
      if (text.ratio < worst[kind].ratio) worst[kind] = { ...text, place }
    }
  }
  await page.close()
  for (const [kind, least] of [
    ["small", 7],
    ["large", 4.5],
  ]) {
    const { ratio, text, place } = worst[kind]
    report(
      ratio >= least && ratio < 99,
      `contrast ${width} ${kind}: ${ratio.toFixed(2)} at worst, "${text}", colours ${place}`
    )
  }
}
await browser.close()
if (failed) {
  console.error(`${failed} checks failed`)
  process.exit(1)
}
