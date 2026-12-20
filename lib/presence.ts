// Who else is on the site right now, as a number and nothing more.
//
// Each open page holds one server-sent event stream. The server keeps the set
// of open streams in memory and forgets a visitor the moment the stream
// closes: no id, address, location, user agent or page is kept or sent to
// anyone. Arrivals are batched so a burst of visitors makes one notice.

export const NOTICE_GAP_MS = 5000
export const HEARTBEAT_MS = 25_000
export const MAX_STREAMS = 500

// Crawlers and link previews: they never run the client, but a stray one
// that opens the stream directly must not count as a visitor.
const BOT =
  /bot|crawl|spider|slurp|preview|fetch|curl|wget|python|httpie|go-http|java\/|node-fetch|axios|lighthouse|pagespeed/i

export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOT.test(userAgent)
}

export type PresenceEvent =
  // Sent to a stream once it opens: how many others are here.
  | { type: "hello"; others: number }
  // Sent to everyone already here: `joined` people arrived since the last
  // notice, and `others` is how many others are here now.
  | { type: "arrive"; joined: number; others: number }

type Stream = { send: (event: PresenceEvent) => void }

type State = {
  streams: Set<Stream>
  // Arrivals not announced yet.
  pending: Set<Stream>
  lastNotice: number
  timer: ReturnType<typeof setTimeout> | null
}

// On globalThis so `next dev` reloads and separate route bundles share one set.
const key = Symbol.for("zyx.presence")
const store = globalThis as unknown as Record<symbol, State | undefined>
const state: State = (store[key] ??= {
  streams: new Set(),
  pending: new Set(),
  lastNotice: 0,
  timer: null,
})

function flush() {
  state.timer = null
  const joined = state.pending
  state.pending = new Set()
  // Someone who came and went inside the gap is not news.
  const stillHere = [...joined].filter((s) => state.streams.has(s))
  if (stillHere.length === 0) return
  const others = state.streams.size - 1
  let told = 0
  for (const stream of state.streams) {
    if (joined.has(stream)) continue
    stream.send({ type: "arrive", joined: stillHere.length, others })
    told += 1
  }
  // The gap only starts once somebody was actually told.
  if (told > 0) state.lastNotice = Date.now()
}

function schedule() {
  if (state.timer) return
  const wait = Math.max(0, state.lastNotice + NOTICE_GAP_MS - Date.now())
  state.timer = setTimeout(flush, wait)
}

export function presenceFull(): boolean {
  return state.streams.size >= MAX_STREAMS
}

// Adds a stream. `announce` is false when the same visitor comes back (a
// reconnect, a tab shown again, a reload): they count, but nobody is told.
export function join(stream: Stream, announce: boolean): () => void {
  state.streams.add(stream)
  stream.send({ type: "hello", others: state.streams.size - 1 })
  if (announce) {
    state.pending.add(stream)
    schedule()
  }
  return () => {
    state.streams.delete(stream)
    state.pending.delete(stream)
  }
}

export function presenceCount(): number {
  return state.streams.size
}
