import Link from "next/link"

import { cn } from "@/lib/utils"
import { column, enterRow, page } from "@/lib/layout"

import { Command, Cursor, RequestedPath } from "@/components/shell"
import { SignalLost } from "@/components/signal-lost"
import { MAP, NOT_FOUND } from "@/lib/copy"
import { systemPath, systems } from "@/lib/map"
import { PAGES, WRITING_ENABLED } from "@/lib/site"

// Two columns, as `ls -l` lines up its names: the path, then what it is.
const ROW = "relative flex gap-x-5 max-sm:flex-col"
const NAME = "w-44 shrink-0"
const LINK = "terminal-link after:absolute after:inset-0"

/**
 * The 404 page, for people and agents, as a shell session: the visitor's
 * `cd` fails, `ls /` lists every page, `ls /map` the map's systems, and a comment lists llms.txt and the
 * Markdown twins. Markdown requests get /404.md instead (next.config.mjs).
 */
export default function NotFound() {
  return (
    <main className={cn(column, page, "flex-1")}>
      <div className={cn("pb-(--block)", enterRow(1))}>
        <Command>
          cd <RequestedPath />
        </Command>
        <h1 className="mt-(--row) text-title font-medium text-foreground">
          {NOT_FOUND.title}
        </h1>
        <SignalLost className="mt-(--lead) block h-48 w-full" />
      </div>
      <section aria-label={NOT_FOUND.lead} className={enterRow(2)}>
        <Command>ls /</Command>
        <ul className="mt-(--row) flex flex-col gap-y-(--row)">
          {PAGES.map(({ path, summary }) => (
            <li key={path} className={ROW}>
              <span className={NAME}>
                <Link href={path} className={LINK}>
                  {path}
                </Link>
              </span>
              <span className="text-muted-foreground">{summary}</span>
            </li>
          ))}
        </ul>
      </section>
      {WRITING_ENABLED && (
        <section
          aria-label={MAP.title}
          className={cn("mt-(--block)", enterRow(3))}
        >
          <Command>ls /map</Command>
          <ul lang="zh-Hant" className="mt-(--row) flex flex-col gap-y-(--row)">
            {systems.map((system) => (
              <li key={system.slug} className={ROW}>
                <span className={NAME}>
                  <Link href={systemPath(system)} className={LINK}>
                    {system.name}
                  </Link>
                </span>
                <span className="text-muted-foreground">{system.line}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section
        aria-labelledby="agents-heading"
        className={cn("mt-(--block)", enterRow(4))}
      >
        <h2 id="agents-heading" className="text-muted-foreground">
          <span aria-hidden="true"># </span>
          {NOT_FOUND.agents.toLowerCase()}
        </h2>
        <ul className="mt-(--row) flex flex-col gap-y-(--row)">
          <li className={ROW}>
            <span className={NAME}>
              <a href="/llms.txt" className={LINK}>
                /llms.txt
              </a>
            </span>
            <span className="text-muted-foreground">{NOT_FOUND.llms}</span>
          </li>
          {PAGES.map(({ markdown, label }) => (
            <li key={markdown} className={ROW}>
              <span className={NAME}>
                <a href={markdown} className={LINK}>
                  {markdown}
                </a>
              </span>
              <span className="text-muted-foreground">
                {label} {NOT_FOUND.twin}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <Command className={cn("mt-(--block)", enterRow(5))}>
        <Cursor />
      </Command>
    </main>
  )
}
