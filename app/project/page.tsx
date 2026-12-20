import { cn } from "@/lib/utils"
import { column, enterRow } from "@/lib/layout"

import { Hero, HeroTitle } from "@/components/hero"
import { ProjectsJsonLd } from "@/components/json-ld"
import { ProjectList } from "@/components/project-list"
import { ShowcaseObject } from "@/components/project-object"
import { Showcase } from "@/components/showcase"
import { PROJECT } from "@/lib/copy"
import { projects } from "@/lib/projects"
import { pageMetadata } from "@/lib/site"

export const metadata = pageMetadata({ title: PROJECT.title, path: "/project" })

export const dynamic = "force-static"

export default function ProjectPage() {
  return (
    // The page is the screen and does not scroll: the header and the footer
    // stay in the corners, and the space between them, a corner's height
    // (the gutter, a line and the gutter) in from the top and the bottom,
    // is the stage. Its middle line is the screen's.
    //
    // Below lg that space scrolls as one column: title, picture, list.
    //
    // From lg the list is the only thing that scrolls, beside the picture,
    // which stays at the stage's middle with the pointer. The list is a wheel
    // under that pointer (project-list.tsx). The title is for screen readers
    // only there: the top left corner already names the page.
    <main className="fixed inset-x-(--bezel) top-16 bottom-16 overflow-y-auto lg:top-22 lg:bottom-22 lg:overflow-hidden">
      <ProjectsJsonLd projects={projects} />
      <Showcase projects={projects}>
        <div
          className={cn(
            column,
            "flex flex-col pt-5 pb-10 lg:h-full lg:flex-row lg:gap-10 lg:py-0"
          )}
        >
          <div className="contents lg:block lg:h-full lg:w-52 lg:shrink-0">
            <Hero
              className="order-1 lg:sr-only"
              title={<HeroTitle text={PROJECT.title} />}
              subtitle={
                <span className="text-caption">projects {projects.length}</span>
              }
            />
            <ProjectList className="order-3 mt-5 lg:mt-0 lg:h-full" />
          </div>
          <div className="relative order-2 mt-10 lg:mt-0 lg:flex lg:h-full lg:min-w-0 lg:flex-1 lg:items-center">
            {/* The pointer: left of the names, 248 px (the list and the gap)
                from the cell, on the stage's middle line. */}
            <span
              aria-hidden
              className="absolute inset-y-0 right-full mr-62 hidden items-center pr-2 text-(--mark) lg:flex"
            >
              {"\u2192"}
            </span>
            <ShowcaseObject className={cn("w-full", enterRow(2))} />
          </div>
        </div>
      </Showcase>
    </main>
  )
}
