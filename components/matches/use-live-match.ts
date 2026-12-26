"use client"

import { useEffect, useRef } from "react"
import type { Match } from "@/lib/matches/types"
import { getLive } from "./api"

const WAITING_MS = 3000
const IN_MS = 10_000

/** Asks again every so often, and at once when the app comes back into view. Null stops it. */
export function usePoll<T>(load: () => Promise<T>, every: number | null, onUpdate: (latest: T) => void) {
  const latest = useRef({ load, onUpdate })
  useEffect(() => {
    latest.current = { load, onUpdate }
  })

  useEffect(() => {
    if (!every) return
    let current = true
    let asking = false
    const ask = async () => {
      if (asking || document.visibilityState === "hidden") return
      asking = true
      // A missed update is fine: the next one brings everything.
      const found = await latest.current.load().catch(() => null)
      asking = false
      if (current && found) latest.current.onUpdate(found)
    }
    const timer = window.setInterval(ask, every)
    document.addEventListener("visibilitychange", ask)
    return () => {
      current = false
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", ask)
    }
  }, [every])
}

/** New answers while others decide, and new times once everyone is in. */
export function useLiveMatch({ partyId, stage }: Match, paused: boolean, onUpdate: (match: Match) => void) {
  const every = stage === "waiting" ? WAITING_MS : stage === "in" ? IN_MS : null
  usePoll(() => getLive(partyId!), partyId && !paused ? every : null, onUpdate)
}
