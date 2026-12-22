import { notFound } from "next/navigation"

import { SectionTitle } from "@/components/section-title"
import { cn } from "@/lib/utils"
import { column, enterRow, page } from "@/lib/layout"

import { Hero, HeroTitle } from "@/components/hero"
import { DiagramFigure } from "@/components/figure-diagram"
import { ProjectDemo } from "@/components/project-demo"
import { ProjectObject } from "@/components/project-object"
import { ProjectPicture } from "@/components/project-picture"
import { Rows } from "@/components/rows"
import { cornerLink } from "@/components/corners"
import { OpenWindow } from "@/components/site-windows"
import { PROJECT } from "@/lib/copy"
import {
  findProject,
  projectPath,
  projectScreens,
  projects,
  type Project as ProjectData,
  type ProjectPage,
} from "@/lib/projects"
import { pageMetadata } from "@/lib/site"

export const dynamic = "force-static"
export const dynamicParams = false

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const project = findProject((await params).slug)
  if (!project) return {}
  return pageMetadata({
    title: project.name,
    path: projectPath(project),
    markdown: `${projectPath(project)}.md`,
    description: project.page?.line ?? `${project.name}: ${project.purpose}.`,
  })
}

/** "https://github.com/zyx1121/peck" as "github.com/zyx1121/peck". */
function bare(href: string) {
  return href.replace(/^https?:\/\//, "").replace(/\/$/, "")
}

/** The details row of every project: when, with what, and where it lives. */
function details(project: ProjectData) {
  return [
    { label: "Year", value: String(project.year) },
    { label: "Built with", value: project.stack.join(", ") },
    // A project that lives in its repository has one address, its code.
    ...(project.href && project.href !== project.code
      ? [{ label: "Site", value: bare(project.href), href: project.href }]
      : []),
    ...(project.code
      ? [{ label: "Code", value: bare(project.code), href: project.code }]
      : []),
    ...(project.docs
      ? [{ label: "Docs", value: bare(project.docs), href: project.docs }]
      : []),
  ]
}

/**
 * One project, the same parts in the same order on every page: its name and
 * one line, the real thing in up to 3 steps, how it works, Loki's part and
 * the details. Everything starts at the column's left edge; the picture and
 * the drawing share its full width.
 */
function Page({
  project,
  page: data,
}: {
  project: ProjectData
  page: ProjectPage
}) {
  const { line, shots, how, part } = data
  return (
    <main className={cn(column, page, "flex-1")}>
      <Hero
        title={<HeroTitle text={project.name} />}
        subtitle={line}
        className="pb-10"
      />
      <ProjectDemo shots={shots} className={enterRow(3)} />

      {how && (
        <section
          aria-labelledby="how-heading"
          className={cn("mt-(--block)", enterRow(4))}
        >
          <SectionTitle id="how-heading" title={PROJECT.how} />
          {/* A box's line runs through the middle of its cell, half a cell in:
              pulled back, it stands on the column's edge. */}
          <DiagramFigure
            diagram={how.figure}
            className="mt-(--lead) -ml-1 **:text-foreground"
          />
          <Rows
            className="mt-10"
            rows={how.points.map(({ term, text }) => ({
              label: term,
              value: text,
            }))}
          />
        </section>
      )}

      {part && (
        <section
          aria-labelledby="part-heading"
          className={cn("mt-(--block)", enterRow(4))}
        >
          <SectionTitle id="part-heading" title={PROJECT.part} />
          <p className="mt-(--lead) max-w-2xl text-pretty">{part}</p>
        </section>
      )}

      <section
        aria-labelledby="details-heading"
        className={cn("mt-(--block)", enterRow(4))}
      >
        <SectionTitle id="details-heading" title={PROJECT.details} />
        <Rows className="mt-(--lead)" rows={details(project)} />
      </section>
    </main>
  )
}

/**
 * A project that is not on the shared layout yet (no `page` in
 * lib/projects.json) keeps its overview and sections.
 */
export default async function Project({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const project = findProject((await params).slug)
  if (!project) notFound()
  if (project.page) return <Page project={project} page={project.page} />

  // A project that lives in its repository has one address, its code.
  const facts = [
    ...(project.href && project.href !== project.code
      ? [{ label: "Site", value: bare(project.href), href: project.href }]
      : []),
    ...(project.code
      ? [{ label: "Code", value: bare(project.code), href: project.code }]
      : []),
    ...(project.docs
      ? [{ label: "Docs", value: bare(project.docs), href: project.docs }]
      : []),
  ]
  const screens = projectScreens(project)
  const sections = project.sections ?? []
  // Rows below the first screen all enter together: the decoder caps the
  // stagger, and nobody waits for row 30 while scrolling.
  const below = enterRow(4 + project.intro.length)

  return (
    <main className={cn(column, page, "flex-1")}>
      <Hero
        title={<HeroTitle text={project.name} />}
        subtitle={
          <>
            {project.purpose}
            {/* What is known about it, as under a note's title. */}
            <span className="mt-3 flex flex-wrap gap-x-5 text-caption">
              <span>{project.year}</span>
              {project.stack.map((name) => (
                <span key={name}>{name}</span>
              ))}
            </span>
          </>
        }
        className="pb-10"
      />

      <ProjectObject slug={project.slug} className={enterRow(3)} />
      {screens && (
        <OpenWindow
          open={screens}
          className={cn(
            cornerLink,
            "mt-3 self-start max-lg:self-center",
            enterRow(3)
          )}
        >
          Screens
        </OpenWindow>
      )}

      <div className="mt-(--lead) flex max-w-2xl flex-col gap-y-(--row)">
        {project.intro.map((paragraph, index) => (
          <p key={index} className={cn("text-pretty", enterRow(4 + index))}>
            {paragraph}
          </p>
        ))}
      </div>

      {sections.map((section, index) => (
        <section
          key={section.title}
          aria-labelledby={`section-${index}`}
          className={cn("mt-(--block)", below)}
        >
          <SectionTitle id={`section-${index}`} title={section.title} />
          <div className="mt-(--lead) flex max-w-2xl flex-col gap-y-(--row)">
            {section.body.map((paragraph, at) => (
              <p key={at} className="text-pretty">
                {paragraph}
              </p>
            ))}
          </div>
          {section.figure?.kind === "picture" && (
            <ProjectPicture
              src={section.figure.src}
              ratio={section.figure.ratio}
              alt={section.figure.alt}
              className="mt-10"
            />
          )}
          {section.figure?.kind === "diagram" && (
            <DiagramFigure diagram={section.figure} className="mt-10" />
          )}
          {section.points && (
            <Rows
              className="mt-10"
              rows={section.points.map(({ term, text }) => ({
                label: term,
                value: text,
              }))}
            />
          )}
        </section>
      ))}

      {facts.length > 0 && (
        <section
          aria-labelledby="facts-heading"
          className={cn("mt-(--block)", below)}
        >
          <SectionTitle id="facts-heading" title="Details" />
          <Rows className="mt-(--lead)" rows={facts} />
        </section>
      )}
    </main>
  )
}
