import {
  describeEvent,
  type GhEvent,
  type Heatmap,
  type StatusData,
} from "@/lib/github-events"
import { GITHUB_USER as USER } from "@/lib/profile"
export const GH_API = "https://api.github.com"
const GRAPHQL_URL = `${GH_API}/graphql`
const TOKEN = process.env.GITHUB_TOKEN
export const REVALIDATE_SECONDS = 300

const HEATMAP_QUERY = `
  query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`

const RELEVANT_TYPES = [
  "PushEvent",
  "PullRequestEvent",
  "IssuesEvent",
  "WatchEvent",
  "CreateEvent",
  "ForkEvent",
  "ReleaseEvent",
  "PublicEvent",
]

const NOTABLE = /^(Merged|Opened|Released)\b/

type RawEvent = GhEvent & { public?: boolean }

/** REST headers for api.github.com, with GITHUB_TOKEN when it is set. */
export const GITHUB_HEADERS: Record<string, string> = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  ...(TOKEN ? { Authorization: `bearer ${TOKEN}` } : {}),
}

async function fetchEvents(): Promise<GhEvent[]> {
  // /events/public already covers public events across personal + org repos.
  // /events/orgs/{org} would catch private-org events but needs read:org scope.
  const res = await fetch(
    `${GH_API}/users/${USER}/events/public?per_page=100`,
    { headers: GITHUB_HEADERS, next: { revalidate: REVALIDATE_SECONDS } }
  )
  if (!res.ok) return []
  const events = (await res.json()) as RawEvent[]

  // PR merges fire two events: PullRequestEvent (merged) + PushEvent on main.
  // Drop the trailing push so we don't claim someone "pushed to main" when
  // they actually merged a PR on a protected branch.
  const mergedPRs = events.filter(
    (e) =>
      e.type === "PullRequestEvent" &&
      ["merged", "closed"].includes((e.payload.action as string) ?? "")
  )
  const skipPushIds = new Set<string>()
  for (const push of events.filter((e) => e.type === "PushEvent")) {
    const branch = ((push.payload.ref as string) ?? "").replace(
      /^refs\/heads\//,
      ""
    )
    if (branch !== "main" && branch !== "master") continue
    const pushTime = new Date(push.created_at).getTime()
    const matched = mergedPRs.some((pr) => {
      if (pr.repo.name !== push.repo.name) return false
      const diff = Math.abs(new Date(pr.created_at).getTime() - pushTime)
      return diff < 60_000
    })
    if (matched) skipPushIds.add(push.id)
  }

  // Only what he made happen: a PR opened or merged, an issue opened, a
  // release. Labels, closes and pushes are mostly his agents' bookkeeping.
  const sorted = events
    .filter(
      (e) =>
        RELEVANT_TYPES.includes(e.type) &&
        e.public !== false &&
        !skipPushIds.has(e.id) &&
        NOTABLE.test(describeEvent(e).text)
    )
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )

  // One event per repo so a single hot repo doesn't crowd out the rest.
  const seenRepos = new Set<string>()
  return sorted
    .filter((e) => {
      if (seenRepos.has(e.repo.name)) return false
      seenRepos.add(e.repo.name)
      return true
    })
    .slice(0, 3)
    .map((e) => ({
      id: e.id,
      type: e.type,
      repo: e.repo,
      payload: e.payload,
      created_at: e.created_at,
    }))
}

async function fetchHeatmap(): Promise<Heatmap | null> {
  if (!TOKEN) return null
  try {
    const res = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: {
        Authorization: `bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: HEATMAP_QUERY,
        variables: { login: USER },
      }),
      next: { revalidate: REVALIDATE_SECONDS },
    })
    if (!res.ok) return null
    const data = (await res.json()) as {
      data?: {
        user?: { contributionsCollection?: { contributionCalendar?: Heatmap } }
      }
    }
    return (
      data?.data?.user?.contributionsCollection?.contributionCalendar ?? null
    )
  } catch (err) {
    console.error("[github] heatmap fetch failed:", err)
    return null
  }
}

/**
 * Server-side GitHub status for the landing page. Used to be a route handler
 * the Status component fetched after hydration, which left "Loading…" in the
 * SSR HTML and cost every visitor a round-trip. Failures resolve to an empty
 * event list rather than throwing, so a GitHub outage never fails a build.
 */
export async function getGithubStatus(): Promise<StatusData> {
  try {
    const [events, heatmap] = await Promise.all([fetchEvents(), fetchHeatmap()])
    return { user: USER, events, heatmap }
  } catch (err) {
    console.error("[github] status fetch failed:", err)
    return { user: USER, events: [], heatmap: null }
  }
}
