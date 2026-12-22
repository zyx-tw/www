/**
 * The four corners share their edges: on every page and width, what is drawn
 * in the header and the footer starts and ends on the same lines, one gutter
 * in from the page, and the top and bottom rows are as far from their edges.
 *
 *   node scripts/check-corners.mjs <base url>
 *
 * Needs playwright-core and a Chromium (CHROMIUM names its path).
 */
import { createRequire } from "node:module"
import { join } from "node:path"

const { chromium } = createRequire(
  join(process.env.PLAYWRIGHT_DIR ?? process.cwd(), "package.json")
)("playwright-core")

const [base = "http://localhost:3000"] = process.argv.slice(2)
const PAGES = ["/", "/work", "/info", "/work/carrel", "/privacy", "/terms"]
const SIZES = [
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
]
/** CSS pixels two edges may differ by: rounding, nothing an eye can see. */
const SLACK = 0.6
/** Up and down, the face itself sits half a pixel high in its line, twice, and a page may end on part of one. */
const FACE = 1.5

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
})
// Reduced motion: every row is in place at once, and the film holds still.
const page = await browser.newPage({ reducedMotion: "reduce" })
let failed = 0
for (const [width, height] of SIZES)
  for (const path of PAGES) {
    await page.setViewportSize({ width, height })
    await page.goto(base + path, { waitUntil: "load" })
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(150)
    const at = await page.evaluate(() => {
      const gutter = parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--gutter")
      )
      const rem = parseFloat(
        getComputedStyle(document.documentElement).fontSize
      )
      /** The box around the text and the mark drawn in `root`. */
      const drawn = (root) => {
        const boxes = []
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          const style = getComputedStyle(node.parentElement)
          if (style.visibility === "hidden" || !node.data.trim()) continue
          if (node.parentElement.closest(".sr-only, [hidden]")) continue
          const range = document.createRange()
          range.selectNodeContents(node)
          const box = range.getBoundingClientRect()
          if (box.width) boxes.push(box)
        }
        const words = [...boxes]
        for (const mark of root.querySelectorAll("svg"))
          boxes.push(mark.getBoundingClientRect())
        return {
          left: Math.min(...boxes.map((b) => b.left)),
          right: Math.max(...boxes.map((b) => b.right)),
          top: Math.min(...words.map((b) => b.top)),
          bottom: Math.max(...words.map((b) => b.bottom)),
        }
      }
      // Fixed corners stay clear of the column the page scrolls in.
      const main = document.querySelector("main")
      const pad = parseFloat(getComputedStyle(main).paddingLeft)
      const links = document.querySelector("footer > *")
      const fixed = getComputedStyle(links).position === "fixed"
      const column = main.getBoundingClientRect().left + pad
      const scrolls = document.documentElement.scrollHeight > innerHeight
      return {
        covers: fixed && scrolls && drawn(links).right > column,
        gutter: gutter * rem,
        width: document.documentElement.clientWidth,
        overflow: document.documentElement.scrollWidth > innerWidth,
        header: drawn(document.querySelector("header")),
        footer: drawn(document.querySelector("footer")),
      }
    })
    const { gutter, header, footer } = at
    const wrong = [
      ["header left", header.left, gutter],
      ["footer left", footer.left, gutter],
      ["header right", header.right, at.width - gutter],
      ["footer right", footer.right, at.width - gutter],
      ["top against bottom", header.top, height - footer.bottom, FACE],
    ].filter(
      ([, is, want, slack = SLACK]) => Math.abs(is - want) > slack + 0.01
    )
    if (at.covers) wrong.push(["footer links over the column", 1, 0])
    if (at.overflow) wrong.push(["page wider than the window", 1, 0])
    if (wrong.length) failed++
    console.log(
      `${wrong.length ? "FAIL" : "ok  "} ${path} ${width}`,
      wrong
        .map(
          ([name, is, want]) =>
            `${name} ${is.toFixed(1)}, not ${want.toFixed(1)}`
        )
        .join("; ")
    )
  }
await browser.close()
if (failed) {
  console.error(`${failed} pages with corners out of line`)
  process.exit(1)
}
