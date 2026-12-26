import { useEffect, useRef } from "react"
import type { SwipeDirection } from "@/lib/swipe"

const KEYS: Record<string, SwipeDirection> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up" }

/** Left, right and up arrows decide, the same as a swipe. Typing and open sheets keep their own keys. */
export function useArrowKeys(onKey: (direction: SwipeDirection) => void, on: boolean) {
  const latest = useRef(onKey)
  useEffect(() => {
    latest.current = onKey
  })

  useEffect(() => {
    if (!on) return
    const press = (event: KeyboardEvent) => {
      const direction = KEYS[event.key]
      if (!direction || event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.target instanceof Element && event.target.closest("input, textarea, select, [role=dialog]")) return
      // On a page that scrolls, up first goes back to the top.
      if (direction === "up" && window.scrollY > 0) return
      event.preventDefault()
      latest.current(direction)
    }
    window.addEventListener("keydown", press)
    return () => window.removeEventListener("keydown", press)
  }, [on])
}
