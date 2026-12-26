"use client"

import { type PointerEvent, type ReactNode, type Ref, useImperativeHandle, useRef } from "react"
import { canStartSwipe, readSwipe, type SwipeDirection } from "@/lib/swipe"
import { triggerHaptic } from "@/lib/mobile"
import { cn } from "@/lib/utils"

const START = 8
const EXIT_MS = 220

export type SwipeDeckHandle = {
  /** Lets the visible buttons play the same exit as a swipe. */
  swipe: (direction: SwipeDirection) => void
}

type Props = {
  /** Changes with each title, so the next one starts centered. */
  cardKey: string
  onSwipe: (direction: SwipeDirection) => void
  children: ReactNode
  className?: string
  /** Stops left and right while a decision could not be sent, such as offline. */
  locked?: boolean
  /** Directions that lead nowhere new, so the card stays put. Up always does. */
  stay?: SwipeDirection[]
  /** Up and down instead of left and right, as on the match screen. */
  vertical?: boolean
  ref?: Ref<SwipeDeckHandle>
}

/** One title at a time. Every swipe must also have a visible button on the page. */
export function SwipeDeck({ cardKey, onSwipe, children, className, locked, stay, vertical, ref }: Props) {
  const card = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; at: number; moving: boolean } | null>(null)
  const leaving = useRef<string | null>(null)

  const place = (transform: string, opacity: string, transition: string) => {
    if (card.current) Object.assign(card.current.style, { transform, opacity, transition })
  }
  const settle = () => place("", "", "transform 200ms ease-out, opacity 200ms ease-out")

  /** Only the directions this deck uses. */
  const moved = (event: PointerEvent, start: { x: number; y: number }) => ({
    dx: vertical ? 0 : event.clientX - start.x,
    dy: vertical ? event.clientY - start.y : Math.min(event.clientY - start.y, 0),
  })

  const finish = (direction: SwipeDirection) => {
    if (leaving.current === cardKey) return
    if (locked && (vertical || direction !== "up")) return settle()
    if (vertical) {
      settle()
      onSwipe(direction)
      return
    }
    void triggerHaptic()
    // "More" opens details, so the title stays where it is.
    if (direction === "up" || stay?.includes(direction)) {
      settle()
      onSwipe(direction)
      return
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      settle()
      onSwipe(direction)
      return
    }
    leaving.current = cardKey
    place(
      `translate3d(${direction === "left" ? "-110%" : "110%"}, 0, 0)`,
      "0",
      `transform ${EXIT_MS}ms ease-in, opacity ${EXIT_MS}ms ease-in`,
    )
    window.setTimeout(() => {
      leaving.current = null
      place("", "", "none")
      onSwipe(direction)
    }, EXIT_MS)
  }

  useImperativeHandle(ref, () => ({ swipe: finish }))

  const onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || leaving.current || !canStartSwipe(event.clientX)) return
    if (vertical && locked) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, moving: false }
  }

  const onPointerMove = (event: PointerEvent) => {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    const { dx, dy } = moved(event, start)
    if (!start.moving) {
      // Counts movement in any direction, so a sideways swipe over a link is never a tap.
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < START) return
      start.moving = true
      // Taking the pointer here means a drag that began on a button doesn't press it.
      card.current?.setPointerCapture(event.pointerId)
    }
    if (Math.abs(dx) >= Math.abs(dy)) place(`translate3d(${dx}px, 0, 0)`, String(1 - Math.min(Math.abs(dx) / 700, 0.4)), "none")
    else place(`translate3d(0, ${dy * 0.3}px, 0)`, "1", "none")
  }

  const onPointerUp = (event: PointerEvent) => {
    const start = drag.current
    drag.current = null
    if (!start?.moving) return
    const { dx, dy } = moved(event, start)
    const direction = readSwipe(dx, dy, event.timeStamp - start.at)
    if (direction) finish(direction)
    else settle()
  }

  const onPointerCancel = () => {
    drag.current = null
    settle()
  }

  return (
    <div
      ref={card}
      data-card={cardKey}
      className={cn("[touch-action:pinch-zoom]", className)}
      // Links and pictures would otherwise start a browser drag and cancel the swipe.
      onDragStart={(event) => event.preventDefault()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      {children}
    </div>
  )
}
