"use client"

import Link from "next/link"
import { useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { Person } from "@/components/castd/person"
import { useOnline } from "@/components/castd/states"
import { TopNav } from "@/components/castd/top-nav"
import { FindSheet } from "@/components/invites/find-sheet"
import { useInvite } from "@/components/invites/use-invite"
import { call, HOUSE_ART } from "@/components/now/api"
import type { BeforeMatch } from "@/lib/matches/types"
import { beforeWords } from "@/lib/matches/words"
import type { Friend } from "@/lib/now/types"
import { cn } from "@/lib/utils"
import { LightStage, placeInBeam } from "./light-stage"

const PLACES = 4

/** C7: Matches, before the first one. */
export function BeforeScreen({ me, before }: { me: Friend; before: BeforeMatch }) {
  const online = useOnline()
  const { invite, busy, note, sheet } = useInvite()
  const [finding, setFinding] = useState(false)
  const [sent, setSent] = useState<"no" | "sending" | "yes" | "failed">("no")
  const { friends, saved, listId, latest } = before
  const [newest] = friends
  const { title, text } = beforeWords(before)
  const shown = friends.slice(0, PLACES - 1)

  const sendList = async () => {
    setSent("sending")
    try {
      await call("/api/list/share", "POST", { listId, people: [newest.id] })
      setSent("yes")
    } catch {
      setSent("failed")
    }
  }

  const second = !newest ? (
    <Button look="plain" size="sm" className="h-[46px]" onClick={() => setFinding(true)}>
      Find someone on Castd
    </Button>
  ) : saved === 0 ? (
    <Button asChild look="plain" size="sm" className="h-[46px]">
      <Link href="/now">Save something</Link>
    </Button>
  ) : listId && sent !== "yes" ? (
    <Button look="plain" size="sm" className="h-[46px] min-w-0" disabled={!online || sent === "sending"} onClick={sendList}>
      <span className="truncate">Send {newest.name} my list</span>
    </Button>
  ) : null
  const status = note ?? (sent === "yes" ? `Sent to ${newest.name}.` : sent === "failed" ? "That didn’t send. Try again." : "")

  return (
    <LightStage
      art={latest?.art ?? HOUSE_ART}
      title={latest?.title}
      headline={"Your light\nis on"}
      nav={(ink) => <TopNav section="/matches" me={me} ink={ink} />}
      faces={
        <ul aria-label="Friends here" className="pointer-events-auto">
          {shown.map((friend, slot) => (
            <li key={friend.id} className="absolute flex w-[52px] flex-col items-center gap-[5px] text-[15px] font-semibold leading-[1.1] text-house" style={placeInBeam(slot)}>
              <Person {...friend} size={52} ring="black" decorative />
              <span className="w-[60px] truncate text-center">{friend.name}</span>
            </li>
          ))}
          {Array.from({ length: PLACES - shown.length }, (_, i) => (
            <li key={i} className="absolute" style={placeInBeam(shown.length + i)}>
              <button
                type="button"
                // One stop for the keyboard and VoiceOver; the main button does the same.
                aria-hidden={i > 0 || undefined}
                tabIndex={i > 0 ? -1 : undefined}
                aria-label="Invite a friend"
                disabled={busy || !online}
                onClick={invite}
                className={cn("flex size-[52px] items-center justify-center rounded-full border-2 border-dashed border-house text-house", focusRing, "focus-visible:outline-house")}
              >
                <Icon name="plus" size={22} />
              </button>
            </li>
          ))}
        </ul>
      }
    >
      <h2 className="line-clamp-2 text-[32px] leading-[1.1] short:text-[28px]">{title}</h2>
      <p className="text-[18px] leading-[1.38]">{text}</p>
      <div className="flex flex-col gap-1">
        <p role="status" className="pb-1 text-center text-[16px] font-medium empty:hidden">
          {status}
        </p>
        <Button look="lamp" className="h-[66px] text-[23px]" disabled={busy || !online} onClick={invite}>
          {newest ? "Invite another friend" : "Invite a friend"}
        </Button>
        {second}
      </div>
      {sheet}
      {finding && <FindSheet onClose={() => setFinding(false)} />}
    </LightStage>
  )
}
