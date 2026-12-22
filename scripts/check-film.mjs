/**
 * The film behind the text stays quiet: every page's background is measured
 * from the first frames on, on a desktop and a phone, and fails when it is too
 * bright or its grain too loud. The frames' clock is set back, as a busy
 * browser hands it over; the grain once ran away on that and covered the text.
 *
 *   node scripts/check-film.mjs <base url> [loads of each page]
 *
 * Needs playwright-core and a Chromium (CHROMIUM names its path). Draws in
 * software, so it runs on a machine with no GPU.
 */
import { createRequire } from "node:module"
import { join } from "node:path"

const { chromium } = createRequire(
  join(process.env.PLAYWRIGHT_DIR ?? process.cwd(), "package.json")
)("playwright-core")

const [base = "http://localhost:3000", loads = "1"] = process.argv.slice(2)
const PAGES = ["/work", "/info", "/work/carrel", "/privacy"]
const SIZES = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]
/** Steps of 255: the page's mean, and its grain as a standard deviation. */
const LIMIT = { mean: 40, grain: 8 }
const LAG = 600

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
})
const tool = await browser.newPage()

/** The mean of what lies behind the text and how far neighbours 8 px apart differ. */
async function measure(page, size) {
  // The text's column (lib/layout.ts); the star itself waits beside it.
  const width = size.width < 640 ? size.width : 704
  const picture = await page.screenshot({
    clip: {
      x: (size.width - width) / 2,
      y: 150,
      width,
      height: size.height - 300,
    },
    scale: "css",
  })
  return tool.evaluate(async (data) => {
    const file = await fetch(`data:image/png;base64,${data}`)
    const image = await createImageBitmap(await file.blob())
    const { width, height } = image
    const context = new OffscreenCanvas(width, height).getContext("2d")
    context.drawImage(image, 0, 0)
    const p = context.getImageData(0, 0, width, height).data
    const light = (i) => 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]
    let sum = 0
    let square = 0
    let count = 0
    for (let y = 0; y < height; y += 2)
      for (let x = 0; x < width - 8; x += 2) {
        const at = (y * width + x) * 4
        sum += light(at)
        square += (light(at) - light(at + 32)) ** 2
        count++
      }
    return { mean: sum / count, grain: Math.sqrt(square / count / 2) }
  }, picture.toString("base64"))
}

let failed = 0
for (const size of SIZES)
  for (const path of PAGES)
    for (let load = 0; load < Number(loads); load++) {
      const page = await browser.newPage({ viewport: size })
      await page.addInitScript((lag) => {
        const next = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (call) => next((t) => call(t - lag))
      }, LAG)
      await page.goto(base + path, { waitUntil: "load" })
      await page.addStyleTag({
        content:
          "main,header,footer{visibility:hidden!important}[data-slot=film-band]{display:none}",
      })
      const seen = []
      for (const wait of [0, 400, 800]) {
        await page.waitForTimeout(wait)
        seen.push(await measure(page, size))
      }
      await page.close()
      const mean = Math.max(...seen.map((s) => s.mean))
      const grain = Math.max(...seen.map((s) => s.grain))
      // A page with no film at all would pass without being tested.
      const drawn = seen.at(-1).grain > 0.2
      const ok = drawn && mean <= LIMIT.mean && grain <= LIMIT.grain
      if (!ok) failed++
      console.log(
        `${ok ? "ok  " : "FAIL"} ${path} ${size.width} mean ${mean.toFixed(1)} grain ${grain.toFixed(1)}${drawn ? "" : " (no film)"}`
      )
    }
await browser.close()
if (failed) {
  console.error(
    `${failed} loads over mean ${LIMIT.mean} or grain ${LIMIT.grain}, or without film`
  )
  process.exit(1)
}
