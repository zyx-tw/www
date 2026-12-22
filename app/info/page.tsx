import { cn } from "@/lib/utils"
import { column, enterRow, page } from "@/lib/layout"

import { GitLog } from "@/components/git-log"
import { OpenWindow } from "@/components/site-windows"
import { paperWindow } from "@/lib/windows"
import { SectionTitle } from "@/components/section-title"

import { Hero, HeroTitle } from "@/components/hero"
import { INFO, HOME } from "@/lib/copy"
import { getGithubStatus } from "@/lib/github"
import { FACTS, isMe, SECTIONS, type Entry, type Fact } from "@/lib/resume"
import { pageMetadata } from "@/lib/site"

export const metadata = pageMetadata({ title: INFO.title, path: "/info" })

// The GitHub status is fetched on the server and the page regenerated in the
// background every 5 minutes (ISR), so the SSR HTML carries real events
// instead of "Loading…". force-static keeps the route prerendered even though
// the GitHub fetch carries an Authorization header, which Next would
// otherwise read as a dynamic signal.
export const revalidate = 300
export const dynamic = "force-static"

// Every line enters as its own row, 25ms apart, as on Project: the title is
// row 1, then the bio, each fact, then each section's heading, its
// entries and the fold for the rest, and the GitHub status last.
/**
 * The facts as the page lists them: the CV, then how to reach him, then his
 * paper profiles on one row. The PDF and the Markdown twin keep FACTS as it
 * is.
 */
const PAGE_FACTS: Fact[] = [
  ...FACTS.filter(({ href }) => href?.endsWith(".pdf")),
  ...FACTS.filter(({ label }) => ["Email", "GitHub"].includes(label)),
]

/** His paper profiles, on one row after the facts. */
const PAPERS = [
  { label: "IEEE Xplore", fact: "IEEE Xplore" },
  { label: "Scholar", fact: "Google Scholar" },
  { label: "ORCID", fact: "ORCID" },
].map(({ label, fact }) => ({
  label,
  href: FACTS.find((f) => f.label === fact)!.href!,
}))

// The bio is row 2, then each fact and the papers row.
const FIRST_FACT_ROW = 3
let nextRow = FIRST_FACT_ROW + PAGE_FACTS.length + 1
const SECTION_ROWS = SECTIONS.map(({ entries, more }) => {
  const heading = nextRow
  nextRow += 1 + entries.length + (more ? 1 : 0)
  return heading
})
const STATUS_ROW = nextRow

const LINK =
  "terminal-link underline decoration-muted-foreground/40 underline-offset-4"

/**
 * Titles as displayed: "Wi-Fi" keeps its hyphen and "6 GHz" its space on one
 * line. The data, and so the Markdown, keeps plain characters.
 */
function unbroken(text: string) {
  return text
    .replace(/Wi-Fi/g, "Wi\u2011Fi")
    .replace(/(\d) GHz/g, "$1\u00a0GHz")
}

/**
 * A value that links when it has an address. Another site and a file open
 * in a new tab; a page of this site opens in place.
 */
function Value({ text, href }: { text: string; href?: string }) {
  if (!href) return <>{text}</>
  const away = href.startsWith("http") || href.endsWith(".pdf")
  return (
    <a
      href={href}
      {...(away ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={LINK}
    >
      {text}
    </a>
  )
}

/** `text` with the words of `link` in it as a link. */
function Linked({
  text,
  link,
}: {
  text: string
  link?: { text: string; href: string }
}) {
  const at = link ? text.indexOf(link.text) : -1
  if (!link || at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <Value text={link.text} href={link.href} />
      {text.slice(at + link.text.length)}
    </>
  )
}

/** A paper with an abstract opens from its title. */
function paper(entry: Entry): Entry["windows"] {
  const { what, authors, abstract, href, proceedings, pages, when } = entry
  if (!abstract || !authors || !href || !proceedings) return undefined
  const venue = [proceedings, when, pages && `pp. ${pages}`]
    .filter(Boolean)
    .join(", ")
  return [
    {
      text: what,
      open: paperWindow({
        title: what,
        authors,
        mine: authors.flatMap((author, at) => (isMe(author) ? [at] : [])),
        venue,
        abstract,
        href,
      }),
    },
  ]
}

/** `text` with the words of each window in it as buttons that open it. */
function Opens({
  text,
  windows = [],
}: {
  text: string
  windows?: Entry["windows"]
}) {
  const parts: React.ReactNode[] = []
  let rest = text
  for (const { text: words, open } of windows) {
    const at = rest.indexOf(unbroken(words))
    if (at < 0) continue
    parts.push(rest.slice(0, at))
    parts.push(
      <OpenWindow key={words} open={open} className={LINK}>
        {unbroken(words)}
      </OpenWindow>
    )
    rest = rest.slice(at + unbroken(words).length)
  }
  parts.push(rest)
  return <>{parts}</>
}

/** One line of a list: when, what with the line under it, and where. */
function Row({ entry, className }: { entry: Entry; className?: string }) {
  const { when, what, note, noteLink, authors, where, href, windows } = entry
  return (
    <li className={cn("flex gap-x-5 max-sm:flex-col", className)}>
      <span className="w-32 shrink-0 text-body leading-(--text-leading) whitespace-nowrap text-muted-foreground tabular-nums">
        {when}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-x-5 lg:flex-row lg:justify-between">
        <span className="text-pretty">
          <Opens text={unbroken(what)} windows={windows ?? paper(entry)} />
          {note && (
            <span className="block text-muted-foreground">
              <Linked text={note} link={noteLink} />
            </span>
          )}
          {/* A paper's authors in print order, his own name standing out. */}
          {authors && (
            <span className="block text-muted-foreground">
              {authors.map((author, index) => (
                <span key={author}>
                  {index > 0 && ", "}
                  <span
                    className={cn(
                      "whitespace-nowrap",
                      isMe(author) && "font-medium text-foreground"
                    )}
                  >
                    {author}
                  </span>
                </span>
              ))}
            </span>
          )}
        </span>
        {/* Under the entry until lg; from there at most 16rem wide, so a long
            name wraps in its own column instead of squeezing the other. */}
        <span className="shrink-0 text-pretty text-muted-foreground lg:max-w-64 lg:text-right">
          <Value text={where} href={href} />
        </span>
      </div>
    </li>
  )
}

/**
 * Info reads as a CV: the name, a few facts, then Education, Experience,
 * Publications, Projects and Awards, each newest first, and last what he is
 * doing now on GitHub.
 */
export default async function InfoPage() {
  const status = await getGithubStatus()

  return (
    <main className={cn(column, page, "flex-1")}>
      <Hero title={<HeroTitle text={HOME.title} />} className="pb-(--lead)" />

      {/* Who he is, in two sentences, before the facts. */}
      <div
        className={cn("mb-(--block) flex flex-col gap-y-(--row)", enterRow(2))}
      >
        <p>
          {INFO.bio.map((part) =>
            typeof part === "string" ? (
              part
            ) : (
              // A name stays on one line, hyphen and all.
              <span key={part.href} className="whitespace-nowrap">
                <Value text={part.text} href={part.href} />
              </span>
            )
          )}
        </p>
      </div>

      {/* Facts: a muted label column, then the value. */}
      <dl className="flex flex-col gap-y-(--row)">
        {PAGE_FACTS.map(({ label, value, href, open }, index) => (
          <div
            key={label}
            className={cn(
              "flex gap-x-5 max-sm:flex-col",
              enterRow(FIRST_FACT_ROW + index)
            )}
          >
            <dt className="w-32 shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0">
              {open ? (
                <OpenWindow open={open} className={LINK}>
                  {value}
                </OpenWindow>
              ) : (
                <Value text={value} href={href} />
              )}
            </dd>
          </div>
        ))}
        <div
          className={cn(
            "flex gap-x-5 max-sm:flex-col",
            enterRow(FIRST_FACT_ROW + PAGE_FACTS.length)
          )}
        >
          <dt className="w-32 shrink-0 text-muted-foreground">Papers</dt>
          <dd className="flex flex-wrap gap-x-5">
            {PAPERS.map(({ label, href }) => (
              <Value key={label} text={label} href={href} />
            ))}
          </dd>
        </div>
      </dl>

      {SECTIONS.map(({ id, title, entries, more }, index) => {
        const first = SECTION_ROWS[index]! + 1
        return (
          <section
            key={id}
            id={id}
            aria-labelledby={`${id}-heading`}
            className="mt-(--block) scroll-mt-30"
          >
            <SectionTitle
              id={`${id}-heading`}
              title={title}
              className={enterRow(first - 1)}
            />
            <ol className="mt-(--lead) flex flex-col gap-y-(--row)">
              {entries.map((entry, row) => (
                <Row
                  key={`${entry.when} ${entry.what}`}
                  entry={entry}
                  className={enterRow(first + row)}
                />
              ))}
            </ol>
            {/* The rest of a long list opens in place, under the same
                columns: the count stands where the entries' text starts,
                and takes taps 40px tall. */}
            {more && (
              <details
                className={cn("mt-(--row)", enterRow(first + entries.length))}
              >
                <summary className="relative w-fit cursor-pointer list-none terminal-link text-muted-foreground after:absolute after:inset-x-0 after:-inset-y-2 sm:ml-37 [&::-webkit-details-marker]:hidden">
                  {more.length} more
                </summary>
                <ol className="mt-(--row) flex flex-col gap-y-(--row)">
                  {more.map((entry) => (
                    <Row key={`${entry.when} ${entry.what}`} entry={entry} />
                  ))}
                </ol>
              </details>
            )}
          </section>
        )
      })}

      <GitLog
        data={status}
        className={cn("mt-(--block)", enterRow(STATUS_ROW))}
      />
    </main>
  )
}
