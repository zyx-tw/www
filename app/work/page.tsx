import { cn } from "@/lib/utils"
import { column, page } from "@/lib/layout"

import { ProjectsJsonLd } from "@/components/json-ld"
import { WorkIndex } from "@/components/work-index"
import { PROJECT } from "@/lib/copy"
import { projectGroups, projects } from "@/lib/projects"
import { pageMetadata } from "@/lib/site"
import { projectWindow } from "@/lib/windows"

export const metadata = pageMetadata({ title: PROJECT.title, path: "/work" })

export const dynamic = "force-static"

/**
 * Work: every project as a name, in its group, 2 to a row on a phone and 3
 * from lg, with its drawing in the star's light (components/work-index.tsx).
 * The breadcrumb names the page, so its title is for screen readers only. A
 * name opens the project in a window over the index; the window links to the
 * project's page. The page scrolls like the others, between the same corners.
 */
export default function WorkPage() {
  return (
    <main className={cn(column, page)}>
      <ProjectsJsonLd projects={projects} />
      <h1 className="sr-only">{PROJECT.title}</h1>
      <WorkIndex
        groups={projectGroups().map(({ id, label, projects }) => ({
          id,
          label,
          projects: projects.map((project) => ({
            slug: project.slug,
            name: project.name,
            open: projectWindow(project),
          })),
        }))}
      />
    </main>
  )
}
