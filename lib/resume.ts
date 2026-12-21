import cvPages from "@/lib/cv-pages.json"
import { EMAIL } from "@/lib/profile"
import {
  boardWindow,
  cardWindow,
  imageWindow,
  pdfWindow,
  type WindowDescriptor,
} from "@/lib/windows"

import { projectPath, projects } from "@/lib/projects"
import { SOCIAL } from "@/lib/site"

/**
 * The about page's CV, as data so /info and /info.md say the same thing.
 * Entries come from a record or from Loki himself: the degrees, the award,
 * the technician certificates and the coaching from school documents, each paper's authors and pages
 * from its DOI record or its PDF, each project from Project or from its
 * repository or report, and the advisor, the lab work, the MediaTek course
 * and its head count, the TANET paper and the internship's months from
 * Loki. Other client work stays off.
 */

/** His name as his papers print it, and as their author lists shorten it. */
export const NAME = "Yong-Xiang Zhan"
/** His name in an author list: in full, as the paper prints it. */
export const ME = NAME

/** A name as IEEE initials: "Yong-Xiang Zhan" is "Y.-X. Zhan". */
export function initials(name: string) {
  const words = name.split(" ")
  const family = words.pop()
  const given = words.map((word) =>
    word
      .split("-")
      .map((part) => (part.endsWith(".") ? part : `${part[0]}.`))
      .join("-")
  )
  return [...given, family].join(" ")
}

/** Whether `author` is him, in full or as initials. */
export function isMe(author: string) {
  return author === ME || author === initials(ME)
}

/** A labelled fact; one with `href` renders as a link. */
export type Fact = {
  label: string
  value: string
  href?: string
  /** What the value opens in a window on Info, instead of a new tab. */
  open?: WindowDescriptor
}

export const FACTS: Fact[] = [
  { label: "From", value: "Changhua, Taiwan" },
  { label: "Email", value: EMAIL, href: `mailto:${EMAIL}` },
  ...SOCIAL.map(({ label, handle, href }) => ({ label, value: handle, href })),
  // His author profile, which lists the three IEEE papers below.
  {
    label: "IEEE Xplore",
    value: "Author profile",
    href: "https://ieeexplore.ieee.org/author/640961431173820",
  },
  {
    label: "Google Scholar",
    value: "Profile",
    href: "https://scholar.google.com/citations?user=SNFwXa4AAAAJ",
  },
  {
    label: "ORCID",
    value: "0009-0007-7012-9888",
    href: "https://orcid.org/0009-0007-7012-9888",
  },
  // The same CV set in LaTeX: scripts/cv.ts writes it from this file.
  {
    label: "CV",
    value: "PDF",
    href: "/info.pdf",
    open: pdfWindow("CV", "/info.pdf", cvPages),
  },
]

/** A row of a resume list: when, what, and where, linked when it has an address. */
/** The lab, as its site names it; winlab.tw sends visitors there. */
export const LAB = { text: "NYCU WinLab", href: "https://www.winlab.tw" }
/** The advisor, linked to his own site, as his department page does. */
export const ADVISOR = {
  text: "Chien-Chao Tseng",
  href: "https://sites.google.com/view/cctseng",
}

export type Entry = {
  when: string
  what: string
  where: string
  href?: string
  /** A muted line under `what`, such as an advisor or a head count. */
  note?: string
  /** Words of `what` that open a window: a photo, a certificate. */
  windows?: { text: string; open: WindowDescriptor }[]
  /** A name in the note that links to its page. */
  noteLink?: { text: string; href: string }
  /**
   * A paper's authors in print order, in full as the paper prints them
   * (initials where the full name is not on record); he is `ME`.
   */
  authors?: string[]
  /** The proceedings a paper is in, as a citation names them. */
  proceedings?: string
  /** A paper's pages in its proceedings. */
  pages?: string
  /** A paper's abstract as published, shown in its window on Info. */
  abstract?: string
  /**
   * What he did there, a line each. The PDF and the Markdown twin carry
   * them; a row of the page does not have the room.
   */
  points?: string[]
  /** What a project is built with, beside its name in the PDF. */
  stack?: string[]
}

export type Section = {
  id: string
  title: string
  entries: Entry[]
  /** The rest of a long list: folded on the page, left off the PDF. */
  more?: Entry[]
}

/**
 * Everything on Project, in its order, each linked to its page here. The list
 * comes from lib/projects.json, so a project added to Project is on the CV.
 */
const WORKS: Entry[] = projects.map((project) => ({
  when: String(project.year),
  what: project.purpose[0]!.toUpperCase() + project.purpose.slice(1),
  where: project.name,
  href: projectPath(project),
  stack: project.stack,
}))

/** Public repositories and school work that have no page on Project. */
const REPOS: Entry[] = [
  {
    when: "2026",
    what: "Controller board for a vacuum sealer",
    where: "vacuum-controller",
    windows: [
      {
        text: "Controller board for a vacuum sealer",
        open: boardWindow(
          "vacuum-controller",
          "Controller board for a vacuum sealer"
        ),
      },
    ],
  },
  {
    when: "2026",
    what: "Now playing inside Claude Code",
    where: "music-mod",
    href: "https://github.com/zyx1121/music-mod",
  },
  {
    when: "2026",
    what: "Today's schedule inside Claude Code",
    where: "today-mod",
    href: "https://github.com/zyx1121/today-mod",
  },
  {
    when: "2026",
    what: "Idea to paper with simulated peer review",
    where: "paper-generator",
    href: "https://github.com/zyx1121/paper-generator",
  },
  {
    when: "2026",
    what: "A Telegram to Claude Code agent template",
    where: "agent-template",
    href: "https://github.com/zyx1121/agent-template",
  },
  {
    when: "2026",
    what: "A Pokémon trail behind the cursor",
    where: "cursormon",
    href: "https://github.com/zyx1121/cursormon",
  },
  {
    when: "2026",
    what: "Shake the cursor to act on the UI under it",
    where: "shake",
    href: "https://github.com/zyx1121/shake",
  },
  {
    when: "2026",
    what: "A pixel-art Ditto statusline for Claude Code",
    where: "ditto",
    href: "https://github.com/zyx1121/ditto",
  },
  {
    when: "2025",
    what: "Meal ordering for NYCU WinLab",
    where: "bento.winlab.tw",
    href: "https://github.com/NYCU-WinLab/bento.winlab.tw",
  },
  {
    when: "2025",
    what: "Personal file search with hybrid retrieval",
    where: "archive",
    href: "https://github.com/zyx1121/archive",
  },
  {
    when: "2025",
    what: "A command-line tool for Google searches",
    where: "autosearch",
    href: "https://github.com/zyx1121/autosearch",
  },
  {
    when: "2024",
    what: "Find My item locations as an API",
    where: "findmy-api",
    href: "https://github.com/zyx1121/findmy-api",
  },
  {
    when: "2023–2024",
    what: "FPGA data system for a lunar magnetometer",
    where: "NTUST capstone",
  },
  {
    when: "2023",
    what: "WebRTC live streaming site",
    where: "ntust.live",
    href: "https://github.com/zyx1121/ntust.live",
  },
]

const PROJECTS = [...WORKS, ...REPOS]

/**
 * The projects the page opens on and the PDF lists, by name. The others
 * fold under "more".
 */
const SELECTED = [
  "AIntern",
  "Carrel",
  "Golem",
  "Sensorium",
  "Plump",
  "NYCU AI",
  "WinLab Portal",
  "Sense",
  "QuickVM",
  "PerfectSocket",
  "mmWave Dashboard",
  "OpenWiFi AFC",
  "Jenkins Terminal",
]

for (const name of SELECTED) {
  if (!PROJECTS.some(({ where }) => where === name)) {
    throw new Error(`resume: no project named ${name}`)
  }
}

/**
 * The resume's lists in page order, by kind as a CV sorts them, newest
 * entry first in each.
 */
export const SECTIONS: Section[] = [
  {
    id: "education",
    title: "Education",
    entries: [
      {
        when: "2025–NOW",
        what: "M.S. Computer Science",
        note: `Advisor: ${ADVISOR.text}`,
        noteLink: ADVISOR,
        points: [
          "Research: automated frequency coordination (AFC) for 6 GHz Wi-Fi and its compliance testing",
        ],
        where: LAB.text,
        href: LAB.href,
      },
      {
        when: "2021–2025",
        what: "B.S. Electronic Engineering",
        points: ["Capstone: FPGA data system for a lunar magnetometer"],
        where: "NTUST",
        href: "https://www.ntust.edu.tw",
      },
    ],
  },
  {
    id: "experience",
    title: "Experience",
    entries: [
      {
        when: "2025–NOW",
        what: "Builds and runs the lab's services",
        note: "Portal, Carrel, Video and the lab website",
        points: [
          "Carrel: every member asks an agent for machines on the lab's Proxmox VE cluster, through one MCP endpoint",
          "Portal: one site for the lab's meetings, door access, orders and paperwork, open to agents over MCP",
        ],
        where: LAB.text,
        href: LAB.href,
      },
      {
        when: "2026",
        what: "Instructor, Claude Code course",
        note: "80 attendees on August 5, 2026",
        points: [
          "Wrote the course, Claude Code CLI: Concepts and Practice, and built its hands-on lab platform",
        ],
        where: "MediaTek",
      },
      {
        when: "2024–2025",
        what: "Intern, SONiC switch test automation",
        note: "May 2024 to May 2025",
        where: "Clounix",
      },
      {
        when: "2022–2024",
        what: "Volunteer coach, skills competition",
        where: "Shalu Vocational High School",
      },
    ],
  },
  {
    id: "publications",
    title: "Publications",
    entries: [
      {
        when: "2026",
        what: "An Automated and Optimized Framework for 6 GHz Wi-Fi AFC Compliance Verification",
        authors: [
          ME,
          "Chin-Ya Huang",
          "Chien-Chao Tseng",
          "Zheng-Han Wu",
          "Jie-Long Lin",
          "Jia-Ru Li",
          "Yu-Ming Chen",
        ],
        proceedings:
          "IEEE VTS Asia Pacific Wireless Communications Symposium (APWCS)",
        pages: "236–240",
        where: "APWCS 2026",
        href: "https://doi.org/10.1109/APWCS71511.2026.11742901",
        abstract:
          "To enable Wi-Fi operation in the 6 GHz band while protecting incumbent services, Automatic Frequency Coordination (AFC) serves as the key interference-mitigation mechanism. To certify AFC compliance, the Wi-Fi Alliance (WFA) defined the AFC Device Compliance Test Plan and released the AFC DUT (device under test) Test Harness as its reference implementation. The harness, however, exhibits vendor lock-in on both ends: the Control App must be cross-compiled and installed on each DUT, and the spectrum-analyzer driver supplied with the harness targets only one instrument vendor, an instrument that not every compliance laboratory can afford. In this paper, we propose a single-host automation architecture that opens both ends to extension without rebuilding the harness. On the DUT side, we relocate the Control App from the DUT to the Test Harness host and drive each DUT through Secure Shell (SSH) with an externally configurable command mapping table that decouples abstract control intents from device-specific commands. On the instrument side, we introduce a vendor-neutral spectrum-analyzer module behind the existing test-script interface so that any commercial analyzer can be supported by adding a single driver file. Our evaluation across three vendor DUTs confirms that the proposed architecture preserves the existing Test Harness and Test Scripts while removing per-DUT cross-compilation and per-instrument rebuilds, reducing each new DUT or analyzer to a configuration edit or a single driver file.",
      },
      {
        when: "2025",
        what: "6 GHz Wi-Fi 自動頻率協調系統之 DUT 測試環境自動化改良",
        authors: [
          initials(ME),
          "C.-Y. Huang",
          "C.-C. Tseng",
          "Z.-H. Wu",
          "J.-L. Lin",
          "J.-R. Li",
          "Y.-M. Chen",
        ],
        proceedings: "Taiwan Academic Network Conference (TANET)",
        where: "TANET 2025",
        href: "https://tanet2025.niu.edu.tw",
      },
      {
        when: "2025",
        what: "CodedMyRoute: Design and Implementation of Software Defined Reliable Routing Scheme for Satellite IoTs",
        authors: [
          "Jia-Ding Lin",
          "Chin-Ya Huang",
          "Shih-Han Lin",
          "Wei Chen",
          ME,
        ],
        proceedings:
          "IEEE VTS Asia Pacific Wireless Communications Symposium (APWCS)",
        pages: "1–5",
        where: "APWCS 2025",
        href: "https://doi.org/10.1109/APWCS67981.2025.11151927",
        abstract:
          "Satellite Internet of things (SIoTs) plays an important role in delivering wireless services in the maritime industry. However, the presence of link bandwidth fluctuation or wireless security threats in the network would cause packet loss and the network reliability degradation. Considering the long transmission latency between the satellite and the wireless device on the ground, packet retransmission might not be efficient. In this paper, we adopt the software defined networking and propose a Network Coding assisted Distributed Routing (CodedMyRoute) scheme to support the reliable packet forwarding in satellite networks. Specifically, CodedMyRoute actively monitors the network condition and utilizes the available link bandwidth to adaptively introduce redundancy for wireless transmission failure recovery. Therefore, packets can be delivered reliably. Moreover, the proposed CodedMyRoute is integrated into the open source programming protocol-independent packet processors (P4) switch, and the evaluation results present the improved end-to-end reliability.",
      },
      {
        when: "2024",
        what: "Exploring Automated Frequency Coordination System for 6 GHz Wi-Fi in Taiwan",
        authors: [
          "Ping-Yu Ho",
          "Lin Lee",
          "Yen-Ting Kuo",
          "Cheng-Chih Chien",
          ME,
          "Ming-Hsi Ho",
          "Chin-Ya Huang",
          "Yu-Ming Chen",
          "Chieh-Lung Lin",
          "Cheng-Han Wu",
          "Chien-Chao Tseng",
        ],
        proceedings: "International Computer Symposium (ICS)",
        pages: "139–144",
        where: "ICS 2024",
        href: "https://doi.org/10.1109/ICS64339.2024.00032",
        abstract:
          "Federal Communications Commission (FCC) opens the usage of the 6 GHz frequency band for Wi-Fi to accommodate the growing service demands. To better coordinate the licensed services, the Automatic Frequency Coordination (AFC) system is developed so that Wi-Fi can utilize the available channels over the 6 GHz frequency band for service delivery without interfering with the existing licensed services. In this paper, we investigate and resolve the challenge of deploying the AFC system in Taiwan via the Open AFC project. Specifically, a data format conversion procedure is proposed to integrate Taiwan's available terrain data into the AFC system. Current results not only show the compatibility and precision of the conversion but also illustrate the possibility of deploying the AFC system for Wi-Fi 6E/7 in Taiwan.",
      },
    ],
  },
  {
    id: "projects",
    title: "Projects",
    entries: PROJECTS.filter(({ where }) => SELECTED.includes(where)),
    more: PROJECTS.filter(({ where }) => !SELECTED.includes(where)),
  },
  {
    id: "awards",
    title: "Awards and certificates",
    entries: [
      {
        when: "2021",
        what: "Level B technician, computer hardware fabrication",
        windows: [
          {
            text: "Level B technician, computer hardware fabrication",
            open: cardWindow(
              "computer-hardware-b",
              "Level B technician, computer hardware fabrication"
            ),
          },
        ],
        where: "Ministry of Labor",
      },
      {
        when: "2020",
        what: "1st place in computer repair",
        windows: [
          {
            text: "1st place in computer repair",
            open: imageWindow(
              "1st place in computer repair",
              "/info/computer-repair-award.webp",
              "Receiving the award for 1st place in computer repair",
              { width: 591, height: 332 }
            ),
          },
        ],
        where: "National Vocational High School Skills Competition",
      },
      {
        when: "2019–2020",
        what: "Level C technician: hardware, software design, software application",
        windows: [
          {
            text: "hardware",
            open: cardWindow(
              "computer-hardware-c",
              "Level C technician, computer hardware fabrication"
            ),
          },
          {
            text: "software design",
            open: cardWindow(
              "software-design-c",
              "Level C technician, computer software design"
            ),
          },
          {
            text: "software application",
            open: cardWindow(
              "software-application-c",
              "Level C technician, computer software application"
            ),
          },
        ],
        where: "Ministry of Labor",
      },
    ],
  },
]
