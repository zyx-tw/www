import { screensWindow } from "@/lib/windows"
import type { Dial, Diagram, Lesson, Quiz, Trace } from "@/lib/figures"

import data from "./projects.json"

/** A picture in a section, captured so its text reads at page size. */
export type Picture = {
  kind: "picture"
  src: string
  /** The file's shape: 16:9 or 4:3. */
  ratio: "wide" | "standard"
  /** What it shows, for the Markdown twin and screen readers. */
  alt: string
}

export type { Dial, Diagram, Lesson, Quiz, Trace }

export type Figure = Picture | Diagram | Lesson | Quiz | Trace | Dial

/** One part of a project's page, from the overview toward the detail. */
export type Section = {
  title: string
  body: string[]
  /** A note's one line to leave with, set apart in the middle. */
  callout?: string
  figure?: Figure
  /** Terms with one line each, set in the label column of the details. */
  points?: { term: string; text: string }[]
}

/** One step of a project's demo: a still, and what the person does or gets. */
export type Shot = {
  /** 2:1, 2560x1280, webp under public/work/<slug>/, demo data only. */
  src: string
  /** 10:11, 1200x1320, the same moment at a phone's width. */
  phone: string
  /** What it shows, for the Markdown twin and screen readers. */
  alt: string
  /** One verb. Left out when the project has a single picture. */
  label?: string
  /** One line under the picture. */
  text?: string
}

/** A box in a project's drawing: what it is called, and what it does. */
export type FlowNode = { name: string; text: string }

/** How a project works, from the top down (components/flow.tsx). */
export type Flow = {
  rows: {
    /** How the row above reaches this one. */
    via?: string
    /** 1 to 3 boxes. */
    boxes: FlowNode[]
  }[]
  /** The drawing in words, for the Markdown twin and screen readers. */
  alt: string
}

/**
 * A project's page, the same parts in the same order for every project. A
 * part with nothing true to say is left out.
 */
export type ProjectPage = {
  /** What it is and for whom, for a reader who has never heard of it. */
  line: string
  /** The real thing, in 3 steps at most. */
  shots: Shot[]
  /** For a reader who builds such things: 1 drawing and 3 points at most. */
  how?: { flow: Flow; points: { term: string; text: string }[] }
  /** What Loki did, and a result that can be checked. */
  part?: string
}

export type Project = {
  /** File-safe id; the preview files are named after it. */
  slug: string
  /**
   * The name the project gives itself, the same string on Work, in its
   * window, on its page and in the breadcrumb. Each word starts with a
   * capital unless the project writes it otherwise (AIntern, mmWave), and
   * an abbreviation stays in capitals (AIAS, AFC). Never a repository slug,
   * never with a subtitle.
   */
  name: string
  /** Its group on Work (GROUPS). */
  group: GroupId
  /** The year it started, for Info's list of projects. */
  year: number
  /** Where it runs, or its public repository. Left out when neither is public. */
  href?: string
  /** Its source code, when the repository is public. */
  code?: string
  /** Its public documentation, shown under Details. */
  docs?: string
  /**
   * Real screens of a larger project, 2x webp under public/work/<slug>/,
   * opened in a window from the list and the project's page. Taken from
   * public pages or demo data only.
   */
  screens?: { src: string; alt: string }[]
  /** What it is for, in about 32 characters: the row shows it on one line. */
  purpose: string
  /** Its page at /work/<slug>. The fields below serve pages not on it yet. */
  page?: ProjectPage
  /** A few short paragraphs, one idea each. */
  intro: string[]
  /**
   * The rest of its page, for a project with more to say: how it works, its
   * parts and how it is built, each with a figure where one helps.
   */
  sections?: Section[]
  /** What it is built with, a handful of names. */
  stack: string[]
  /**
   * Written by `bun run pictures` (scripts/pixel): a 1440x1080 pixel drawing
   * of the product as one machine, and its dithered twin. `focus` places any
   * spare space as two percentages. `zoom`, `source` and `selector` belong to
   * `bun run previews`, which captures the live site instead.
   */
  preview: {
    image: string
    dither: string
    focus: string
    zoom?: number
    source?: string
    selector?: string
  }
}

/** Work's groups, in order: one word each. */
export const GROUPS = [
  { id: "infrastructure", label: "Infrastructure" },
  { id: "agents", label: "Agents" },
  { id: "lab", label: "Lab" },
  { id: "tools", label: "Tools" },
] as const

export type GroupId = (typeof GROUPS)[number]["id"]

/**
 * The single project list: /work, each project's
 * page at /work/<slug>, their Markdown twins and llms.txt (lib/markdown.ts),
 * the JSON-LD and the preview capture script all read lib/projects.json, so adding a project is one edit there.
 */
export const projects = data as Project[]

/**
 * Work's index: each group with its projects, the larger ones (with real
 * screens) first, then in the order of lib/projects.json.
 */
export function projectGroups() {
  return GROUPS.map((group) => ({
    ...group,
    projects: projects
      .filter((project) => project.group === group.id)
      .sort(
        (a, b) => Number(!!b.screens?.length) - Number(!!a.screens?.length)
      ),
  }))
}

/** The project's own page on this site. */
export function projectPath(project: Pick<Project, "slug">) {
  return `/work/${project.slug}`
}

export function findProject(slug: string) {
  return projects.find((project) => project.slug === slug)
}

/** The window with a project's screens, and its site when it has one. */
export function projectScreens(project: Project) {
  return project.screens
    ? screensWindow(project.name, project.screens, project.href)
    : undefined
}
