"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Poster, Stage, StageArt } from "@/components/castd/artwork"
import { Button, focusRing, HintButton } from "@/components/castd/button"
import { ErrorState, LoadingState, MessageState, OfflineNotice, useOnline } from "@/components/castd/states"
import { SwipeDeck, type SwipeDeckHandle } from "@/components/castd/swipe-deck"
import { Wordmark } from "@/components/castd/wordmark"
import { useArrowKeys } from "@/hooks/use-arrow-keys"
import { claimInvite } from "@/components/invites/api"
import { call, HOUSE_ART, sendSave, sendSkip, titleHref, undoSave, undoSkip } from "@/components/now/api"
import { useDetails } from "@/components/now/use-details"
import { useLoad } from "@/components/now/use-now"
import { FIRST_SAVES } from "@/lib/config"
import type { Art, SaveResult, Title } from "@/lib/now/types"
import type { StartResponse } from "@/lib/start/types"
import { savedLine } from "@/lib/start/words"
import type { SwipeDirection } from "@/lib/swipe"
import { cn } from "@/lib/utils"
import { BringFriend } from "./bring-friend"

const getStart = (page: number) => call<StartResponse>(`/api/start?page=${page}`)
/** An invite someone accepted before making this account is settled first, so that friend is here. */
const load = () => claimInvite().then(() => getStart(1))
const LOW = 5

/** Day one: save eight (C5), then bring a friend (C6). */
export function StartScreen() {
  const { state, reload } = useLoad(load)
  if (state.status === "ready") return <DayOne data={state.data} />
  return (
    <Stage art={HOUSE_ART}>
      <Top art={HOUSE_ART} />
      {state.status === "loading" ? <LoadingState label="Finding something to start with" /> : <ErrorState onRetry={reload}>Something went wrong on our side. What you saved is safe.</ErrorState>}
    </Stage>
  )
}

const Top = ({ art }: { art: Art }) => (
  <div className={cn("px-gutter pt-[calc(var(--safe-top)+7px)]", art.kind === "tall" && art.ink && "text-house lg:text-white")}>
    <Wordmark />
    <h1 className="pt-[26px] text-[44px] font-medium leading-[1.02] short:pt-3 short:text-[36px]">
      What would you
      <br />
      watch tonight?
    </h1>
  </div>
)

type Decision = { title: Title; action: "save" | "skip"; sent: Promise<SaveResult | null> }
type Notice = { text: string; label: string; run: () => void }

function DayOne({ data }: { data: StartResponse }) {
  const router = useRouter()
  const online = useOnline()
  const deck = useRef<SwipeDeckHandle>(null)
  const [items, setItems] = useState(data.items)
  const [index, setIndex] = useState(0)
  const [saved, setSaved] = useState(data.saved)
  const [settled, setSettled] = useState(() => new Set(data.saved.map((title) => title.key)))
  const [notice, setNotice] = useState<Notice | null>(null)
  const [page, setPage] = useState({ last: data.page, more: data.more, failed: false })
  const details = useDetails(items, index, data.details)

  const item = items[index] as Title | undefined
  const next = items[index + 1] as Title | undefined
  const enough = saved.length >= FIRST_SAVES

  // More titles before these run out.
  const low = !enough && page.more && !page.failed && items.length - index <= LOW
  useEffect(() => {
    if (!low) return
    let current = true
    getStart(page.last + 1).then(
      (found) => {
        if (!current) return
        setItems((now) => [...now, ...found.items.filter((title) => !now.some((each) => each.key === title.key))])
        setPage({ last: found.page, more: found.more, failed: false })
      },
      () => current && setPage((now) => ({ ...now, failed: true })),
    )
    return () => {
      current = false
    }
  }, [low, page.last])

  const forget = (title: Title) => setSaved((now) => now.filter((each) => each.key !== title.key))

  const decide = (title: Title, action: "save" | "skip") => {
    const decision: Decision = { title, action, sent: action === "save" ? sendSave(title) : sendSkip(title).then(() => null) }
    if (action === "save") setSaved((now) => [title, ...now.filter((each) => each.key !== title.key)])
    setNotice({ text: `${action === "save" ? "Saved" : "Skipped"} ${title.title}`, label: "Undo", run: () => undo(decision) })
    decision.sent.then(
      () => action === "save" && setSettled((now) => new Set(now).add(title.key)),
      () => {
        if (action === "save") forget(title)
        setNotice({ text: `Not ${action === "save" ? "saved" : "skipped"}: ${title.title}`, label: "Try again", run: () => decide(title, action) })
      },
    )
  }

  const undo = async ({ title, action, sent }: Decision) => {
    setNotice(null)
    setIndex(items.findIndex((each) => each.key === title.key))
    if (action === "save") forget(title)
    try {
      const result = await sent
      if (action === "skip") await undoSkip(title)
      else if (result?.created) await undoSave(result)
    } catch {
      setNotice(null)
    }
  }

  const onSwipe = (direction: SwipeDirection) => {
    if (!item) return
    if (direction === "up") return router.push(titleHref(item))
    decide(item, direction === "right" ? "save" : "skip")
    setIndex(index + 1)
  }

  useArrowKeys((direction) => deck.current?.swipe(direction), !!item && !enough)

  // Waits for the last save to reach us, so nobody is told eight when it's seven.
  if (enough && saved.every((title) => settled.has(title.key))) return <BringFriend saved={saved} requests={data.requests} friends={data.friends} />

  const announcement = (
    <p role="status" className="sr-only">
      {[notice?.text, savedLine(saved.length), item?.title].filter(Boolean).join(". ")}
    </p>
  )

  if (!item) {
    return (
      <Stage art={HOUSE_ART}>
        {announcement}
        <Top art={HOUSE_ART} />
        <OfflineNotice />
        {page.failed ? (
          <ErrorState onRetry={() => setPage((now) => ({ ...now, failed: false }))}>We couldn’t load more titles. What you saved is safe.</ErrorState>
        ) : page.more || enough ? (
          <LoadingState label="Finding more" />
        ) : (
          <MessageState title="That’s all the popular ones" action={<Button look="lamp" onClick={() => router.push("/everything")}>Search for a title</Button>}>
            {savedLine(saved.length)}
          </MessageState>
        )}
      </Stage>
    )
  }

  const detail = details[item.key]
  const nextArt = next && details[next.key]?.art
  const art = detail?.art ?? HOUSE_ART
  const ink = art.kind === "tall" && art.ink
  const size = item.title.length > 70 ? "text-[24px]" : item.title.length > 40 ? "text-[28px]" : "text-[34px]"

  return (
    <div className="relative isolate min-h-dvh overflow-hidden bg-house text-white antialiased">
      {nextArt && (
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <StageArt art={nextArt} />
        </div>
      )}
      {announcement}
      <SwipeDeck ref={deck} cardKey={item.key} onSwipe={onSwipe} locked={!online || !detail || enough}>
        {/* Black text over bright artwork needs no shade. */}
        <Stage art={ink ? { ...art, shade: 0 } : art}>
          <Top art={art} />
          <div className={cn(ink && "text-house lg:text-white")}>
            <OfflineNotice />
          </div>
          {detail ? (
            <>
              <div className="flex flex-1 flex-col px-gutter pb-6 pt-5 short:py-3">{art.kind === "poster" && <Poster src={art.src} title={item.title} className="short:min-h-[120px]" />}</div>
              <section
                className={cn(
                  "relative mt-auto flex flex-col gap-[18px] px-gutter pb-[var(--safe-bottom)] [&>*]:w-full [&>*]:max-w-[520px]",
                  art.kind === "tall" && "before:absolute before:inset-x-0 before:-top-[132px] before:bottom-0 before:-z-10 before:bg-[linear-gradient(to_bottom,rgba(9,11,14,0),#090B0E_190px)]",
                )}
              >
                <div>
                  <h2 className={cn("-mb-[0.15em] line-clamp-4 break-words pb-[0.15em]", size, "leading-[1.08]")}>{item.title}</h2>
                  {detail.facts && <p className="pt-1.5 text-soft">{detail.facts}</p>}
                </div>
                <div className="flex gap-2.5">
                  <HintButton className="flex-1" icon="close" label="Skip" hint="swipe left" arrow="left" disabled={!online || enough} aria-label={`Skip ${item.title}`} onClick={() => deck.current?.swipe("left")} />
                  <HintButton className="flex-[1.35]" icon="plus" label="Save" hint="swipe right" arrow="right" look="lamp" disabled={!online || enough} aria-label={`Save ${item.title}`} onClick={() => deck.current?.swipe("right")} />
                  <HintButton className="flex-1" icon="up" label="More" hint="swipe up" arrow="up" aria-label={`More about ${item.title}`} onClick={() => deck.current?.swipe("up")} />
                </div>
                <div className="flex flex-col gap-[9px]">
                  <div aria-hidden="true" className="flex gap-1">
                    {Array.from({ length: FIRST_SAVES }, (_, i) => (
                      <span key={i} className={cn("h-1 flex-1", i < saved.length ? "bg-lamp" : art.kind === "poster" ? "bg-white/50" : "bg-rule")} />
                    ))}
                  </div>
                  <div className={cn("relative min-h-[22px] text-[16px]", notice && "pr-[84px]")}>
                    <span className="line-clamp-1">{notice?.label === "Try again" ? notice.text : savedLine(saved.length)}</span>
                    {notice && (
                      <button
                        type="button"
                        onClick={notice.run}
                        className={cn("absolute -right-2 -top-[11px] h-11 min-w-[44px] whitespace-nowrap rounded-sm px-2 font-semibold underline underline-offset-4", focusRing)}
                      >
                        {notice.label}
                      </button>
                    )}
                  </div>
                </div>
              </section>
            </>
          ) : (
            <LoadingState label={item.title} />
          )}
        </Stage>
      </SwipeDeck>
    </div>
  )
}
