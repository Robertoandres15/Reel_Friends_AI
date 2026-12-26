import Link from "next/link"
import type { ReactNode } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Person } from "@/components/castd/person"
import { SmallPoster } from "@/components/castd/small-poster"
import type { Match } from "@/lib/matches/types"
import { matchHref, names, sideStatus } from "@/lib/matches/words"
import type { Friend, NowItem, Title } from "@/lib/now/types"
import { cn } from "@/lib/utils"

/** More than this and "Up next" would start below the fold. */
const MATCHES = 4
const UP_NEXT = 4

type Props = {
  me: Friend
  matches: Match[]
  /** The queue from the title on screen onward. */
  queue: (Match | NowItem)[]
  onChoose: (item: NowItem) => void
}

/** CW2's right-hand column. Wide screens only. */
export function NowSide({ me, matches, queue, onChoose }: Props) {
  const current = queue[0]
  const items = queue.filter((entry): entry is NowItem => "kind" in entry).slice(0, UP_NEXT)
  const shown = matches.slice(0, MATCHES)

  return (
    <aside aria-label="Your matches and what’s next" className="hidden w-[351px] flex-none flex-col gap-0.5 bg-panel px-4 pb-6 pt-[26px] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-y-auto">
      <div className="flex items-center justify-between px-3">
        <Heading>Your matches</Heading>
        <Link href="/profile" aria-label="You" className={cn("flex size-12 items-center justify-center rounded-full", focusRing)}>
          <Person {...me} size={38} decorative />
        </Link>
      </div>
      {shown.length === 0 && <p className="px-3 pb-3 text-[16px] leading-[1.35] text-soft">When a friend saves the same title as you, it shows up here.</p>}
      {shown.map((match) => (
        <Link key={match.key} href={matchHref(match)} className={cn(row, match === current && "bg-[#262B33]")}>
          <Words title={match} note={match === current ? `${sideStatus(match)}, showing now` : sideStatus(match)} lamp />
        </Link>
      ))}
      {matches.length > MATCHES && (
        <Link href="/everything" className={cn("mx-3 flex h-11 items-center self-start rounded-sm text-[16px] font-medium underline underline-offset-4", focusRing)}>
          {matches.length - MATCHES} more
        </Link>
      )}
      {items.length > 0 && (
        <div className="px-3 pt-2.5">
          <Heading>Up next</Heading>
        </div>
      )}
      {items.map((item) => {
        const from = item.kind === "friends" ? `From ${names(item.friends)}` : "For you"
        return (
          <button key={item.key} type="button" aria-current={item === current || undefined} onClick={() => item !== current && onChoose(item)} className={cn(row, item === current && "bg-[#262B33]")}>
            <Words title={item} note={item === current ? `${from}, showing now` : from} />
          </button>
        )
      })}
      <Button asChild size="sm" className="mx-3 mt-2 h-[50px] flex-none bg-transparent">
        <Link href="/everything">See everything</Link>
      </Button>
    </aside>
  )
}

const row = cn("flex min-h-[78px] w-full flex-none items-center gap-3.5 px-3 py-[9px] text-left", focusRing, "focus-visible:-outline-offset-2")

const Heading = ({ children }: { children: ReactNode }) => <h2 className="text-[23px] font-medium leading-[48px]">{children}</h2>

const Words = ({ title, note, lamp }: { title: Title; note: string; lamp?: boolean }) => (
  <>
    <SmallPoster path={title.posterPath} title={title.title} className="h-[60px] w-10 flex-none" />
    <span className="min-w-0 flex-1 text-[17px] font-medium leading-[1.22]">
      <span className="line-clamp-2 break-words">{title.title}</span>
      <span className={cn("block truncate text-[16px] font-normal leading-[20.7px]", lamp ? "text-lamp" : "text-soft")}>{note}</span>
    </span>
  </>
)
