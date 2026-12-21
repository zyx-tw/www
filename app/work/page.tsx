import { cn } from "@/lib/utils"
import { column, enterRow, page } from "@/lib/layout"

import { Hero, HeroTitle } from "@/components/hero"
import { ProjectsJsonLd } from "@/components/json-ld"
import { OpenWindow } from "@/components/site-windows"
import { PROJECT } from "@/lib/copy"
import { projectGroups, projects } from "@/lib/projects"
import { pageMetadata } from "@/lib/site"
import { projectWindow } from "@/lib/windows"

export const metadata = pageMetadata({ title: PROJECT.title, path: "/work" })

export const dynamic = "force-static"

/**
 * Work: every project as a name, in its group. A group is a muted one-word
 * label over its names, 2 to a row on a phone and 3 from lg. A name opens
 * the project in a window over the index; the window links to the
 * project's page. The page scrolls like the others, between the same
 * corners.
 */
export default function WorkPage() {
  let row = 2
  return (
    <main className={cn(column, page)}>
      <ProjectsJsonLd projects={projects} />
      <Hero title={<HeroTitle text={PROJECT.title} />} />
      <div className="mt-10 flex flex-col gap-y-(--lead)">
        {projectGroups().map((group) => (
          <section key={group.id} aria-labelledby={`group-${group.id}`}>
            <h2
              id={`group-${group.id}`}
              className={cn("text-muted-foreground", enterRow(++row))}
            >
              {group.label}
            </h2>
            <ul className="mt-(--row) grid grid-cols-2 gap-x-5 gap-y-(--row) lg:grid-cols-3">
              {group.projects.map((project) => (
                <li
                  key={project.slug}
                  className={cn("relative flex", enterRow(++row))}
                >
                  {/* The button stretches over its cell, and on a phone over
                      half the gap above and below, so a tap between names
                      still lands on one. */}
                  <OpenWindow
                    open={projectWindow(project)}
                    className="terminal-link text-left after:absolute after:inset-0 max-sm:after:-inset-y-2"
                  >
                    {project.name}
                  </OpenWindow>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  )
}
