/**
 * Every block of a project page starts and ends on the same 2 lines: the
 * text, the picture, the drawing and the rows are measured at 3 widths, and a
 * block narrower or wider than its page's column fails. So does a column that
 * holds fewer than 75 or more than 80 characters a line on a desktop, a step of space off the tokens, or a
 * page that scrolls sideways.
 *
 *   node scripts/check-column.mjs <base url>
 *
 * Needs playwright-core and a Chromium, as check-film.mjs does.
 */
import { createRequire } from "node:module"
import { join } from "node:path"

const { chromium } = createRequire(
  join(process.env.PLAYWRIGHT_DIR ?? process.cwd(), "package.json")
)("playwright-core")

const base = process.argv[2] ?? "http://localhost:3000"
const PAGES = ["/work/carrel", "/work/golem"]
const WIDTHS = [1900, 1280, 390]
/** Characters of running text a line, where the screen has the room. */
const LINE = [75, 80]

/** Runs in the page: what is off, and the column it was measured against. */
function measure([least, most]) {
  const main = document.querySelector("main")
  const style = getComputedStyle(main)
  const box = main.getBoundingClientRect()
  const left = box.left + parseFloat(style.paddingLeft)
  const right = box.right - parseFloat(style.paddingRight)
  const off = []
  const demo = main.querySelector("[data-slot=project-demo]")
  const sections = [...main.querySelectorAll("section")]
  const blocks = [
    ...main.firstElementChild.children,
    ...demo.children,
    ...sections.flatMap((section) => [...section.children]),
  ]
  for (const block of blocks) {
    const at = block.getBoundingClientRect()
    if (Math.abs(at.left - left) > 0.5 || Math.abs(at.right - right) > 0.5)
      off.push(
        `${block.tagName.toLowerCase()} "${block.textContent.slice(0, 24)}" ${at.left}-${at.right}`
      )
  }
  const ruler = document.createElement("span")
  ruler.textContent = "0".repeat(100)
  ruler.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap"
  main.append(ruler)
  const line = Math.round(
    (right - left) / (ruler.getBoundingClientRect().width / 100)
  )
  ruler.remove()
  if (line > most || (innerWidth >= 1024 && line < least)) off.push(`${line} characters a line`)
  const step = (name) => {
    const probe = document.createElement("div")
    probe.style.height = `var(${name})`
    main.append(probe)
    const { height } = probe.getBoundingClientRect()
    probe.remove()
    return height
  }
  const lead = step("--lead")
  const block = step("--block")
  const gap = (a, b) =>
    b.getBoundingClientRect().top - a.getBoundingClientRect().bottom
  sections.forEach((section, index) => {
    const above = gap(sections[index - 1] ?? demo, section)
    if (Math.abs(above - block) > 0.5) off.push(`${above}px above a part`)
    const parts = [...section.children]
    parts.slice(1).forEach((part, at) => {
      const space = gap(parts[at], part)
      if (Math.abs(space - lead) > 0.5) off.push(`${space}px inside a part`)
    })
  })
  const over = document.documentElement.scrollWidth - innerWidth
  if (over > 0) off.push(`scrolls ${over}px sideways`)
  return { left, right, line, blocks: blocks.length, off }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
})
const page = await browser.newPage({ reducedMotion: "reduce" })
let failed = 0
for (const path of PAGES)
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(base + path, { waitUntil: "load" })
    await page.evaluate(() => document.fonts.ready)
    const { left, right, line, blocks, off } = await page.evaluate(
      measure,
      LINE
    )
    if (off.length) failed++
    console.log(
      `${off.length ? "FAIL" : "ok  "} ${path} ${width}: ${blocks} blocks, ${left} to ${right}, ${line} characters a line${off.map((o) => `\n     ${o}`).join("")}`
    )
  }
await browser.close()
if (failed) process.exit(1)
