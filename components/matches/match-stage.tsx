"use client"

import { ImpactStyle } from "@capacitor/haptics"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { Poster, StageArt } from "@/components/castd/artwork"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { OfflineNotice, useOnline } from "@/components/castd/states"
import { SwipeDeck } from "@/components/castd/swipe-deck"
import { TopNav } from "@/components/castd/top-nav"
import { titleHref } from "@/components/now/api"
import { triggerHaptic } from "@/lib/mobile"
import type { Answer, Match } from "@/lib/matches/types"
import { matchLine, numberWord } from "@/lib/matches/words"
import type { Friend, TitleDetails } from "@/lib/now/types"
import { cn } from "@/lib/utils"
import { sendAnswer } from "./api"
import { Band, BeamLight } from "./beam"
import { EveryoneIn } from "./everyone-in"
import { Faces, GLIDE } from "./faces"
import { useLiveMatch } from "./use-live-match"
import { useMatchMotion } from "./use-match-motion"

type Props = {
  match: Match
  detail: TitleDetails
  /** For the nav: how many matches there are. */
  count: number
  me: Friend
  section: "/now" | "/matches"
  /** Moves on: the next match, or the next title in Now. */
  onNext: () => void
  onChange?: (match: Match) => void
}

/** Titles are long more often than short, and the buttons must stay on screen. */
const titleSize = (title: string) =>
  title.length > 70 ? "text-[23px] leading-[1.12]" : title.length > 48 ? "text-[28px] leading-[1.08]" : "text-[33px] leading-[1.08] short:text-[28px]"

/** C2, then C2b once everyone is in, joined by the movement in C14. */
export function MatchStage({ match: first, detail, count, me, section, onNext, onChange }: Props) {
  const online = useOnline()
  const [match, setMatch] = useState(first)
  const [lastIn, setLastIn] = useState<{ id: string; name: string } | null>(null)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const next = useRef<HTMLButtonElement>(null)

  const { art, inTheaters } = detail
  const { stage, friends } = match
  const passed = stage === "out" || stage === "ended"
  const { phase, still, at } = useMatchMotion(match.key, stage, friends.length, lastIn?.name ?? null)

  const show = (updated: Match) => {
    setMatch(updated)
    onChange?.(updated)
  }

  const receive = (updated: Match) => {
    const before = new Map(friends.map((friend) => [friend.id, friend.answer]))
    const arrived = updated.friends.filter((friend) => friend.answer === "yes" && before.get(friend.id) !== "yes")
    if (arrived.length > 0) {
      setLastIn(arrived[arrived.length - 1])
      void triggerHaptic(ImpactStyle.Light)
    }
    show({ ...updated, releaseDate: match.releaseDate })
  }
  useLiveMatch(match, sending || !online, receive)

  const answer = async (choice: Answer) => {
    if (sending || !online) return
    const before = match
    setFailed(false)
    setLastIn(null)
    setSending(true)
    answered.current = true
    void triggerHaptic(choice === "yes" ? ImpactStyle.Medium : ImpactStyle.Light)
    // Move at once; the server's answer replaces this guess.
    setMatch({ ...match, me: { ...match.me, answer: choice }, stage: choice === "yes" ? "waiting" : choice === "no" ? "out" : "ask" })
    try {
      show(await sendAnswer(match.key, choice))
    } catch {
      setMatch(before)
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

  // The button that was pressed goes away, so hand the keyboard to what replaced it.
  const answered = useRef(false)
  useEffect(() => {
    if (!answered.current) return
    if (phase === "in") heading.current?.focus()
    else if (stage !== "ask" && stage !== "in") next.current?.focus()
  }, [phase, stage])

  const asking = phase === "ask" && stage === "ask"
  const ending = phase === "glide" || phase === "in"
  const lampOn = at("beam")
  const yes = 1 + friends.filter((friend) => friend.answer === "yes").length
  const inCount = match.me.answer === "yes" ? yes : yes - 1
  const ink = art.kind === "tall" && art.ink
  const nav = ink && lampOn && !passed ? "ink" : "white"
  // Black headline over bright artwork needs no shade; everything else does.
  const stageArt = ink ? { ...art, shade: 0 } : art

  const fade = (on: boolean, ms = 260, delay = 0) => ({
    opacity: on ? 1 : 0,
    visibility: on ? ("visible" as const) : ("hidden" as const),
    transition: still ? "none" : `opacity ${ms}ms ease-out ${delay}ms, visibility 0s linear ${on ? 0 : ms}ms`,
  })

  return (
    <div data-stage="" data-phase={phase} className="relative isolate min-h-dvh overflow-hidden bg-house text-[17px] leading-[1.35] text-white antialiased">
      <SwipeDeck
        vertical
        cardKey={match.key}
        locked={!asking || sending || !online}
        onSwipe={(direction) => answer(direction === "up" ? "yes" : "no")}
        className="relative isolate flex min-h-dvh flex-col"
      >
        <StageArt art={stageArt} />
        {/* The lamp hangs just past the right edge, at the height the design uses. The beam stays below the headline, which may be white. */}
        <Band>
          <div
            aria-hidden="true"
            data-beam=""
            className="absolute inset-x-0 top-0 h-[852px]"
            style={{
              transformOrigin: "107.6% 324px",
              transform: `scaleX(${lampOn ? 1 : 0.02})`,
              opacity: !lampOn ? 0 : passed ? 0.4 : Math.min(0.76 + 0.08 * Math.max(0, inCount - 2), 1),
              transition: still ? "none" : `transform 700ms ${GLIDE}, opacity 320ms ease-out`,
            }}
          >
            <BeamLight />
          </div>
        </Band>
        {art.kind === "tall" && (
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[422px] bg-[linear-gradient(to_bottom,rgba(9,11,14,0),#090B0E_150px)] short:h-[360px]" />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-house"
          style={{ opacity: !lampOn ? 0.72 : passed ? 0.6 : 0, transition: still ? "none" : "opacity 700ms ease-out" }}
        />

        <div style={fade(!at("flood"), 160)}>
          <TopNav section={section} matches={count} me={me} ink={nav === "ink"} />
        </div>
        <div className={cn(nav === "ink" && "text-house lg:text-white")}>
          <OfflineNotice />
        </div>
        <Band>
          <h1
            className={cn("absolute inset-x-gutter top-[112px] text-[58px] font-medium leading-[0.98] short:top-[142px] short:text-[42px]", ink ? "text-house lg:text-white" : "text-white")}
            style={fade(at("ask") && !at("flood") && !passed, 320)}
          >
            {numberWord(friends.length + 1)} of you
            <br />
            want this
          </h1>
        </Band>

        <div className="h-[calc(var(--safe-top)+316px)] flex-none short:h-[calc(var(--safe-top)+290px)] lg:h-[375px] lg:short:h-[349px]" />
        <div className="flex min-h-0 flex-1 flex-col px-gutter pb-4 pt-1 short:hidden">
          {art.kind === "poster" && <Poster src={art.src} title={match.title} className="min-h-0" />}
        </div>
        <section className="relative mt-auto flex flex-col gap-4 px-gutter pb-[var(--safe-bottom)] [&>*]:w-full [&>*]:max-w-[520px]" style={fade(!at("flood"), 200)}>
          <Link href={titleHref(match)} draggable={false} className={cn("line-clamp-3 rounded-sm", titleSize(match.title), focusRing)}>
            {match.title}
          </Link>
          <p role="status" className="min-h-[49px] text-[18px] leading-[1.35] short:min-h-0">
            {failed ? "That didn’t go through. Try again." : at("ask") ? matchLine(match, inTheaters, lastIn?.name) : ""}
          </p>
          <div className="relative h-[96px]">
            <div className="absolute inset-0 grid grid-cols-[1fr_1.7fr] gap-2.5 text-center text-[14px] leading-[1.2] text-soft" style={fade(asking, 220)}>
              <div className="flex flex-col gap-1.5">
                <Button size="lg" className="text-[24px]" disabled={!online || sending} onClick={() => answer("no")}>
                  No
                </Button>
                <span aria-hidden="true">swipe down</span>
              </div>
              <div className="flex flex-col gap-1.5">
                <Button look="lamp" size="lg" className="text-[28px]" disabled={!online || sending} onClick={() => answer("yes")}>
                  Yes, I’m in
                </Button>
                <span aria-hidden="true">swipe up</span>
              </div>
            </div>
            <div className="absolute inset-0 flex items-center gap-4" style={fade(at("wait") && !passed, 260, still ? 0 : 240)}>
              <div className="flex flex-1 flex-col gap-3">
                <div aria-hidden="true" className="flex gap-[5px]">
                  {Array.from({ length: friends.length + 1 }, (_, i) => (
                    <span key={i} className={cn("h-[5px] flex-1", i < inCount ? "bg-lamp" : "bg-rule")} />
                  ))}
                </div>
                <p className="text-[18px]">
                  {inCount} of {friends.length + 1} are in
                </p>
              </div>
              {!passed && <NextButton ref={next} onClick={onNext} />}
            </div>
            <div className="absolute inset-0 flex items-start gap-2.5" style={fade(passed)}>
              {stage === "out" && (
                <Button className="h-[66px] flex-1 text-[21px]" disabled={!online || sending} onClick={() => answer("waiting")}>
                  Change my mind
                </Button>
              )}
              {passed && <NextButton ref={next} onClick={onNext} wide={stage === "ended"} />}
            </div>
          </div>
        </section>
      </SwipeDeck>

      {ending && (
        <div className="absolute inset-0 z-10 flex min-h-dvh flex-col overflow-hidden bg-house">
          <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 isolate" style={art.kind === "tall" ? { transform: "scale(1.7)", transformOrigin: "78% 34%" } : undefined}>
              <StageArt art={art.kind === "tall" ? { ...art, shade: 0 } : art} />
            </div>
            <div className={cn("absolute inset-0 bg-house", art.kind === "tall" ? "opacity-[0.74]" : "opacity-40")} />
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onNext}
            className={cn("absolute left-3.5 top-[var(--safe-top)] z-10 flex size-11 items-center justify-center rounded-full", focusRing)}
          >
            <Icon name="close" size={28} />
          </button>
          <Band>
            <h1
              ref={heading}
              tabIndex={-1}
              className="absolute left-gutter top-[116px] text-[44px] font-medium leading-none outline-none short:left-[66px] short:top-[101px] short:text-[32px]"
              style={{
                opacity: phase === "in" ? 1 : 0,
                transform: phase === "in" ? "none" : "translateY(28px)",
                transition: still ? "none" : `opacity 420ms ease-out, transform 620ms ${GLIDE}`,
              }}
            >
              Everyone’s in
            </h1>
          </Band>
          <div className="relative flex flex-1 flex-col">
            <EveryoneIn match={match} inTheaters={inTheaters} online={online} shown={phase === "in"} still={still} onUpdate={show} />
          </div>
        </div>
      )}

      {!still && (
        <Band className="z-20 overflow-visible">
          <div
            aria-hidden="true"
            className="absolute left-full top-[324px] -ml-[50vmax] -mt-[50vmax] size-[100vmax] rounded-full bg-[#FFF6DC]"
            style={{
              transform: `scale(${at("flood") ? 2.8 : 0})`,
              opacity: ending ? 0 : 1,
              transition: at("flood") ? "transform 520ms cubic-bezier(.6,0,.8,.4), opacity 560ms ease-out" : "none",
            }}
          />
        </Band>
      )}
      <Band className="z-20 lg:left-[calc(var(--gutter)-24px)]">
        <Faces friends={friends} me={match.me} phase={phase} passed={passed} still={still} lastInId={lastIn?.id ?? null} />
      </Band>
    </div>
  )
}

function NextButton({ wide, ...props }: { wide?: boolean; onClick: () => void; ref: React.Ref<HTMLButtonElement> }) {
  if (wide) return <Button look="lamp" className="h-[66px] flex-1 text-[21px]" {...props}>Keep going</Button>
  return (
    <Button size="round" className="size-[66px]" aria-label="Next" {...props}>
      <Icon name="next" size={24} />
    </Button>
  )
}
