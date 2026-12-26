"use client"

import { useSearchParams } from "next/navigation"
import { type ReactNode, useCallback, useState } from "react"
import { StageArt } from "@/components/castd/artwork"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { OfflineNotice, useOnline } from "@/components/castd/states"
import { TimeSheet } from "@/components/matches/time-sheet"
import { usePoll } from "@/components/matches/use-live-match"
import { useLoad } from "@/components/now/use-now"
import type { NightChange } from "@/lib/matches/night"
import type { NightPage } from "@/lib/matches/types"
import { doneBy, placeName, planLine, whenWords, withYou } from "@/lib/matches/words"
import { cn } from "@/lib/utils"
import { calendarUrl, getNight, sendDetails, sendNight } from "./api"
import { MoreSheet, NoteSheet, ServiceSheet, WhereSheet } from "./night-sheets"
import { FaceRow, useClose, Waiting } from "./parts"

const REFRESH_MS = 10_000

/** /matches/night?id=movie-550 */
export function NightScreen() {
  const id = useSearchParams().get("id") ?? ""
  const { state, reload } = useLoad(useCallback(() => getNight(id), [id]))
  if (state.status !== "ready") return <Waiting state={state} id={id} onRetry={reload} />
  return <Night key={id} first={state.data} />
}

const titleSize = (title: string) =>
  title.length > 70 ? "text-[25px] leading-[1.1]" : title.length > 45 ? "text-[31px] leading-[1.06]" : "text-[40px] leading-[1.02] short:text-[32px]"

type Open = "where" | "service" | "note" | "more" | "time"

/** C8. The plan for watching at home. */
function Night({ first }: { first: NightPage }) {
  const online = useOnline()
  const close = useClose()
  const [page, setPage] = useState(first)
  const [open, setOpen] = useState<Open | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const { match, art, notes } = page
  const { me, friends, night } = match
  const off = busy || !online

  // A friend may change the plan while it's open.
  usePoll(() => getNight(match.key), !online || busy || open ? null : REFRESH_MS, setPage)

  const run = async (change: Promise<NightPage>, message: string) => {
    setOpen(null)
    setBusy(true)
    setProblem(null)
    try {
      setPage(await change)
    } catch {
      setProblem(message)
    } finally {
      setBusy(false)
    }
  }
  const save = (change: NightChange) => run(sendDetails(match.partyId!, change), "That wasn’t saved. Try again.")
  const plan = (startsAt: string | null) =>
    run(sendNight(match.partyId!, startsAt).then(() => getNight(match.key)), startsAt ? "That time wasn’t saved. Try again." : "The night wasn’t called off. Try again.")

  const words = night && whenWords(night)
  const service = page.services.find((each) => each.name === page.service)
  const where = placeName(match, page.hostId, page.place)
  const sheet = { page, onSave: save, onClose: () => setOpen(null) }

  const calendar = night && (
    <a href={calendarUrl(match.key, night, page.episode)} target="_blank" rel="noopener noreferrer">
      Add to calendar
    </a>
  )

  return (
    <div data-stage="" className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-house text-[17px] leading-[1.35] text-white antialiased">
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 isolate" style={art.kind === "tall" ? { transform: "scale(1.5)", transformOrigin: "40% 40%" } : undefined}>
          <StageArt art={art.kind === "tall" ? { ...art, shade: 0 } : art} />
        </div>
        <div className={cn("absolute inset-0 bg-house", art.kind === "tall" ? "opacity-[0.78]" : "opacity-40")} />
      </div>

      <div className="flex justify-between px-3.5 pt-[var(--safe-top)]">
        <IconButton icon="close" label="Close" onClick={close} />
        {night && <IconButton icon="more" label="Change this night" disabled={off} onClick={() => setOpen("more")} />}
      </div>
      <OfflineNotice />

      <header className="flex flex-col gap-4 px-gutter pt-[13px] short:gap-3 short:pt-1">
        <h1 className={cn("line-clamp-3 max-w-[520px] break-words font-medium", titleSize(match.title))}>{match.title}</h1>
        <div className="flex items-center gap-3.5">
          <FaceRow match={match} size={52} ring="lamp" />
          <p className="min-w-0 text-[18px] leading-[1.25]">
            <span className="line-clamp-2">{friends.length > 3 ? `You and ${friends.length} friends` : withYou(friends)}</span>
            {page.episode && <span className="block text-[16px] text-soft">Season {page.episode.season}, episode {page.episode.episode}</span>}
          </p>
        </div>
      </header>

      <section aria-label="When" className="my-auto px-gutter py-3 text-center short:py-1">
        {words ? (
          <>
            <p className="text-[24px]">{words.day}</p>
            <p
              className={cn(
                "font-light tracking-[-4px]",
                words.clock.length > 4 ? "text-[108px] leading-[128px] short:text-[84px] short:leading-[92px]" : "text-[122px] leading-[1.05] short:text-[88px]",
              )}
            >
              {words.clock}
            </p>
            {page.minutes && <p className="text-[18px] text-lamp">Done by {doneBy(night, page.minutes)}</p>}
          </>
        ) : (
          <p className="mx-auto max-w-[340px] py-8 text-[28px] font-light leading-[1.25] short:text-[24px]">No night planned yet. When works for you?</p>
        )}
      </section>

      <section className="flex flex-col px-gutter pb-[var(--safe-bottom)] [&>*]:w-full [&>*]:max-w-[520px] md:items-center">
        <ul className="pb-3.5 short:pb-2">
          <Row label="Where" action={where ? "Change" : "Choose"} disabled={off} onClick={() => setOpen("where")}>
            {where ?? "Not decided yet"}
          </Row>
          <Row label="Watch on" action={page.services.length > 1 ? "Change" : undefined} disabled={off} onClick={() => setOpen("service")}>
            {service ? planLine(match, service) : "Not streaming right now"}
          </Row>
          {friends.filter((friend) => notes[friend.id]).map((friend) => (
            <Row key={friend.id} label={friend.name}>
              {notes[friend.id]}
            </Row>
          ))}
          <Row label="You" action={notes[me.id] ? "Change" : "Add"} disabled={off} onClick={() => setOpen("note")}>
            {notes[me.id] ?? "Bringing something?"}
          </Row>
        </ul>
        <p role="status" className="pb-2 text-[16px] font-medium empty:hidden">
          {problem}
        </p>
        {!night ? (
          <Button look="lamp" className="h-[66px] text-[23px] short:h-[56px]" disabled={off} onClick={() => setOpen("time")}>
            Pick a time
          </Button>
        ) : service?.url ? (
          <>
            <Button asChild look="lamp" className="h-[66px] text-[23px] short:h-[56px]">
              <a href={service.url} target="_blank" rel="noopener noreferrer">
                Open {service.name}
              </a>
            </Button>
            <Button asChild look="plain" size="sm" className="h-[46px]">
              {calendar}
            </Button>
          </>
        ) : (
          <Button asChild look="lamp" className="h-[66px] text-[23px] short:h-[56px]">
            {calendar}
          </Button>
        )}
      </section>

      {open === "where" && <WhereSheet {...sheet} />}
      {open === "service" && <ServiceSheet {...sheet} />}
      {open === "note" && <NoteSheet {...sheet} />}
      {open === "more" && <MoreSheet onTime={() => setOpen("time")} onCancel={() => plan(null)} onClose={() => setOpen(null)} />}
      {open === "time" && <TimeSheet title={night ? "Change the time" : "Pick a time"} action="Save" start={night} onSuggest={plan} onClose={() => setOpen(null)} />}
    </div>
  )
}

function IconButton({ icon, label, ...props }: { icon: "close" | "more"; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} className={cn("flex size-11 items-center justify-center rounded-full disabled:opacity-50", focusRing)} {...props}>
      <Icon name={icon} size={28} />
    </button>
  )
}

/** One line of the plan. A button only when there is something to change. */
function Row({ label, action, children, onClick, disabled }: { label: string; action?: string; children: ReactNode; onClick?: () => void; disabled?: boolean }) {
  const style = "grid min-h-[50px] w-full short:min-h-[46px] grid-cols-[92px_1fr_auto] items-center border-t border-[#7E8794] py-1.5 text-left leading-[1.25]"
  const cells = (
    <>
      <span className="truncate pr-2 font-semibold">{label}</span>
      <span className="line-clamp-2 min-w-0 break-words pr-2">{children}</span>
      <span className="font-medium text-lamp">{action}</span>
    </>
  )
  return (
    <li>
      {action ? (
        <button type="button" disabled={disabled} onClick={onClick} className={cn(style, focusRing, "focus-visible:-outline-offset-2")}>
          {cells}
        </button>
      ) : (
        <div className={style}>{cells}</div>
      )}
    </li>
  )
}
