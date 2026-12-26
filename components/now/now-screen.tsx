"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { type ReactNode, useRef, useState } from "react"
import { Poster, Stage, StageArt, StageFooter, StageTitle } from "@/components/castd/artwork"
import { Button, focusRing, HintButton } from "@/components/castd/button"
import { Person } from "@/components/castd/person"
import { ProgressBar } from "@/components/castd/progress-bar"
import { ErrorState, LoadingState, MessageState, OfflineNotice, useOnline } from "@/components/castd/states"
import { SwipeDeck, type SwipeDeckHandle } from "@/components/castd/swipe-deck"
import { TopNav } from "@/components/castd/top-nav"
import { MatchStage } from "@/components/matches/match-stage"
import { useArrowKeys } from "@/hooks/use-arrow-keys"
import type { Match } from "@/lib/matches/types"
import { names, tonight, whenWords } from "@/lib/matches/words"
import { plural, recommendedBy } from "@/lib/now/format"
import type { NowItem, NowResponse, SaveResult, TitleDetails } from "@/lib/now/types"
import type { SwipeDirection } from "@/lib/swipe"
import { cn } from "@/lib/utils"
import { HOUSE_ART as HOUSE, moveSave, sendSave, sendSkip, titleHref, undoSave, undoSkip } from "./api"
import { ListSheet } from "./list-sheet"
import { NowSide } from "./now-side"
import { useDetails } from "./use-details"
import { useNow } from "./use-now"

type Decision = { item: NowItem; action: "save" | "skip"; sent: Promise<SaveResult | null> }

type Notice =
  | { kind: "done"; decision: Decision; text: string; saved: SaveResult | null }
  | { kind: "failed"; item: NowItem; action: "save" | "skip" }
  | { kind: "info"; text: string }

export function NowScreen() {
  const { state, reload } = useNow()

  if (state.status === "ready") return <Queue key={state.data.items[0]?.key ?? "empty"} data={state.data} reload={reload} />
  return (
    <Stage art={HOUSE}>
      <TopNav />
      <OfflineNotice />
      {state.status === "loading" ? <LoadingState label="Finding your next watch" /> : <ErrorState onRetry={reload} />}
    </Stage>
  )
}

function Queue({ data, reload }: { data: NowResponse; reload: () => void }) {
  const router = useRouter()
  const online = useOnline()
  const deck = useRef<SwipeDeckHandle>(null)
  const { items, me } = data
  const [matches, setMatches] = useState(data.matches)
  // Matches that need my answer come first, then everything else.
  const [queue, setQueue] = useState(() => [...data.matches.filter((match) => match.stage === "ask"), ...items])
  const [index, setIndex] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [moving, setMoving] = useState<{ title: string; saved: SaveResult } | null>(null)
  const details = useDetails(queue, index, data.details)
  const current = queue[index] as Match | NowItem | undefined
  const item = current && "kind" in current ? current : undefined
  const next = queue[index + 1] as Match | NowItem | undefined

  useArrowKeys((direction) => deck.current?.swipe(direction), !!item && !moving)

  /** Brings a title forward from "Up next". Nothing is passed over: the rest waits its turn. */
  const choose = (entry: NowItem) => {
    setNotice(null)
    setQueue((now) => {
      const rest = now.filter((each) => each !== entry)
      return [...rest.slice(0, index), entry, ...rest.slice(index)]
    })
  }

  const nextArt = next && details[next.key]?.art

  const send = (entry: NowItem, action: "save" | "skip") => {
    const sent: Promise<SaveResult | null> = action === "save" ? sendSave(entry) : sendSkip(entry).then(() => null)
    const decision: Decision = { item: entry, action, sent }
    setNotice({ kind: "done", decision, text: action === "save" ? `Saved ${entry.title}` : `Skipped ${entry.title}`, saved: null })
    sent.then(
      (saved) => {
        if (!saved) return
        const text = saved.created ? `Saved to ${saved.list.name}` : `Already in ${saved.list.name}`
        setNotice((now) => (now?.kind === "done" && now.decision === decision ? { ...now, text, saved } : now))
      },
      () => setNotice({ kind: "failed", item: entry, action }),
    )
  }

  const onSwipe = (direction: SwipeDirection) => {
    if (!item) return
    if (direction === "up") return router.push(titleHref(item))
    send(item, direction === "right" ? "save" : "skip")
    setIndex(index + 1)
  }

  const undo = async ({ item: entry, action, sent }: Decision) => {
    setNotice(null)
    setIndex(queue.indexOf(entry))
    try {
      const saved = await sent
      if (action === "skip") await undoSkip(entry)
      else if (saved?.created) await undoSave(saved)
    } catch {
      setNotice({ kind: "info", text: `Couldn’t undo that for ${entry.title}` })
    }
  }

  const move = async (saved: SaveResult, listId: string) => {
    setMoving(null)
    const name = saved.otherLists.find((list) => list.id === listId)?.name
    try {
      await moveSave(saved.itemId, listId)
      setNotice({ kind: "info", text: `Moved to ${name}` })
    } catch {
      setNotice({ kind: "info", text: `Couldn’t move it to ${name}` })
    }
  }

  const noticeText =
    notice?.kind === "failed" ? `Not ${notice.action === "save" ? "saved" : "skipped"}: ${notice.item.title}` : notice?.text

  const noticeBar = notice && (
        <div className="flex min-h-[44px] items-center gap-4 text-[16px] font-medium">
          <span className="min-w-0 truncate">
            {noticeText}
          </span>
          {notice.kind === "failed" && <TextButton onClick={() => send(notice.item, notice.action)}>Try again</TextButton>}
          {notice.kind === "done" && <TextButton onClick={() => undo(notice.decision)}>Undo</TextButton>}
          {notice.kind === "done" && notice.saved?.created && notice.saved.otherLists.length > 0 && (
            <TextButton onClick={() => setMoving({ title: notice.decision.item.title, saved: notice.saved! })}>Change list</TextButton>
          )}
        </div>
  )

  // Stays mounted, so VoiceOver reads each result and the title that follows.
  const announcement = (
    <p role="status" className="sr-only">
      {[noticeText, item?.title].filter(Boolean).join(". ")}
    </p>
  )

  const waiting = matches.filter((match) => match.stage !== "out" && match.stage !== "ended")
  const planned = tonight(waiting)
  const plan = planned && (
    <Link
      href={`/matches/night?id=${planned.key}`}
      draggable={false}
      className={cn("block h-11 truncate lg:invisible rounded-sm text-[16px] font-medium leading-[44px] text-lamp", focusRing)}
    >
      {whenWords(planned.night!).clock} with {names(planned.friends)}, {planned.title}
    </Link>
  )
  const nav = <TopNav matches={waiting.length} me={me} />
  /** CW2: the title on the left, everything waiting on the right. Phones only get the title. */
  const page = (title: ReactNode) => (
    <div className="has-side bg-house text-white antialiased lg:flex">
      <div className="lg:min-w-0 lg:flex-1">{title}</div>
      <NowSide me={me} matches={waiting} queue={queue.slice(index)} onChoose={choose} />
    </div>
  )
  const sheet = moving && (
    <ListSheet
      title={moving.title}
      lists={moving.saved.otherLists}
      onChoose={(listId) => move(moving.saved, listId)}
      onClose={() => setMoving(null)}
    />
  )

  if (current && !item) {
    const match = current as Match
    const detail = details[match.key]
    if (!detail) {
      return page(
        <Stage art={HOUSE}>
          {nav}
          <LoadingState label={match.title} />
        </Stage>,
      )
    }
    return page(
      <MatchStage
        key={match.key}
        match={match}
        detail={detail}
        count={waiting.length}
        me={me}
        section="/now"
        onNext={() => setIndex(index + 1)}
        onChange={(updated) => setMatches((all) => all.map((other) => (other.key === updated.key ? updated : other)))}
      />,
    )
  }

  if (!item) {
    return page(
      <Stage art={HOUSE}>
        {nav}
        <OfflineNotice />
        {announcement}
        <div className="px-gutter">{noticeBar}</div>
        <CaughtUp data={data} reload={reload} />
        {sheet}
      </Stage>,
    )
  }

  const detail = details[item.key]
  const inGroup = items.filter((entry) => entry.kind === item.kind)
  const progress = (
    <ProgressBar
      onColor={detail?.art.kind === "poster"}
      groups={[
        { key: "matches", label: plural(waiting.length, "match", "matches"), count: waiting.length },
        { key: "friends", label: `${items.filter((entry) => entry.kind === "friends").length} from friends`, count: items.filter((entry) => entry.kind === "friends").length },
        { key: "you", label: `${items.filter((entry) => entry.kind === "you").length} for you`, count: items.filter((entry) => entry.kind === "you").length },
      ]}
      current={{ key: item.kind, index: inGroup.indexOf(item) }}
    />
  )

  return page(
    <div className="relative isolate min-h-dvh overflow-hidden bg-house text-white antialiased">
      {/* The next artwork waits behind the current one. */}
      {nextArt && (
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <StageArt art={nextArt} wide />
        </div>
      )}
      {/* Above the card in reading order, and it stays put while titles move. */}
      <div className="absolute inset-x-0 top-0 z-20">{nav}</div>
      {announcement}
      <SwipeDeck ref={deck} cardKey={item.key} onSwipe={onSwipe} locked={!online || !detail}>
        <Stage art={detail?.art ?? HOUSE} wide>
          <div className="h-[calc(var(--safe-top)+44px)] flex-none lg:h-[100px]" />
          <OfflineNotice />
          {detail ? (
            <TitleCard key={item.key} item={item} detail={detail} notice={noticeBar || plan}>
              <div className="flex gap-2.5 lg:min-w-[330px] lg:!max-w-[460px] lg:flex-[0_1_460px] lg:gap-3">
                <HintButton className="flex-1" icon="close" label="Skip" hint="swipe left" arrow="left" disabled={!online} aria-label={`Skip ${item.title}`} onClick={() => deck.current?.swipe("left")} />
                <HintButton className="flex-[1.35]" icon="plus" label="Save" hint="swipe right" arrow="right" look="lamp" disabled={!online} aria-label={`Save ${item.title}`} onClick={() => deck.current?.swipe("right")} />
                <HintButton className="flex-1" icon="up" label="More" hint="swipe up" arrow="up" aria-label={`More about ${item.title}`} onClick={() => deck.current?.swipe("up")} />
              </div>
              <div className="lg:hidden">{progress}</div>
            </TitleCard>
          ) : (
            <LoadingState label={item.title} />
          )}
        </Stage>
      </SwipeDeck>
      {sheet}
    </div>,
  )
}

function TextButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("h-11 min-w-[44px] flex-none whitespace-nowrap rounded-sm font-semibold underline underline-offset-4", focusRing)}
    >
      {children}
    </button>
  )
}

type CardProps = { item: NowItem; detail: TitleDetails; notice: ReactNode; children: ReactNode }

/** C1 over tall artwork, C11 with a poster. */
export function TitleCard({ item, detail, notice, children }: CardProps) {
  const { art, facts } = detail
  const reason = <Reason item={item} facts={facts} />
  const arrive = "duration-200 animate-in fade-in motion-reduce:animate-none"

  if (art.kind === "poster") {
    return (
      <>
        <div className={cn("flex flex-1 flex-col gap-[26px] px-gutter pb-7 lg:flex-row lg:gap-10 lg:pt-0", notice ? "pt-[5px]" : "pt-[19px]", arrive)}>
          <div className={notice ? "lg:-mt-4" : "lg:pt-7"}>
            {notice}
            <StageTitle title={item.title} art={art} />
          </div>
          <Poster src={art.src} title={item.title} className={cn("lg:max-h-[560px] lg:self-center", art.wide && "lg:hidden")} />
        </div>
        <StageFooter art={art} wide={art.wide ? "art" : "color"}>
          {reason}
          {children}
        </StageFooter>
      </>
    )
  }
  return (
    <>
      <div className={cn("px-gutter pb-6 pt-[5px] lg:-mt-4 lg:pt-0", arrive)}>
        <div className="min-h-[44px]">{notice}</div>
        <div className="pt-4 lg:pt-0">
          <StageTitle title={item.title} art={art} />
        </div>
      </div>
      <StageFooter art={art} wide="art">
        {reason}
        {children}
      </StageFooter>
    </>
  )
}

function Reason({ item, facts }: { item: NowItem; facts: string | null }) {
  if (item.kind === "you") {
    return (
      <p className="leading-[1.3] lg:!w-auto lg:flex-[1_1_280px] lg:text-[25px]">
        Picked because you saved {item.because}
        {facts && <span className="block text-[16px] text-soft lg:text-[18px]">{facts}</span>}
      </p>
    )
  }
  const [friend] = item.friends
  const who = recommendedBy(item.friends)
  return (
    <div className="flex items-center gap-3 lg:!w-auto lg:min-w-0 lg:flex-[1_1_280px] lg:gap-4">
      <Person {...friend} decorative className="lg:hidden" />
      <Person {...friend} size={60} decorative className="hidden lg:flex" />
      <p className="min-w-0 text-[19px] leading-[1.3] lg:text-[25px]">
        <span className="line-clamp-3">{item.quote ? `“${item.quote}”` : who}</span>
        <span className="block text-[16px] leading-[24.7px] text-soft lg:text-[18px] lg:leading-[33px]">
          {item.quote ? [who, facts].filter(Boolean).join(". ") : facts}
        </span>
      </p>
    </div>
  )
}

function CaughtUp({ data, reload }: { data: NowResponse; reload: () => void }) {
  if (data.items.length > 0 || data.picksFailed) {
    return (
      <MessageState
        title="You’re all caught up"
        action={
          <>
            <Button look="lamp" onClick={reload}>
              Look for more
            </Button>
            <Button asChild look="plain" size="sm">
              <Link href="/everything">See everything</Link>
            </Button>
          </>
        }
      >
        {data.picksFailed ? "We couldn’t load new picks for you just now." : "New titles arrive when friends recommend something."}
      </MessageState>
    )
  }
  return (
    <MessageState
      title="Nothing here yet"
      action={
        <>
          <Button asChild look="lamp">
            <Link href="/everything?sort=popular">Find a title</Link>
          </Button>
          <Button asChild look="plain" size="sm">
            <Link href="/friends">{data.friendCount === 0 ? "Add a friend" : "See your friends"}</Link>
          </Button>
        </>
      }
    >
      Save something you want to watch and we’ll suggest more like it. Friends’ recommendations show up here too.
    </MessageState>
  )
}
