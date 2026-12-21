import { cn } from "@/lib/utils"
import { column, enterRow } from "@/lib/layout"

import { Hero, HeroTitle } from "@/components/hero"
import { ProjectList } from "@/components/project-list"
import { ShowcaseObject } from "@/components/project-object"
import { Showcase } from "@/components/showcase"
import { PROJECT } from "@/lib/copy"
import { projects } from "@/lib/projects"

export const metadata = { title: "Work A", robots: { index: false } }

/**
 * Take A: today's list and picture in a fixed frame. The page never
 * scrolls: the corners stay put, and the space between them is the stage.
 * On a phone the title and a smaller picture stay at the top and only the list scrolls under them. From lg it is today's page.
 */
export default function WorkA() {
  return (
    <main className="fixed inset-x-(--bezel) top-16 bottom-16 lg:top-22 lg:bottom-22">
      <Showcase projects={projects}>
        <div
          className={cn(
            column,
            "flex h-full flex-col pt-5 lg:flex-row lg:gap-10 lg:py-0"
          )}
        >
          <div className="contents lg:block lg:h-full lg:w-52 lg:shrink-0">
            <Hero
              className="order-1 shrink-0 lg:sr-only"
              title={<HeroTitle text={PROJECT.title} />}
              subtitle={
                <span className="text-caption">projects {projects.length}</span>
              }
            />
            <ProjectList className="order-3 min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto overscroll-contain pb-5 lg:h-full lg:flex-none lg:pb-0" />
          </div>
          <div className="relative order-2 my-5 shrink-0 lg:my-0 lg:flex lg:h-full lg:min-w-0 lg:flex-1 lg:items-center">
            <span
              aria-hidden
              className="absolute inset-y-0 right-full mr-62 hidden items-center pr-2 text-(--mark) lg:flex"
            >
              {"\u2192"}
            </span>
            <ShowcaseObject
              className={cn("w-full max-lg:[&_canvas]:max-w-48", enterRow(2))}
            />
          </div>
        </div>
      </Showcase>
    </main>
  )
}
