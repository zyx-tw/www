import { readFileSync } from "node:fs"

// The canonical origin and every page with its Markdown twin, shared with the
// app (lib/site.ts reads the same file).
const site = JSON.parse(
  readFileSync(new URL("./lib/site.json", import.meta.url), "utf8")
)

// Asking for Markdown: `Accept: text/markdown`, alone or among other types.
const wantsMarkdown = {
  type: "header",
  key: "accept",
  value: ".*text/markdown.*",
}

// Work (/work) is off in production while it is redesigned; `next dev`
// keeps it. The same switch as WORK_ENABLED in lib/site.ts.
const workEnabled =
  site.workInProduction || process.env.NODE_ENV !== "production"

const pages = site.pages.filter(({ path }) => workEnabled || path !== "/work")

/** @type {import('next').NextConfig} */
const nextConfig = {
  // `next dev` behind the preview host www-dev.zyx.tw loads its scripts and
  // hot reload from there; production builds ignore this.
  allowedDevOrigins: ["www-dev.zyx.tw"],
  // The preview shows the page as it ships, without the dev badge.
  devIndicators: false,
  // The container build (Dockerfile) asks for a standalone server, traced
  // from the monorepo root so the workspace packages come along.
  ...(process.env.NEXT_OUTPUT === "standalone"
    ? {
        output: "standalone",
      }
    : {}),
  serverExternalPackages: ["exifr"],
  // Old addresses keep working: Contact joined About on 2026-09-28, the Made
  // pages joined Works on 2026-10-16, and on 2026-11-15 About became Info
  // and Works became Project.
  async redirects() {
    return [
      ...(workEnabled
        ? []
        : [{ source: "/work", destination: "/", permanent: false }]),
      { source: "/contact", destination: "/info", permanent: true },
      { source: "/contact.md", destination: "/info.md", permanent: true },
      { source: "/about", destination: "/info", permanent: true },
      { source: "/about.md", destination: "/info.md", permanent: true },
      { source: "/made", destination: "/work", permanent: true },
      { source: "/made.md", destination: "/work.md", permanent: true },
      { source: "/made/:path*", destination: "/work", permanent: true },
      { source: "/works", destination: "/work", permanent: true },
      ...["ui", "link", "time", "good"].flatMap((slug) => [
        { source: `/project/${slug}`, destination: "/site", permanent: true },
        {
          source: `/project/${slug}.md`,
          destination: "/site.md",
          permanent: true,
        },
      ]),
      { source: "/works.md", destination: "/work.md", permanent: true },
      {
        source: "/works/:slug",
        destination: "/work/:slug",
        permanent: true,
      },
      // Project became Work on 2026-12-21: one word for the nav, the path
      // and the title. The four retired sites above keep their own redirects.
      { source: "/project", destination: "/work", permanent: true },
      { source: "/project.md", destination: "/work.md", permanent: true },
      {
        source: "/project/:slug\\.md",
        destination: "/work/:slug.md",
        permanent: true,
      },
      {
        source: "/project/:slug",
        destination: "/work/:slug",
        permanent: true,
      },
      // Four notes on the map joined the notes that cover them (2026-11-16).
      {
        source: "/map/beyond/names-to-guess",
        destination: "/map/machines/what-runs-where",
        permanent: true,
      },
      {
        source: "/map/beyond/names-to-guess.md",
        destination: "/map/machines/what-runs-where.md",
        permanent: true,
      },
      {
        source: "/map/machines/one-plugin-catalog",
        destination: "/map/basics/plugin-ships-by-version",
        permanent: true,
      },
      {
        source: "/map/machines/one-plugin-catalog.md",
        destination: "/map/basics/plugin-ships-by-version.md",
        permanent: true,
      },
      {
        source: "/map/principles/skills-stay-general",
        destination: "/map/basics/skill-loads-on-demand",
        permanent: true,
      },
      {
        source: "/map/principles/skills-stay-general.md",
        destination: "/map/basics/skill-loads-on-demand.md",
        permanent: true,
      },
      {
        source: "/map/principles/done-means-verified",
        destination: "/map/basics/what-claude-code-is",
        permanent: true,
      },
      {
        source: "/map/principles/done-means-verified.md",
        destination: "/map/basics/what-claude-code-is.md",
        permanent: true,
      },
    ]
  },
  // Content negotiation in the router, so no function runs for it: a page
  // asked for as Markdown is served its twin, and a Markdown request for a
  // path that does not exist gets the Markdown 404.
  async rewrites() {
    // Each project's page, /work/<slug>, has its twin at /work/<slug>.md,
    // served by app/md/work/[slug]/route.ts.
    return {
      beforeFiles: [
        ...pages.map(({ path, markdown }) => ({
          source: path,
          has: [wantsMarkdown],
          destination: markdown,
        })),
        { source: "/work/:slug\\.md", destination: "/md/work/:slug" },
        // Each note, /map/<system>/<slug>, has its twin the same way.
        {
          source: "/map/:system/:slug\\.md",
          destination: "/md/map/:system/:slug",
        },
        {
          source: "/map/:system/:slug",
          has: [wantsMarkdown],
          destination: "/md/map/:system/:slug",
        },
        {
          source: "/work/:slug",
          has: [wantsMarkdown],
          destination: "/md/work/:slug",
        },
      ],
      afterFiles: [],
      fallback: [
        { source: "/:path*", has: [wantsMarkdown], destination: "/404.md" },
      ],
    }
  },
  // Pages vary on Accept and point to llms.txt and their twin; each twin
  // points back to its page as the canonical URL.
  async headers() {
    const projectPages = [
      {
        source: "/work/:slug",
        headers: [
          { key: "Vary", value: "Accept" },
          {
            key: "Link",
            value: `<${site.url}/llms.txt>; rel="describedby", <${site.url}/work/:slug.md>; rel="alternate"; type="text/markdown"`,
          },
        ],
      },
      {
        source: "/work/:slug\\.md",
        headers: [
          {
            key: "Link",
            value: `<${site.url}/work/:slug>; rel="canonical"`,
          },
        ],
      },
    ]
    return [
      ...projectPages,
      ...pages.flatMap(({ path, markdown }) => [
        {
          source: path,
          headers: [
            { key: "Vary", value: "Accept" },
            {
              key: "Link",
              value: `<${site.url}/llms.txt>; rel="describedby", <${site.url}${markdown}>; rel="alternate"; type="text/markdown"`,
            },
          ],
        },
        {
          // A literal dot: `source` reads "." as a pattern character.
          source: markdown.replaceAll(".", "\\."),
          headers: [
            {
              key: "Link",
              value: `<${new URL(path, site.url)}>; rel="canonical"`,
            },
          ],
        },
      ]),
    ]
  },
}

export default nextConfig
