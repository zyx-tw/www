import Link from "next/link"

import { cn } from "@/lib/utils"
import { enterRow } from "@/lib/layout"

import { HomeShell } from "@/components/home-shell"
import { HOME } from "@/lib/copy"
import { systems } from "@/lib/map"
import { hosts } from "@/lib/hosts"
import { projects } from "@/lib/projects"
import { pageMetadata, SITE_NAME } from "@/lib/site"

const BODIES = systems.flatMap(({ bodies }) => bodies)
/** How much is under each page, for the shell's `ls`. */
const COUNTS = {
  "/project": projects.length,
  "/site": hosts.length,
  "/map": BODIES.filter(({ href }) => href).length,
}

export const dynamic = "force-static"

// The home's canonical and Markdown alternate live here, not in the root
// layout, so the not-found page does not inherit them. The title names him
// first, absolute because a layout's title template skips the page in its
// own segment.
export const metadata = {
  ...pageMetadata({ path: "/" }),
  title: { absolute: `Loki, 詹詠翔 | ${SITE_NAME}` },
}

const PROOF_LINK =
  "terminal-link underline decoration-muted-foreground/40 underline-offset-4"

/**
 * The home says who he is first: his name, one line on what he builds and
 * three facts that prove it, each linked to its record. The mark, in
 * characters, sits beside them on a wide screen and under them on a phone,
 * and at its foot a small shell has already run `ls`.
 */
export default function Home() {
  return (
    <main className="pointer-events-none fixed inset-0">
      <section
        aria-labelledby="home-title"
        className="pointer-events-auto absolute top-24 corner-left max-w-xl pr-(--gutter) lg:top-44 lg:w-1/2"
      >
        <h1
          id="home-title"
          className={cn(
            "text-headline font-medium tracking-tight",
            enterRow(1)
          )}
        >
          {HOME.title}
        </h1>
        <p className={cn("max-w-measure mt-3 text-pretty", enterRow(2))}>
          {HOME.lead}
        </p>
        <ul className="mt-5 flex flex-col">
          {HOME.proof.map(({ text, href }, index) => (
            <li
              key={text}
              className={cn("text-muted-foreground", enterRow(3 + index))}
            >
              {href.startsWith("/") ? (
                <Link href={href} className={PROOF_LINK}>
                  {text}
                </Link>
              ) : (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={PROOF_LINK}
                >
                  {text}
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <HomeShell counts={COUNTS} />
    </main>
  )
}
