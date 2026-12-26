"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/castd/button"
import { RoundButton } from "@/components/castd/top-buttons"
import { Stage } from "@/components/castd/artwork"
import { Person } from "@/components/castd/person"
import { ErrorState, LoadingState, MessageState, OfflineNotice } from "@/components/castd/states"
import { HOUSE_ART } from "@/components/now/api"
import type { Match, MatchPerson } from "@/lib/matches/types"

export function useClose() {
  const router = useRouter()
  return () => (window.history.length > 1 ? router.back() : router.push("/matches"))
}

type Status = { status: "loading" } | { status: "error"; missing: boolean }

/** Loading, failed, or not my group. */
export function Waiting({ state, id, onRetry }: { state: Status; id: string; onRetry: () => void }) {
  const close = useClose()
  return (
    <Stage art={HOUSE_ART}>
      <div className="px-3.5 pt-[var(--safe-top)]">
        <RoundButton icon="close" label="Close" onClick={close} />
      </div>
      <OfflineNotice />
      {state.status === "loading" && <LoadingState />}
      {state.status === "error" && !state.missing && <ErrorState onRetry={onRetry}>Something went wrong on our side. Your plans are safe.</ErrorState>}
      {state.status === "error" && state.missing && (
        <MessageState
          title="Not open yet"
          action={
            <Button asChild look="lamp">
              <Link href={id ? `/matches?id=${encodeURIComponent(id)}` : "/matches"}>See your matches</Link>
            </Button>
          }
        >
          This opens once everyone in the match has said yes.
        </MessageState>
      )}
    </Stage>
  )
}

const FACES = 4

/** Friends first, then me. */
export function facesOf(match: Match): { shown: MatchPerson[]; extra: number } {
  const extra = match.friends.length > FACES - 1 ? match.friends.length - (FACES - 2) : 0
  return { shown: [...(extra ? match.friends.slice(0, FACES - 2) : match.friends), match.me], extra }
}

export function FaceRow({ match, size, ring, overlap }: { match: Match; size: number; ring: "lamp" | "cutout"; overlap?: boolean }) {
  const { shown, extra } = facesOf(match)
  return (
    <span aria-hidden="true" className={overlap ? "flex flex-none [&>*+*]:-ml-[11px]" : "flex flex-none gap-2.5"}>
      {shown.map((person) => (
        <Person key={person.id} {...person} size={size} ring={ring} decorative />
      ))}
      {extra > 0 && (
        <span className="flex flex-none items-center justify-center rounded-full bg-panel text-[17px] font-semibold" style={{ width: size, height: size }}>
          +{extra}
        </span>
      )}
    </span>
  )
}
