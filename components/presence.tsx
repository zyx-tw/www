"use client"

import { useEffect } from "react"
import { ZyxMark } from "@/components/zyx-mark"
import { notify } from "@/components/ui/sonner"

import type { PresenceEvent } from "@/lib/presence"

const LOCK = "zyx.presence"
const SEEN = "zyx.presence.seen"
// A visitor seen this recently is coming back, not arriving.
const BACK_MS = 10 * 60_000
const TOUCH_MS = 60_000

function others(n: number): string {
  return n === 1 ? "1 other person is here" : `${n} others are here`
}

function cameBack(): boolean {
  try {
    const seen = Number(localStorage.getItem(SEEN))
    return Date.now() - seen < BACK_MS
  } catch {
    return false
  }
}

function touch() {
  try {
    localStorage.setItem(SEEN, String(Date.now()))
  } catch {
    // Storage is blocked: every visit counts as an arrival.
  }
}

export function presenceText(event: PresenceEvent): string | null {
  if (event.type === "hello")
    return event.others > 0 ? others(event.others) : null
  return event.joined === 1 ? "Someone just came online" : others(event.others)
}

// Tells this visitor when someone else opens the site. Only one tab of a
// browser holds the stream (a Web Lock), and only while it is visible.
export function Presence() {
  useEffect(() => {
    if (typeof EventSource === "undefined") return

    let source: EventSource | null = null
    let retry: ReturnType<typeof setTimeout> | undefined
    let touching: ReturnType<typeof setInterval> | undefined
    let failures = 0
    let release: (() => void) | null = null
    let waiting: AbortController | null = null
    let alive = true

    const connect = (back: boolean) => {
      source = new EventSource(`/api/presence${back ? "?back=1" : ""}`)
      touch()
      touching = setInterval(touch, TOUCH_MS)
      source.onopen = () => {
        failures = 0
      }
      source.onmessage = (message) => {
        let event: PresenceEvent
        try {
          event = JSON.parse(message.data) as PresenceEvent
        } catch {
          return
        }
        if (event.type === "hello" && back) return
        const text = presenceText(event)
        if (text)
          notify({
            title: "zyx.tw",
            body: text,
            icon: <ZyxMark className="w-4" />,
            skin: "xp",
          })
      }
      source.onerror = () => {
        // Reconnect on our own schedule, always as someone already here,
        // so a server restart does not make everyone arrive again.
        disconnect()
        failures += 1
        const wait = Math.min(60_000, 2000 * 2 ** failures)
        retry = setTimeout(() => {
          if (alive && release) connect(true)
        }, wait)
      }
    }

    const disconnect = () => {
      clearInterval(touching)
      clearTimeout(retry)
      source?.close()
      source = null
    }

    const hold = () => {
      if (release || waiting) return
      const start = () => connect(cameBack())
      if (!navigator.locks) {
        release = () => {}
        start()
        return
      }
      const ask = new AbortController()
      waiting = ask
      navigator.locks
        .request(LOCK, { signal: ask.signal }, () => {
          // Granted after this tab let go (hidden, or unmounted): hand the
          // lock straight back.
          if (ask.signal.aborted || !alive) return
          waiting = null
          return new Promise<void>((resolve) => {
            release = resolve
            start()
          })
        })
        .catch(() => {})
    }

    const letGo = () => {
      waiting?.abort()
      waiting = null
      disconnect()
      release?.()
      release = null
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible") hold()
      else letGo()
    }

    onVisibility()
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      alive = false
      document.removeEventListener("visibilitychange", onVisibility)
      letGo()
    }
  }, [])

  return null
}
