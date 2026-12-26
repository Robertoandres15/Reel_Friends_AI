"use client"

import { ImpactStyle } from "@capacitor/haptics"
import { useEffect, useState, useSyncExternalStore } from "react"
import { triggerHaptic, triggerSuccessHaptic } from "@/lib/mobile"
import type { MatchStage } from "@/lib/matches/types"

/**
 * The steps in design/screens/C14-Match-Motion.html:
 * dark, beam (lamp comes on), land (friends arrive), ask, wait (I'm in), flood (light), glide (faces move up), in.
 */
export const PHASES = ["dark", "beam", "land", "ask", "wait", "flood", "glide", "in"] as const
export type Phase = (typeof PHASES)[number]

const OPENING: Partial<Record<Phase, [number, Phase]>> = {
  dark: [500, "beam"],
  beam: [600, "land"],
  land: [1050, "ask"],
  flood: [550, "glide"],
  glide: [140, "in"],
}
/** Time for my face to land, or for the last ring to fill, before the light. */
const AFTER_MINE = 1200
const AFTER_THEIRS = 800

const query = "(prefers-reduced-motion: reduce)"
export const useReducedMotion = () =>
  useSyncExternalStore(
    (update) => {
      const media = window.matchMedia(query)
      media.addEventListener("change", update)
      return () => media.removeEventListener("change", update)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )

/** The lamp comes on once per match, not every time it is opened. */
const lit = new Set<string>()

export function useMatchMotion(key: string, stage: MatchStage, faces: number, lastIn: string | null) {
  const still = useReducedMotion()
  const [phase, setPhase] = useState<Phase>(() => {
    if (stage === "in") return "in"
    if (stage === "waiting") return "wait"
    return lit.has(key) || still ? "ask" : "dark"
  })

  useEffect(() => {
    lit.add(key)
  }, [key])

  useEffect(() => {
    let next = OPENING[phase]
    if (phase === "ask" && (stage === "waiting" || stage === "in")) next = [0, "wait"]
    else if (phase === "wait" && stage === "ask") next = [0, "ask"]
    else if (phase === "wait" && stage === "in") next = [lastIn ? AFTER_THEIRS : AFTER_MINE, still ? "in" : "flood"]
    if (!next) return
    const [wait, to] = next
    const timer = window.setTimeout(() => setPhase(to), wait)
    return () => window.clearTimeout(timer)
  }, [phase, stage, lastIn, still])

  // A light tap as each friend lands, and the success pattern when the light floods in.
  useEffect(() => {
    if (phase === "land") {
      const taps = Array.from({ length: faces }, (_, i) => window.setTimeout(() => void triggerHaptic(ImpactStyle.Light), 200 + i * 120))
      return () => taps.forEach(window.clearTimeout)
    }
    if (phase === "flood" || (still && phase === "in" && lastIn)) void triggerSuccessHaptic()
    // Only the step decides; the number of faces can change while people answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  return { phase, still, at: (step: Phase) => PHASES.indexOf(phase) >= PHASES.indexOf(step) }
}
