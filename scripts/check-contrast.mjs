/**
 * Every line of text on the first screen keeps 7:1 (WCAG 2.2 AAA) against the
 * film behind it, while the star turns and its colours go round their loop.
 * The page's clock is moved along the loop; the text is measured by its
 * colour, against the lightest pixels behind it.
 *
 *   node scripts/check-contrast.mjs <base url>
 *
 * Needs playwright-core and a Chromium (CHROMIUM names its path). Draws in
 * software, so it runs on a machine with no GPU.
 */
import { createRequire } from "node:module"
import { join } from "node:path"

const { chromium } = createRequire(
  join(process.env.PLAYWRIGHT_DIR ?? process.cwd(), "package.json")
)("playwright-core")

const [base = "http://localhost:3000"] = process.argv.slice(2)
const PAGES = ["/work", "/info", "/work/carrel", "/privacy"]
const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]
const LEAST = 7
/** The loop is 3 minutes (lib/film-colors.ts); 12 stops see every set. */
const STOPS = 12
const LOOP = 180_000

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
})
let failed = 0

/** The words on the first screen: where each line is, and its colour. */
const words = () => {
  const found = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const element = node.parentElement
    const style = getComputedStyle(element)
    if (!node.data.trim() || style.visibility === "hidden") continue
    if (element.closest(".sr-only,[hidden],script,style,canvas")) continue
    // A filled button has its own ground, not the film.
    if (element.closest("[data-slot=button]")) continue
    // A tint of the text's own, outermost first.
    const tints = []
    for (let up = element; up !== document.body; up = up.parentElement)
      tints.unshift(getComputedStyle(up).backgroundColor)
    const range = document.createRange()
    range.selectNodeContents(node)
    for (const box of range.getClientRects())
      if (box.width > 4 && box.top >= 0 && box.bottom < innerHeight)
        found.push({
          box: [box.left, box.top, box.width, box.height],
          color: style.color,
          tints,
          text: node.data.trim().slice(0, 24),
        })
  }
  return found
}

/**
 * The least contrast of `lines` on the film as it is drawn next. The canvas
 * keeps its picture only until the frame ends, so it is read inside one; a
 * frame the film skipped reads empty, and the next one is tried.
 */
const least = (lines) =>
  new Promise((done) => {
    const film = document.querySelector("[data-slot=film]")
    const { width, height } = film
    const picture = new OffscreenCanvas(width, height).getContext("2d", {
      willReadFrequently: true,
    })
    const ink = new OffscreenCanvas(1, 1).getContext("2d")
    const linear = (v) =>
      v <= 10 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4
    const luminance = (p, i) =>
      0.2126 * linear(p[i]) +
      0.7152 * linear(p[i + 1]) +
      0.0722 * linear(p[i + 2])
    const measure = () => {
      let worst = { ratio: Infinity, text: "" }
      for (const { box, color, tints, text } of lines) {
        const [x, y, w, h] = box.map(Math.round)
        for (const tint of tints) {
          picture.fillStyle = tint
          picture.fillRect(x, y, w, h)
        }
        const { data: p } = picture.getImageData(x, y, Math.max(1, w), h)
        const behind = []
        for (let i = 0; i < p.length; i += 4) behind.push(luminance(p, i))
        behind.sort((a, b) => a - b)
        ink.clearRect(0, 0, 1, 1)
        ink.fillStyle = color
        ink.fillRect(0, 0, 1, 1)
        const front = luminance(ink.getImageData(0, 0, 1, 1).data, 0)
        // Past the grain's lone bright specks, which no eye reads as ground.
        const back = behind[Math.floor(behind.length * 0.95)]
        const ratio = (front + 0.05) / (back + 0.05)
        if (ratio < worst.ratio) worst = { ratio, text }
      }
      return worst
    }
    const look = () => {
      picture.clearRect(0, 0, width, height)
      picture.drawImage(film, 0, 0)
      const { data } = picture.getImageData(0, height / 2, width, 1)
      if (data.some((v, i) => i % 4 < 3 && v > 0)) done(measure())
      else requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })

/** Every page at one size; the 2 sizes run side by side. */
async function check(viewport) {
  for (const path of PAGES) {
    const page = await browser.newPage({ viewport })
    await page.addInitScript(() => {
      const now = Date.now
      window.skew = 0
      Date.now = () => now() + window.skew
    })
    await page.goto(base + path, { waitUntil: "load" })
    await page.waitForTimeout(1500)
    const lines = await page.evaluate(words)
    let worst = { ratio: Infinity, text: "" }
    for (let stop = 0; stop < STOPS; stop++) {
      await page.evaluate(
        (skew) => {
          window.skew = skew
        },
        (stop * LOOP) / STOPS
      )
      const here = await page.evaluate(least, lines)
      if (here.ratio < worst.ratio) worst = here
    }
    await page.close()
    const ok = lines.length > 0 && worst.ratio >= LEAST
    if (!ok) failed++
    console.log(
      `${ok ? "ok  " : "FAIL"} ${path} ${viewport.width} ${worst.ratio.toFixed(2)} at "${worst.text}", ${lines.length} lines`
    )
  }
}
await Promise.all(SIZES.map(check))
await browser.close()
if (failed) {
  console.error(`${failed} pages with text under ${LEAST}:1`)
  process.exit(1)
}
