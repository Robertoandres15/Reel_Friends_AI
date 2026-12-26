"use client"

import { Person } from "@/components/castd/person"
import type { MatchPerson } from "@/lib/matches/types"
import { cn } from "@/lib/utils"
import type { Phase } from "./use-match-motion"

export const SPRING = "cubic-bezier(.2,1.35,.4,1)"
export const GLIDE = "cubic-bezier(.3,.9,.2,1)"

const SIZE = 46
const BIG = 52 / SIZE
/** Places for five: four friends and me. */
const SLOTS = 4

type Props = { friends: MatchPerson[]; me: MatchPerson; phase: Phase; passed: boolean; still: boolean; lastInId: string | null }

/** The faces in the beam. They land, make room for mine, then glide up once everyone is in. */
export function Faces({ friends, me, phase, passed, still, lastInId }: Props) {
  const early = phase === "dark" || phase === "beam"
  const asking = early || phase === "land" || phase === "ask"
  const ending = phase === "glide" || phase === "in"
  const extra = friends.length > SLOTS ? friends.length - (SLOTS - 1) : 0
  const shown = extra ? friends.slice(0, SLOTS - 1) : friends
  const places = shown.length + (extra ? 1 : 0)

  const place = (slot: number, mine: boolean) => {
    if (ending) return { x: 27 + 62 * slot, y: 181, scale: BIG }
    if (mine && (asking || passed)) return { x: 236, y: 733, scale: 0.5 }
    if (asking || passed) return { x: early ? -80 : 24 + 62 * slot, y: 271 + 8 * slot, scale: BIG }
    const x = 12 + 52 * slot
    return { x, y: 283 + ((x + 52) / 307) * 18, scale: 1 }
  }

  const slot = (index: number, mine: boolean, name: string, face: React.ReactNode, key: string) => {
    const { x, y, scale } = place(index, mine)
    const flying = mine && phase === "wait"
    const delay = phase === "land" ? index * 120 : phase === "glide" ? index * 40 : 0
    return (
      <li
        key={key}
        className="absolute left-0 top-0 w-[46px]"
        style={{
          transform: `translate(${x}px, ${y.toFixed(1)}px)`,
          opacity: mine && (asking || passed) ? 0 : 1,
          transition: still ? "none" : `transform ${ending ? 680 : 600}ms ${ending ? GLIDE : SPRING} ${delay}ms, opacity ${flying ? 120 : 200}ms ease-out`,
        }}
      >
        <div style={{ transform: `scale(${scale.toFixed(3)})`, transition: still ? "none" : `transform ${ending ? 680 : 600}ms ${ending ? GLIDE : "ease-out"} ${delay}ms` }}>
          {face}
        </div>
        <span
          aria-hidden="true"
          className="absolute -left-[7px] -right-[7px] top-[54px] truncate text-center text-[15px] font-semibold leading-[1.2] transition-opacity duration-150 motion-reduce:transition-none"
          style={{ opacity: early || phase === "flood" || ending ? 0 : 1, color: passed ? "#FFFFFF" : "#090B0E" }}
        >
          {name}
        </span>
      </li>
    )
  }

  const face = (person: MatchPerson, mine = false) => {
    const yes = person.answer === "yes"
    return (
      <div className={cn("relative size-[46px]", person.id === lastInId && phase === "wait" && !still && "animate-pop")}>
        <Person {...person} decorative ring={ending ? "lamp" : yes ? "black" : "white"} />
        <span className="sr-only">
          {mine ? "You" : person.name}: {yes ? "in" : "hasn’t answered"}
        </span>
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -right-1.5 flex size-[21px] items-center justify-center rounded-full bg-house text-white transition-opacity duration-150 motion-reduce:transition-none"
          style={{ opacity: yes && !ending ? 1 : 0 }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12.5l5.5 5.5L20 7" />
          </svg>
        </span>
      </div>
    )
  }

  return (
    <ul aria-label="In this match" className="pointer-events-none absolute inset-0" style={{ visibility: early ? "hidden" : "visible" }}>
      {shown.map((friend, i) => slot(i, false, friend.name, face(friend), friend.id))}
      {extra > 0 &&
        slot(
          shown.length,
          false,
          "more",
          <span className="flex size-[46px] items-center justify-center rounded-full bg-house text-[17px] font-semibold text-white">
            +{extra}
          </span>,
          "extra",
        )}
      {slot(places, true, "You", face(me, true), me.id)}
    </ul>
  )
}
