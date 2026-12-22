"use client"

import { useSyncExternalStore } from "react"

/** Whether the visitor stopped the film; kept for the next visit. */
const KEY = "film-paused"
const listeners = new Set<() => void>()
let paused: boolean | undefined

function read() {
  if (paused === undefined)
    try {
      paused = localStorage.getItem(KEY) === "1"
    } catch {
      paused = false
    }
  return paused
}

export function setPaused(next: boolean) {
  paused = next
  try {
    if (next) localStorage.setItem(KEY, "1")
    else localStorage.removeItem(KEY)
  } catch {
    // Storage may be off: the choice then holds for this page only.
  }
  listeners.forEach((call) => call())
}

function subscribe(call: () => void) {
  listeners.add(call)
  return () => void listeners.delete(call)
}

/** True while the visitor has the film stopped. False while server rendering. */
export function usePaused() {
  return useSyncExternalStore(subscribe, read, () => false)
}
