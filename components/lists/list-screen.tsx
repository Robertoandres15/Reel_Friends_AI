"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState } from "react"
import { Stage } from "@/components/castd/artwork"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { SmallPoster } from "@/components/castd/small-poster"
import { ErrorState, LoadingState, MessageState, OfflineNotice, useOnline } from "@/components/castd/states"
import { RoundButton, TopButtons } from "@/components/castd/top-buttons"
import { HOUSE_ART, SignedOutError, titleHref } from "@/components/now/api"
import { useLoad } from "@/components/now/use-now"
import { SafetySheet, type SafetyTarget } from "@/components/safety/safety-sheet"
import type { ListItem, ListPage } from "@/lib/lists/types"
import { listLine } from "@/lib/lists/words"
import { names } from "@/lib/matches/words"
import { plural } from "@/lib/now/format"
import type { Friend } from "@/lib/now/types"
import { cn } from "@/lib/utils"
import { addComment, changeList, deleteList, getList, likeList, removeComment, removeItem, restoreItem, shareList } from "./api"
import { CommentsSheet } from "./comments-sheet"
import { ListFormSheet } from "./list-form-sheet"
import { ShareSheet } from "./share-sheet"

/** One open list, mine or a friend's. */
export function ListScreen() {
  const params = useSearchParams()
  const id = params.get("id") ?? ""
  return <Loader key={id} id={id} talk={params.get("open") === "comments"} />
}

function Loader({ id, talk }: { id: string; talk: boolean }) {
  const { state, reload } = useLoad(useCallback(() => getList(id), [id]))
  if (state.status === "ready" && state.data !== "missing") return <OpenList first={state.data} talk={talk} />
  return (
    <Stage art={HOUSE_ART}>
      <TopButtons home="/lists" />
      <OfflineNotice />
      {state.status === "loading" && <LoadingState label="Opening the list" />}
      {state.status === "error" && <ErrorState onRetry={reload} />}
      {state.status === "ready" && (
        <MessageState
          title="We can’t find that list"
          action={
            <Button asChild look="lamp">
              <Link href="/lists">See your lists</Link>
            </Button>
          }
        >
          It may be private now, or deleted.
        </MessageState>
      )}
    </Stage>
  )
}

const FAILED = "That didn’t go through. Try again."
const action = cn("flex h-11 min-w-[52px] items-center gap-1.5 rounded-sm text-[18px] font-medium disabled:opacity-50", focusRing)

function OpenList({ first, talk }: { first: ListPage; talk: boolean }) {
  const router = useRouter()
  const online = useOnline()
  const [list, setList] = useState(first)
  const [sheet, setSheet] = useState<"comments" | "share" | "edit" | null>(talk ? "comments" : null)
  const [safety, setSafety] = useState<SafetyTarget | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ text: string; removed?: ListItem } | null>(null)

  const open = (which: typeof sheet) => {
    setProblem(null)
    setSheet(which)
  }

  /** Runs one change. On failure nothing on screen moves except the message. */
  const run = async <T,>(work: Promise<T>, done: (result: T) => void) => {
    setBusy(true)
    setProblem(null)
    setNotice(null)
    try {
      done(await work)
      return true
    } catch (error) {
      if (error instanceof SignedOutError) router.push("/auth/login")
      else setProblem(FAILED)
      return false
    } finally {
      setBusy(false)
    }
  }

  const like = () => run(likeList(list.id, !list.liked), setList)
  const remove = (item: ListItem) =>
    run(removeItem(list.id, item.itemId), (now) => {
      setList(now)
      setNotice({ text: `Removed ${item.title}.`, removed: item })
    })
  const undo = (item: ListItem) => run(restoreItem(list.id, item), setList)
  const share = (people: Friend[]) =>
    run(shareList(list.id, people.map((person) => person.id)), () => {
      setSheet(null)
      setNotice({ text: `Sent to ${names(people)}.` })
    })

  /** Their list closes to me. On mine, only what they wrote goes. */
  const blocked = async (person: string) => {
    if (person === list.owner.id) return router.replace("/friends")
    await run(getList(list.id), (now) => now !== "missing" && setList(now))
    setSafety(null)
  }

  const { mine, items } = list
  const words = notice?.text ?? (sheet ? null : problem)

  return (
    <Stage art={HOUSE_ART}>
      <TopButtons home="/lists">
        {mine && list.isPublic && <RoundButton icon="share" label="Share list" onClick={() => open("share")} />}
        {mine && <RoundButton icon="more" label="Edit list" onClick={() => open("edit")} />}
        {!mine && <RoundButton icon="more" label="Report or block" onClick={() => setSafety({ person: list.owner, subject: { kind: "list", id: list.id } })} />}
      </TopButtons>
      <OfflineNotice />
      <main className="flex flex-1 flex-col px-6 pb-[var(--safe-bottom)] pt-4">
        <h1 className={cn("break-words font-medium", list.name.length > 46 ? "text-[30px] leading-[1.08]" : "text-[38px] leading-[1.04]")}>{list.name}</h1>
        <p className="mt-2.5 flex items-center gap-2 text-[18px]">
          <Icon name={list.isPublic ? "globe" : "lock"} size={19} />
          {listLine(list, items.length, mine ? undefined : list.owner.name)}
        </p>
        {list.description && <p className="mt-2.5 max-w-[640px] break-words leading-[1.38] text-soft">{list.description}</p>}
        <div className="mt-1.5 flex items-center gap-4">
          {/* My own list shows who liked it; on a friend's, the heart is mine to give. */}
          <button
            type="button"
            aria-pressed={mine ? undefined : list.liked}
            aria-label={mine ? plural(list.likedBy.length, "like", "likes") : `Like, ${list.likedBy.length}`}
            disabled={!mine && (busy || !online)}
            onClick={mine ? () => open("comments") : like}
            className={cn(action, !mine && list.liked && "text-lamp [&_path]:fill-current")}
          >
            <Icon name="heart" size={22} />
            {list.likedBy.length}
          </button>
          <button type="button" aria-label={plural(list.comments.length, "comment", "comments")} onClick={() => open("comments")} className={action}>
            <Icon name="comment" size={22} />
            {list.comments.length}
          </button>
        </div>
        <div role="status" className="flex items-center gap-4 text-[16px] font-medium">
          {words && <span className="min-w-0 truncate py-2.5">{words}</span>}
          {notice?.removed && (
            <button
              type="button"
              disabled={busy || !online}
              onClick={() => undo(notice.removed!)}
              className={cn("h-11 min-w-[44px] flex-none rounded-sm font-semibold underline underline-offset-4 disabled:opacity-50", focusRing)}
            >
              Undo
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <p className="mt-2 border-t border-line py-4 text-[18px] text-soft">{mine ? "Nothing in it yet." : "Nothing in it right now."}</p>
        ) : (
          <ul className="mt-2">
            {items.map((item) => (
              <Row key={item.itemId} item={item} onRemove={mine ? () => remove(item) : undefined} disabled={busy || !online} />
            ))}
          </ul>
        )}
        {mine && (
          <Button asChild look={items.length ? "outline" : "lamp"} className="mt-3 w-full max-w-[520px] flex-none">
            <Link href="/search">
              <Icon name="plus" />
              Add titles
            </Link>
          </Button>
        )}
      </main>
      {sheet === "comments" && !safety && (
        <CommentsSheet
          list={list}
          busy={busy}
          problem={problem}
          onSend={(text) => run(addComment(list.id, text), setList)}
          onDelete={(commentId) => run(removeComment(list.id, commentId), setList)}
          onReport={(comment) => setSafety({ person: comment.person, subject: { kind: "comment", id: comment.id } })}
          onClose={() => open(null)}
        />
      )}
      {safety && <SafetySheet {...safety} onBlocked={() => blocked(safety.person.id)} onClose={() => setSafety(null)} />}
      {sheet === "share" && <ShareSheet name={list.name} friends={list.friends} busy={busy} problem={problem} onSend={share} onClose={() => open(null)} />}
      {sheet === "edit" && (
        <ListFormSheet
          list={list}
          count={items.length}
          busy={busy}
          problem={problem}
          onSave={(values) =>
            run(changeList(list.id, values), (now) => {
              setList(now)
              setSheet(null)
            })
          }
          onDelete={() => run(deleteList(list.id), () => router.replace("/lists"))}
          onClose={() => open(null)}
        />
      )}
    </Stage>
  )
}

const kind = { movie: "Movie", tv: "Series" }

function Row({ item, onRemove, disabled }: { item: ListItem; onRemove?: () => void; disabled: boolean }) {
  return (
    <li className="flex items-center border-t border-line">
      <Link href={titleHref(item)} className={cn("flex min-h-[72px] min-w-0 flex-1 items-center gap-3.5 py-1.5", focusRing)}>
        <SmallPoster path={item.posterPath} title="" className="h-[60px] w-10 flex-none" />
        <span className="min-w-0 flex-1 text-[17px] font-medium leading-[1.22]">
          <span className="line-clamp-2">{item.title}</span>
          <span className="block text-[16px] font-normal text-soft">{[item.releaseDate?.slice(0, 4), kind[item.mediaType]].filter(Boolean).join(", ")}</span>
          {item.note && <span className="line-clamp-3 break-words pt-0.5 text-[16px] font-normal">“{item.note}”</span>}
        </span>
      </Link>
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${item.title}`}
          disabled={disabled}
          onClick={onRemove}
          className={cn("-mr-3 flex size-11 flex-none items-center justify-center rounded-full disabled:opacity-50", focusRing)}
        >
          <Icon name="close" />
        </button>
      )}
    </li>
  )
}
