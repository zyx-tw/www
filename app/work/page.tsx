import { cn } from "@/lib/utils"
import { column, enterRow, page } from "@/lib/layout"

import { ProjectsJsonLd } from "@/components/json-ld"
import { SectionTitle } from "@/components/section-title"
import { OpenWindow } from "@/components/site-windows"
import { PROJECT } from "@/lib/copy"
import { projectGroups, projects } from "@/lib/projects"
import { pageMetadata } from "@/lib/site"
import { projectWindow } from "@/lib/windows"

export const metadata = pageMetadata({ title: PROJECT.title, path: "/work" })

export const dynamic = "force-static"

/**
 * Work: every project as a name, in its group, in Info's rhythm: a section
 * title per group, the names under it, 2 to a row on a phone and 3 from lg.
 * The name under the pointer or the keyboard's focus stays lit while the
 * others dim. The breadcrumb names the page, so its title is for screen readers only. A name opens
 * the project in a window over the index; the window links to the
 * project's page. The page scrolls like the others, between the same
 * corners.
 */
export default function WorkPage() {
  let row = 0
  return (
    <main className={cn(column, page)}>
      <ProjectsJsonLd projects={projects} />
      <h1 className="sr-only">{PROJECT.title}</h1>
      <div className="group/names flex flex-col gap-y-(--group)">
        {projectGroups().map((group) => (
          <section key={group.id} aria-labelledby={`group-${group.id}`}>
            <SectionTitle
              id={`group-${group.id}`}
              title={group.label}
              className={cn("text-muted-foreground", enterRow(++row))}
            />
            <ul className="mt-(--lead) grid grid-cols-2 gap-x-5 gap-y-(--row) lg:grid-cols-3">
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
                    className="terminal-link text-left font-medium transition-colors duration-state group-has-[li:hover,li_:focus-visible]/names:not-in-[li:hover,li:has(:focus-visible)]:text-muted-foreground after:absolute after:inset-0 max-sm:after:-inset-y-2"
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
