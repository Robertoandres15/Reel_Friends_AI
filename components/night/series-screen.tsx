"use client"

import { ImpactStyle } from "@capacitor/haptics"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState } from "react"
import { Poster, StageArt } from "@/components/castd/artwork"
import { Button, focusRing } from "@/components/castd/button"
import { OfflineNotice, useOnline } from "@/components/castd/states"
import { RoundButton } from "@/components/castd/top-buttons"
import { TimeSheet } from "@/components/matches/time-sheet"
import { usePoll } from "@/components/matches/use-live-match"
import { titleHref } from "@/components/now/api"
import { useLoad } from "@/components/now/use-now"
import { type Episode, progressLine } from "@/lib/matches/episodes"
import type { Series, SeriesPage } from "@/lib/matches/types"
import { dayWords, isLater, names, whenWords } from "@/lib/matches/words"
import { triggerHaptic } from "@/lib/mobile"
import { cn } from "@/lib/utils"
import { getSeries, sendJump, sendNight, sendWatched, undoWatched } from "./api"
import { EpisodeSheet } from "./episode-sheet"
import { FaceRow, useClose, Waiting } from "./parts"

const REFRESH_MS = 10_000
/** More lines than this are too thin to count. */
const MAX_LINES = 26

/** /matches/series?id=tv-1396 */
export function SeriesScreen() {
  const id = useSearchParams().get("id") ?? ""
  const { state, reload } = useLoad(useCallback(() => getSeries(id), [id]))
  if (state.status !== "ready") return <Waiting state={state} id={id} onRetry={reload} />
  return <Together key={id} first={state.data} />
}

type Notice = { text: string; undo?: { episode: Episode; stamp: string } }

/** C9. The next episode for the group. */
function Together({ first }: { first: SeriesPage }) {
  const router = useRouter()
  const online = useOnline()
  const close = useClose()
  const [page, setPage] = useState(first)
  const [open, setOpen] = useState<"episodes" | "time" | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const { match, art, series, service } = page
  const { next, season, count, done, over } = series
  const party = match.partyId!
  const off = busy || !online
  const waits = !!next && !!series.airDate && isLater(series.airDate)

  usePoll(() => getSeries(match.key), !online || busy || open ? null : REFRESH_MS, setPage)

  const run = async (change: () => Promise<{ series: Series }>, message: string) => {
    setOpen(null)
    setBusy(true)
    setNotice(null)
    try {
      const result = await change()
      setPage((before) => ({ ...before, series: result.series }))
    } catch {
      setNotice({ text: message })
    } finally {
      setBusy(false)
    }
  }

  const watched = () =>
    run(async () => {
      const episode = next!
      void triggerHaptic(ImpactStyle.Medium)
      const result = await sendWatched(party, episode)
      setNotice(result.stamp ? { text: `Episode ${episode.episode} done`, undo: { episode, stamp: result.stamp } } : { text: `Episode ${episode.episode} was already marked` })
      return result
    }, "That wasn’t saved. Try again.")
  const undo = ({ episode, stamp }: NonNullable<Notice["undo"]>) => run(() => undoWatched(party, episode, stamp), "Couldn’t undo that. Try again.")

  const plan = async (startsAt: string) => {
    setOpen(null)
    setBusy(true)
    setNotice(null)
    try {
      await sendNight(party, startsAt)
      router.push(`/matches/night?id=${match.key}`)
    } catch {
      setNotice({ text: "That night wasn’t planned. Try again." })
      setBusy(false)
    }
  }

  const facts = [waits ? `Out ${dayWords(series.airDate!)}` : series.minutes && `${series.minutes} min`, service && `on ${service}`].filter(Boolean).join(", ")
  const night = match.night && whenWords(match.night)
  const planLabel = `Plan episode ${next?.episode}`
  const planButton = (lamp: boolean) =>
    night ? (
      <Button asChild look={lamp ? "lamp" : "plain"} size="sm" className={lamp ? "h-[66px] text-[23px]" : "h-[46px]"}>
        <Link href={`/matches/night?id=${match.key}`}>
          {night.day} {night.clock}, see the plan
        </Link>
      </Button>
    ) : (
      <Button look={lamp ? "lamp" : "plain"} size="sm" className={lamp ? "h-[66px] text-[23px]" : "h-[46px]"} disabled={off} onClick={() => setOpen("time")}>
        {planLabel}
      </Button>
    )

  return (
    <div data-stage="" className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-house text-[17px] leading-[1.35] text-white antialiased">
      <StageArt art={art.kind === "tall" ? { ...art, shade: 0 } : art} />
      <div className="relative z-10 flex items-start gap-2 px-3.5 pt-[var(--safe-top)]">
        <RoundButton icon="close" label="Close" onClick={close} />
        <div role="status" className="flex min-w-0 flex-1 justify-center pr-[54px]">
          {notice && (
            <span className="flex min-h-[46px] min-w-0 items-center gap-3 rounded-[23px] bg-house px-5 text-[16px] font-medium leading-[1.2]">
              {notice.text}
              {notice.undo && (
                <button type="button" disabled={off} onClick={() => undo(notice.undo!)} className={cn("h-11 min-w-[44px] rounded-sm font-semibold underline underline-offset-4", focusRing, "focus-visible:-outline-offset-2")}>
                  Undo
                </button>
              )}
            </span>
          )}
        </div>
      </div>
      <div className="[&>*]:bg-house">
        <OfflineNotice />
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-gutter py-5 short:py-3">
        {art.kind === "poster" && <Poster src={art.src} title={match.title} className="short:min-h-[120px]" />}
      </div>

      <main
        className={cn(
          "relative flex flex-col gap-4 px-gutter pb-[var(--safe-bottom)] short:gap-3 [&>*]:w-full [&>*]:max-w-[520px]",
          art.kind === "tall" && "before:absolute before:inset-x-0 before:-top-[96px] before:bottom-0 before:-z-10 before:bg-[linear-gradient(to_bottom,rgba(9,11,14,0),rgba(9,11,14,0.86)_96px,#090B0E_150px)]",
        )}
      >
        <Link href={titleHref(match)} className={cn("line-clamp-2 rounded-sm font-medium", match.title.length > 45 ? "text-[20px]" : "text-[24px]", "leading-[1.15]", focusRing)}>
          {match.title}
        </Link>
        <div className="flex items-center gap-3">
          <FaceRow match={match} size={46} ring="cutout" overlap />
          <p className="min-w-0 text-[18px] leading-[1.3]">
            <span className="line-clamp-2">{next ? "Next for you" : "You"} and {names(match.friends)}</span>
            <span className="block text-[16px] text-soft">{progressLine(match.me.id, match.friends, series.at, next)}</span>
          </p>
        </div>
        {next ? (
          <h1 className={cn("font-light tracking-[-3px]", next.episode > 99 || next.season > 9 ? "text-[72px]" : "text-[98px] short:text-[76px]", "leading-[0.95]")}>
            <span aria-hidden="true">
              S{next.season} E{next.episode}
            </span>
            <span className="sr-only">
              Season {next.season}, episode {next.episode}
            </span>
          </h1>
        ) : (
          <h1 className="text-[52px] font-light leading-[1.05]">{over ? "That was the last one" : "All caught up"}</h1>
        )}
        <Progress season={season} count={count} done={done} facts={facts} disabled={off || series.seasons.length === 0} onOpen={() => setOpen("episodes")} />
        <div className="flex flex-col gap-1 pt-1 [&>*]:w-full">
          {!next && (
            <Button asChild look="lamp" className="h-[66px] text-[23px]">
              <Link href="/now">Find your next one</Link>
            </Button>
          )}
          {next && !waits && (
            <Button look="lamp" className="h-[66px] text-[23px]" disabled={off} onClick={watched}>
              We watched it
            </Button>
          )}
          {next && planButton(waits)}
        </div>
      </main>

      {open === "episodes" && <EpisodeSheet series={series} onClose={() => setOpen(null)} onChoose={(episode) => run(() => sendJump(party, episode), "That didn’t change. Try again.")} />}
      {open === "time" && <TimeSheet title={planLabel} action="Plan it" onSuggest={plan} onClose={() => setOpen(null)} />}
    </div>
  )
}

type ProgressProps = { season: number; count: number | null; done: number; facts: string; disabled: boolean; onOpen: () => void }

/** Tap it to move to another episode. */
function Progress({ season, count, done, facts, disabled, onOpen }: ProgressProps) {
  if (!count) return facts ? <p className="text-[16px] text-soft first-letter:uppercase">{facts}</p> : null
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onOpen}
      aria-label={`${done} of ${count} episodes in season ${season} watched together. ${facts ? `${facts}. ` : ""}Choose another episode`}
      className={cn("-my-1.5 flex min-h-[44px] flex-col gap-[9px] rounded-sm py-1.5 text-left text-[16px]", focusRing)}
    >
      {count > MAX_LINES ? (
        <span className="block h-1 w-full bg-rule">
          <span className="block h-1 bg-lamp" style={{ width: `${(done / count) * 100}%` }} />
        </span>
      ) : (
        <span className="flex w-full gap-1">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={cn("h-1 flex-1", i < done ? "bg-lamp" : "bg-rule")} />
          ))}
        </span>
      )}
      <span className="flex w-full justify-between gap-3 leading-[1.35]">
        <span className="flex-none">
          {done} of {count} watched together
        </span>
        <span className="min-w-0 truncate text-soft">{facts}</span>
      </span>
    </button>
  )
}
