import {
  HEARTBEAT_MS,
  isBot,
  join,
  presenceFull,
  type PresenceEvent,
} from "@/lib/presence"

export const dynamic = "force-dynamic"

// One server-sent event stream per open page. `?back=1` marks a visitor who
// was already here (a reconnect, a tab shown again, a reload): they count,
// but nobody gets a notice. See lib/presence.ts for what is kept.
export function GET(request: Request) {
  if (isBot(request.headers.get("user-agent"))) {
    return new Response(null, { status: 204 })
  }
  if (presenceFull()) {
    return new Response(null, { status: 503, headers: { "Retry-After": "60" } })
  }
  const announce = new URL(request.url).searchParams.get("back") !== "1"
  const encoder = new TextEncoder()
  let leave = () => {}
  let heartbeat: ReturnType<typeof setInterval> | undefined

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text))
        } catch {
          stop()
        }
      }
      const stop = () => {
        clearInterval(heartbeat)
        leave()
        leave = () => {}
      }
      // Ask the browser to wait before an automatic retry; the client
      // reconnects on its own schedule anyway.
      write("retry: 10000\n\n")
      leave = join(
        {
          send: (event: PresenceEvent) =>
            write(`data: ${JSON.stringify(event)}\n\n`),
        },
        announce
      )
      heartbeat = setInterval(() => write(": ping\n\n"), HEARTBEAT_MS)
      request.signal.addEventListener("abort", () => {
        stop()
        try {
          controller.close()
        } catch {
          // Already closed by the runtime.
        }
      })
    },
    cancel() {
      clearInterval(heartbeat)
      leave()
      leave = () => {}
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
