"use client"

import { HeatmapGrid } from "@/components/status"
import { describeEvent, type StatusData } from "@/lib/github-events"
import { STATUS_COPY } from "@/lib/profile"
import { timeAgo } from "@/lib/time-ago"

import { SectionTitle } from "@/components/section-title"
import { Command } from "@/components/shell"

const LINK =
  "terminal-link underline decoration-muted-foreground/40 underline-offset-4"

/**
 * Info's GitHub status as terminal output: `git log` with one line per
 * recent event (merged, opened or released) in Info's columns (when, what, where), then the year's
 * contributions as a character heatmap.
 */
export function GitLog({
  data,
  className,
}: {
  data: StatusData
  className?: string
}) {
  const profile = `https://github.com/${data.user}`
  return (
    <section aria-labelledby="status-heading" className={className}>
      <SectionTitle id="status-heading" title={STATUS_COPY.title} />
      <Command className="mt-(--lead)">git log</Command>
      <ol className="mt-(--row) flex flex-col gap-y-(--row)">
        {data.events.length === 0 && (
          <li className="text-muted-foreground">{STATUS_COPY.empty}</li>
        )}
        {data.events.map((event) => (
          <li key={event.id} className="flex gap-x-5 max-sm:flex-col">
            {/* The page is prerendered (ISR, 5 min), so the server's
                "3m ago" is stale by the time the client hydrates; the
                client's value is the right one. */}
            <span
              className="w-32 shrink-0 text-body leading-(--text-leading) whitespace-nowrap text-muted-foreground tabular-nums"
              suppressHydrationWarning
            >
              {timeAgo(event.created_at)}
            </span>
            {/* One line: what he did, then where, as "merged zyx-tw/www". */}
            <div className="flex min-w-0 flex-1 gap-x-3 max-sm:flex-wrap">
              <span className="shrink-0">
                {describeEvent(event).text.split(" ")[0]!.toLowerCase()}
              </span>
              <span className="min-w-0 text-muted-foreground max-sm:break-words sm:truncate">
                <a
                  href={`https://github.com/${event.repo.name}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={LINK}
                >
                  {event.repo.name}
                </a>
              </span>
            </div>
          </li>
        ))}
      </ol>
      {data.heatmap && (
        <>
          <div className="mt-(--lead)">
            <HeatmapGrid heatmap={data.heatmap} />
          </div>
          <p className="mt-(--row) flex justify-between gap-x-5 text-body text-muted-foreground">
            <a
              href={profile}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK}
            >
              @{data.user}
            </a>
            <span className="tabular-nums">
              {data.heatmap.totalContributions.toLocaleString("en-US")} this
              year
            </span>
          </p>
        </>
      )}
    </section>
  )
}
