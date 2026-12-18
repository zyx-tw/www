/**
 * Page copy that is not in the shared profile (packages/ui/src/lib/profile.ts),
 * lib/resume.ts or lib/projects.json, so every page and its Markdown twin read
 * one string.
 */
export const HOME = {
  title: "Loki, 詹詠翔.",
  /** His name for titles and share cards. */
  name: "Loki, 詹詠翔",
  /** Who he is in one line: the home's lead and the site's description. */
  lead: "I build infrastructure that people and AI agents both operate: lab clouds, portals and observability. CS master's student at NYCU WinLab.",
  /**
   * The proof under the lead, each from a record: the paper's author list
   * on Crossref, the course's head count from Loki (lib/resume.ts), and
   * Carrel's machine count from its usage report on 2026-12-18.
   */
  proof: [
    {
      text: "First author, IEEE APWCS 2026",
      href: "https://doi.org/10.1109/APWCS71511.2026.11742901",
    },
    { text: "Taught Claude Code to 80 at MediaTek", href: "/info#experience" },
    { text: "Carrel runs 70 lab machines", href: "/project/carrel" },
  ],
} as const

export const PROJECT = { title: "Work" } as const

export const SITE = { title: "Site" } as const
export const DEVICE = { title: "設備" } as const

export const MAP = {
  title: "地圖",
  /** The nav's name for the map, and its description in English. */
  page: "Writing",
  english: "Notes on how I work with Claude Code, written in Chinese.",
  planned: "規劃中",
  after: "先讀",
  systems: "星系",
  notes: "文章",
  length: "字",
  minutes: "分鐘",
  updated: "更新",
  log: "紀錄",
  back: "回到",
  sources: "來源",
  depth: "深度",
  /** By Depth: 1, 2, 3. */
  depths: ["理解", "實作", "底層"],
  kinds: { concept: "觀念", deep: "深讀", field: "經驗" },
  before: "先知道",
  beyond: "讀完之後",
  deeper: "原理",
  uses: "應用",
  related: "相關",
} as const

/** The controls of a note's figures. */
export const FIGURE = {
  next: "下一步",
  again: "重來",
  play: "播放",
  stop: "暫停",
  right: "正確：",
  wrong: "再想想：",
} as const

export const INFO = {
  title: "About",
  /** Who he is, before the facts. */
  bio: [
    "I'm a CS master's student at NYCU WinLab, advised by Chien-Chao Tseng.",
    "I build the lab's infrastructure for people and their AI agents: Carrel for machines, and the Portal for everyday lab work.",
  ],
} as const

export const NOT_FOUND = {
  title: "Signal lost.",
  lead: "These pages exist:",
  agents: "For agents",
  llms: "what this site is and how an agent should read it",
  twin: "as Markdown",
} as const
