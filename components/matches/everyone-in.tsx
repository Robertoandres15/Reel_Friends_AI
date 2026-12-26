"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { type ReactNode, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { sendNight } from "@/components/night/api"
import { favorite } from "@/lib/matches/rules"
import type { Match } from "@/lib/matches/types"
import { voteLine, whenWords } from "@/lib/matches/words"
import { cn } from "@/lib/utils"
import { sendPick, sendTime, showtimesUrl } from "./api"
import { TimeSheet } from "./time-sheet"
import { GLIDE } from "./faces"

type Props = {
  match: Match
  inTheaters: boolean
  online: boolean
  /** Rises in at the end of the animation. */
  shown: boolean
  still: boolean
  onUpdate: (match: Match) => void
}

/** C2b. Friends suggest times and vote. Theaters, seats and prices stay hidden: we have no source for them. */
export function EveryoneIn({ match, inTheaters, online, shown, still, onUpdate }: Props) {
  const router = useRouter()
  const { me, night } = match
  // Once a night is planned, that is the time.
  const times = night ? [] : match.times
  const people = match.friends.length + 1
  const [timeId, setTimeId] = useState(() => favorite(times)?.id)
  const [suggesting, setSuggesting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const found = times.findIndex((time) => time.id === timeId)
  const index = Math.max(found, 0)
  const time = times[index]
  const picked = !!time?.votes.includes(me.id)

  const run = async (change: Promise<Match>, message: string) => {
    setBusy(true)
    setProblem(null)
    try {
      const updated = await change
      onUpdate(updated)
      return updated
    } catch {
      setProblem(message)
    } finally {
      setBusy(false)
    }
  }

  const suggest = async (startsAt: string) => {
    setSuggesting(false)
    const updated = await run(sendTime(match.partyId!, startsAt), "That time wasn’t added. Try again.")
    const added = updated?.times.find((candidate) => Date.parse(candidate.startsAt) === Date.parse(startsAt))
    if (added) setTimeId(added.id)
  }

  const plan = async () => {
    if (Date.parse(time.startsAt) <= Date.now()) return setProblem("That time has started. Suggest a later one.")
    setBusy(true)
    setProblem(null)
    try {
      await sendNight(match.partyId!, time.startsAt)
      router.push(`/matches/night?id=${match.key}`)
    } catch {
      setProblem("That night wasn’t planned. Try again.")
      setBusy(false)
    }
  }

  const rise = (delay: number) => ({
    opacity: shown ? 1 : 0,
    transform: shown ? "none" : "translateY(28px)",
    transition: still || !shown ? "none" : `opacity 420ms ease-out ${delay}ms, transform 620ms ${GLIDE} ${delay}ms`,
  })

  const words = night ? whenWords(night) : time && whenWords(time.startsAt)
  const series = match.mediaType === "tv"
  const off = busy || !online
  const showtimes = (look: "lamp" | "plain", size: "lg" | "sm") => (
    <Button asChild look={look} size={size}>
      <a href={showtimesUrl(match.title)} target="_blank" rel="noopener noreferrer">
        Find showtimes
      </a>
    </Button>
  )
  const suggestOne = (look: "lamp" | "plain", size: "lg" | "sm") => (
    <Button look={look} size={size} disabled={off} onClick={() => setSuggesting(true)}>
      Suggest a time
    </Button>
  )
  const planIt = (look: "lamp" | "plain", size: "lg" | "sm") => (
    <Button look={look} size={size} disabled={off} onClick={plan}>
      {inTheaters ? "Watch at home instead" : "Plan this night"}
    </Button>
  )
  const go = (look: "lamp" | "plain", size: "lg" | "sm", href: string, label: string) => (
    <Button asChild look={look} size={size}>
      <Link href={`${href}?id=${match.key}`}>{label}</Link>
    </Button>
  )
  const seePlan = (look: "lamp" | "plain", size: "lg" | "sm") => go(look, size, "/matches/night", "See the plan")
  const main = series ? go("lamp", "lg", "/matches/series", "Go to your episodes") : night ? seePlan("lamp", "lg") : !time ? suggestOne("lamp", "lg") : inTheaters ? showtimes("lamp", "lg") : planIt("lamp", "lg")
  const second = series
    ? night ? seePlan("plain", "sm") : time ? planIt("plain", "sm") : suggestOne("plain", "sm")
    : inTheaters && (night || !time ? showtimes("plain", "sm") : planIt("plain", "sm"))

  return (
    <>
      <section
        aria-label="When to watch"
        className="flex flex-col items-center pt-[calc(var(--safe-top)+245px)] text-center short:pt-[calc(var(--safe-top)+150px)]"
        style={rise(120)}
      >
        {night ? (
          <>
            <p className="text-[24px]">{words!.day}</p>
            <p className={cn("font-light tracking-[-4px]", words!.clock.length > 4 ? "text-[96px] leading-[128px]" : "text-[122px] leading-[1.05] short:text-[88px]")}>{words!.clock}</p>
            <p className="text-[20px] text-lamp">Planned at home</p>
          </>
        ) : time ? (
          <>
            <p className="text-[24px] leading-[1.35]" aria-hidden="true">{words!.day}</p>
            <div className="flex w-full max-w-[520px] items-center justify-between px-2.5">
              <Arrow label="Earlier time" icon="back" disabled={index === 0} onClick={() => setTimeId(times[index - 1].id)} />
              <p
                aria-hidden="true"
                className={cn(
                  "font-light tracking-[-4px]",
                  words!.clock.length > 4 ? "text-[96px] leading-[128px] short:text-[80px] short:leading-[92px]" : "text-[122px] leading-[1.05] short:text-[88px]",
                )}
              >
                {words!.clock}
              </p>
              <Arrow label="Later time" icon="next" disabled={index === times.length - 1} onClick={() => setTimeId(times[index + 1].id)} />
            </div>
            <p aria-live="polite" className="text-[20px] leading-[1.4]">
              <span className="sr-only">{words!.day}, {words!.clock}. </span>
              <span className="text-lamp">{voteLine(time, people)}</span>
            </p>
            {times.length > 1 && (
              <div role="img" aria-label={`Time ${index + 1} of ${times.length}`} className="flex gap-2 pt-[18px] short:pt-3">
                {times.map((candidate) => (
                  <span key={candidate.id} className={cn("h-[3px] w-6", candidate.id === time.id ? "bg-white" : "bg-rule")} />
                ))}
              </div>
            )}
            <div className="mt-4 flex gap-2.5 short:mt-3">
              <Button
                size="sm"
                className="px-5"
                aria-pressed={picked}
                disabled={off}
                onClick={() => run(sendPick(match.partyId!, time.id, !picked), "Your pick wasn’t saved. Try again.")}
              >
                {picked ? "You picked this" : "Pick this time"}
              </Button>
              <Button size="sm" className="px-5" aria-label="Suggest another time" disabled={off} onClick={() => setSuggesting(true)}>
                Suggest another
              </Button>
            </div>
          </>
        ) : (
          <p className="max-w-[340px] px-6 pt-10 text-[28px] font-light leading-[1.25] short:pt-6 short:text-[24px]">When works for you? Suggest the first time.</p>
        )}
      </section>
      <section className="mt-auto flex flex-col items-center gap-2 px-6 pb-[var(--safe-bottom)] pt-4 text-center [&>*]:w-full [&>*]:max-w-[520px]" style={rise(260)}>
        <p role="status" className="text-[16px] leading-[1.35] text-soft empty:hidden">
          {problem ?? (inTheaters ? "Seats and prices are on Fandango" : "")}
        </p>
        {main}
        {second}
      </section>
      {suggesting && <TimeSheet onSuggest={suggest} onClose={() => setSuggesting(false)} />}
    </>
  )
}

function Arrow({ label, icon, ...props }: { label: string; icon: "back" | "next"; disabled: boolean; onClick: () => void }): ReactNode {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn("flex size-[52px] flex-none items-center justify-center rounded-full border-[1.5px] border-white disabled:opacity-40", focusRing)}
      {...props}
    >
      <Icon name={icon} size={24} />
    </button>
  )
}
