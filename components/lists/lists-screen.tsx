"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useMemo, useRef, useState } from "react"
import { Stage, StageArt } from "@/components/castd/artwork"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { Person } from "@/components/castd/person"
import { ProgressBar } from "@/components/castd/progress-bar"
import { SmallPoster } from "@/components/castd/small-poster"
import { ErrorState, LoadingState, MessageState, OfflineNotice } from "@/components/castd/states"
import { SwipeDeck, type SwipeDeckHandle } from "@/components/castd/swipe-deck"
import { TopNav } from "@/components/castd/top-nav"
import { HOUSE_ART as HOUSE, SignedOutError } from "@/components/now/api"
import { useDetails } from "@/components/now/use-details"
import { useLoad } from "@/components/now/use-now"
import type { ListCard, ListsResponse } from "@/lib/lists/types"
import { listLine, nextLine } from "@/lib/lists/words"
import { plural } from "@/lib/now/format"
import type { Art, TitleDetails } from "@/lib/now/types"
import type { SwipeDirection } from "@/lib/swipe"
import { cn } from "@/lib/utils"
import { AllListsSheet } from "./all-lists-sheet"
import { createList, getLists, listHref } from "./api"
import { ListFormSheet, type ListValues } from "./list-form-sheet"

/** C4, one of my lists at a time. */
export function ListsScreen() {
  const { state, reload } = useLoad(getLists)
  if (state.status === "ready") return <Lists data={state.data} />
  return (
    <Stage art={HOUSE}>
      <TopNav />
      <OfflineNotice />
      {state.status === "loading" ? <LoadingState label="Opening your lists" /> : <ErrorState onRetry={reload} />}
    </Stage>
  )
}

const NO_DETAILS: Record<string, TitleDetails> = {}
/** The design darkens the artwork by half, so the list's own posters stand out. */
const dim = (art: Art): Art => (art.kind === "tall" ? { ...art, shade: Math.max(art.shade, 0.5) } : art)

function Lists({ data: { me, matches, lists } }: { data: ListsResponse }) {
  const router = useRouter()
  const params = useSearchParams()
  const deck = useRef<SwipeDeckHandle>(null)
  const [index, setIndex] = useState(() => Math.max(0, lists.findIndex((list) => list.id === params.get("at"))))
  const [sheet, setSheet] = useState<"all" | "new" | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  // Artwork comes from the newest title in each list.
  const covers = useMemo(() => lists.flatMap((list) => list.titles.slice(0, 1)), [lists])
  const list = lists[index] as ListCard | undefined
  const cover = list?.titles[0]
  const details = useDetails(covers, cover ? covers.indexOf(cover) : covers.length, NO_DETAILS)
  const artOf = (each?: ListCard) => (each?.titles[0] ? details[each.titles[0].key]?.art : undefined)

  const show = (to: number) => {
    setIndex(to)
    // In the address, so Back from an open list returns to it.
    window.history.replaceState(window.history.state, "", `/lists?at=${lists[to].id}`)
  }
  const startNew = () => {
    setProblem(null)
    setSheet("new")
  }
  const last = index === lists.length - 1
  const onSwipe = (direction: SwipeDirection) => {
    if (direction === "up") router.push(listHref(list!.id))
    else if (direction === "left") return last ? startNew() : show(index + 1)
    else if (index > 0) show(index - 1)
  }

  const create = async (values: ListValues) => {
    setBusy(true)
    setProblem(null)
    try {
      const { id } = await createList(values)
      router.push(listHref(id))
    } catch (error) {
      if (error instanceof SignedOutError) return router.push("/auth/login")
      setProblem("The list wasn’t created. Try again.")
      setBusy(false)
    }
  }

  const nav = <TopNav matches={matches} me={me} />
  const form = sheet === "new" && <ListFormSheet busy={busy} problem={problem} onSave={create} onClose={() => setSheet(null)} />

  if (!list) {
    return (
      <Stage art={HOUSE}>
        {nav}
        <OfflineNotice />
        <MessageState
          title="No lists yet"
          action={
            <Button look="lamp" onClick={startNew}>
              Make a list
            </Button>
          }
        >
          Keep what you want to watch in one, and what friends should watch in another.
        </MessageState>
        {form}
      </Stage>
    )
  }

  const art = dim(artOf(list) ?? HOUSE)
  const next = lists[index + 1] as ListCard | undefined
  const waiting = artOf(next)
  const wishlists = lists.filter((each) => each.type === "wishlist")
  const groupIndex = lists.filter((each) => each.type === list.type).indexOf(list)
  const nextWords = next ? nextLine(next, next.count) : "Next: a new list"

  return (
    <div className="relative isolate min-h-dvh overflow-hidden bg-house text-white antialiased">
      {waiting && (
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <StageArt art={dim(waiting)} />
        </div>
      )}
      <div className="absolute inset-x-0 top-0 z-20">{nav}</div>
      <p role="status" className="sr-only">
        {list.name}. {listLine(list, list.count)}
      </p>
      <SwipeDeck ref={deck} cardKey={list.id} onSwipe={onSwipe} stay={[...(index === 0 ? (["right"] as const) : []), ...(last ? (["left"] as const) : [])]}>
        <Stage art={art}>
          {art.kind === "tall" && (
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 top-[330px] -z-10 bg-[linear-gradient(to_bottom,rgba(9,11,14,0),#090B0E_260px)] short:top-[200px]" />
          )}
          <div className="h-[calc(var(--safe-top)+44px)] flex-none lg:h-[100px]" />
          <OfflineNotice />
          <header className="px-gutter pt-[25px] short:pt-3">
            {/* The padding keeps the clamp from cutting off letters such as "g". */}
            <h1 className={cn("-mb-[0.2em] line-clamp-4 break-words pb-[0.2em] font-medium", nameStyle(list.name))}>{list.name}</h1>
            <p className="mt-3.5 flex items-center gap-2 text-[18px]">
              <Icon name={list.isPublic ? "globe" : "lock"} size={19} />
              {listLine(list, list.count)}
            </p>
          </header>
          <div className="min-h-4 flex-[86]" />
          <Strip list={list} />
          <div className="min-h-4 flex-[58]" />
          <section className="flex flex-col gap-3.5 px-gutter pb-[var(--safe-bottom)] [&>*]:w-full [&>*]:max-w-[520px]">
            <Talk list={list} />
            <div className="flex gap-2.5">
              <Button size="round" aria-label="Previous list" disabled={index === 0} onClick={() => deck.current?.swipe("right")}>
                <Icon name="back" size={24} />
              </Button>
              <Button asChild look="lamp" className="flex-1 text-[20px]">
                <Link href={listHref(list.id)}>Open list</Link>
              </Button>
              <Button size="round" aria-label={last ? "New list" : "Next list"} onClick={() => deck.current?.swipe("left")}>
                <Icon name={last ? "plus" : "next"} size={24} />
              </Button>
            </div>
            <ProgressBar
              onColor={art.kind === "poster"}
              label="See all your lists"
              onOpen={() => setSheet("all")}
              groups={[
                { key: "wishlist", label: plural(wishlists.length, "wishlist", "wishlists"), count: wishlists.length },
                { key: "recommendations", label: `${lists.length - wishlists.length} I recommend`, count: lists.length - wishlists.length },
              ]}
              current={{ key: list.type, index: groupIndex }}
            />
            <p className="flex items-center gap-2 text-[16px] text-soft">
              <Icon name={!next ? "plus" : next.isPublic ? "globe" : "lock"} size={18} />
              <span className="truncate">{nextWords}</span>
            </p>
          </section>
        </Stage>
      </SwipeDeck>
      {sheet === "all" && (
        <AllListsSheet
          lists={lists}
          current={list.id}
          onNew={startNew}
          onClose={() => setSheet(null)}
          onChoose={(id) => {
            show(lists.findIndex((each) => each.id === id))
            setSheet(null)
          }}
        />
      )}
      {form}
    </div>
  )
}

function nameStyle(name: string) {
  const longestWord = Math.max(...name.split(/\s+/).map((word) => word.length))
  if (name.length > 46 || longestWord > 14) return "text-[34px] leading-[1.05]"
  if (name.length > 28 || longestWord > 11) return "text-[44px] leading-none short:text-[38px]"
  return "text-[58px] leading-[0.98] short:text-[46px]"
}

const poster = "h-[201px] w-[134px] flex-none short:h-[150px] short:w-[100px]"

/** Decoration for the list; opening it shows every title. */
function Strip({ list }: { list: ListCard }) {
  if (list.titles.length === 0) {
    return (
      <div className={cn("ml-6 flex items-center", poster, "w-auto short:w-auto")}>
        <p className="max-w-[300px] pr-6 text-[18px] text-soft">Nothing in it yet. Open it to add your first title.</p>
      </div>
    )
  }
  return (
    <ul aria-label="Newest titles" className="flex gap-2.5 overflow-hidden pl-6">
      {list.titles.map((title) => (
        <li key={title.key} className="flex-none">
          <SmallPoster path={title.posterPath} title={title.title} className={poster} />
          <span className="sr-only">{title.title}</span>
        </li>
      ))}
    </ul>
  )
}

const count = cn("flex h-11 items-center justify-center gap-1.5 rounded-sm text-[18px] font-medium", focusRing)

/** The latest comment, with likes and comments. All three open the conversation. */
function Talk({ list }: { list: ListCard }) {
  const href = listHref(list.id, "comments")
  return (
    <div className="flex items-center justify-between gap-3">
      <Link href={href} className={cn("flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-sm", focusRing)}>
        {list.latest ? (
          <>
            <Person {...list.latest.person} size={36} />
            <span className="truncate">“{list.latest.text}”</span>
          </>
        ) : (
          <span className="text-soft">No comments yet</span>
        )}
      </Link>
      <div className="flex flex-none gap-1.5">
        <Link href={href} aria-label={plural(list.likes, "like", "likes")} className={cn(count, "min-w-[52px]")}>
          <Icon name="heart" size={22} />
          {list.likes}
        </Link>
        <Link href={href} aria-label={plural(list.comments, "comment", "comments")} className={cn(count, "min-w-12")}>
          <Icon name="comment" size={22} />
          {list.comments}
        </Link>
      </div>
    </div>
  )
}
