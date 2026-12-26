export type SwipeDirection = "left" | "right" | "up" | "down"

/** Swipes starting this close to the left edge belong to the iOS back gesture. */
export const EDGE_GUARD = 24

const DISTANCE = 96
const FLICK_DISTANCE = 32
const FLICK_SPEED = 0.5 // px per ms

export const canStartSwipe = (x: number) => x >= EDGE_GUARD

export function readSwipe(dx: number, dy: number, ms: number): SwipeDirection | null {
  const horizontal = Math.abs(dx) >= Math.abs(dy)
  const distance = horizontal ? Math.abs(dx) : Math.abs(dy)
  const flicked = distance >= FLICK_DISTANCE && distance / Math.max(ms, 1) >= FLICK_SPEED
  if (distance < DISTANCE && !flicked) return null
  if (!horizontal) return dy < 0 ? "up" : "down"
  return dx < 0 ? "left" : "right"
}
