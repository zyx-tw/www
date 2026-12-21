import { cn } from "@/lib/utils"
import { column, enterRow, page } from "@/lib/layout"

import { Hero, HeroTitle } from "@/components/hero"
import { ProjectsJsonLd } from "@/components/json-ld"
import { OpenWindow } from "@/components/site-windows"
import { PROJECT } from "@/lib/copy"
import { projects, type Project } from "@/lib/projects"
import { pageMetadata } from "@/lib/site"
import { projectWindow } from "@/lib/windows"

export const metadata = pageMetadata({ title: PROJECT.title, path: "/project" })

export const dynamic = "force-static"

// The larger projects, the ones with real screens, come first.
const large = projects.filter((project) => project.screens?.length)
const rest = projects.filter((project) => !project.screens?.length)

/**
 * Names in the page's column, 2 to a row on a phone and 3 from lg. A name
 * opens its project in a window over the index; the window links to the
 * project's page.
 */
function Index({
  items,
  from,
  className,
}: {
  items: Project[]
  from: number
  className?: string
}) {
  return (
    <ul
      className={cn(
        "grid grid-cols-2 gap-x-5 gap-y-(--row) lg:grid-cols-3",
        className
      )}
    >
      {items.map((project, index) => (
        <li
          key={project.slug}
          className={cn("relative flex", enterRow(from + index))}
        >
          {/* The button stretches over its cell, and on a phone over half
              the gap above and below, so a tap between names still lands
              on one. */}
          <OpenWindow
            open={projectWindow(project)}
            className="terminal-link text-left after:absolute after:inset-0 max-sm:after:-inset-y-2"
          >
            {project.name}
          </OpenWindow>
        </li>
      ))}
    </ul>
  )
}

/**
 * Work: every project as a name in a tidy index, the larger ones first. The
 * page scrolls like the others, between the same corners.
 */
export default function ProjectPage() {
  return (
    <main className={cn(column, page)}>
      <ProjectsJsonLd projects={projects} />
      <Hero
        title={<HeroTitle text={PROJECT.title} />}
        subtitle={
          <span className="text-caption">projects {projects.length}</span>
        }
      />
      <Index items={large} from={3} className="mt-10" />
      <Index items={rest} from={3 + large.length} className="mt-(--lead)" />
    </main>
  )
}
