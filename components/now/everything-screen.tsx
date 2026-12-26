"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Person } from "@/components/castd/person"
import { Shelf } from "@/components/castd/shelf"
import { SmallPoster } from "@/components/castd/small-poster"
import { ErrorState, LoadingState, MessageState } from "@/components/castd/states"
import { SearchPage } from "@/components/search/search-page"
import type { Match } from "@/lib/matches/types"
import { matchHref, matchStatus } from "@/lib/matches/words"
import { plural } from "@/lib/now/format"
import type { NowResponse } from "@/lib/now/types"
import { cn } from "@/lib/utils"
import { useNow } from "./use-now"

const FACES = 4

/** C10: everything waiting for you, with search on top. */
export function EverythingScreen() {
  const { state, reload } = useNow()
  const data = state.status === "ready" ? state.data : null

  return (
    <SearchPage path="/everything" title="Everything" matches={data?.matches.length} me={data?.me}>
      {state.status === "loading" && <LoadingState />}
      {state.status === "error" && <ErrorState onRetry={reload} />}
      {data && data.matches.length + data.items.length === 0 && (
        <MessageState
          title="Nothing waiting"
          action={
            <Button asChild look="lamp">
              <Link href="/search">Find something to watch</Link>
            </Button>
          }
        >
          Matches, friends’ recommendations and picks for you will be listed here.
        </MessageState>
      )}
      {data && data.matches.length + data.items.length > 0 && <Waiting matches={data.matches} items={data.items} />}
    </SearchPage>
  )
}

function Waiting({ matches, items }: Pick<NowResponse, "matches" | "items">) {
  const friends = items.filter((item) => item.kind === "friends")
  const picks = items.filter((item) => item.kind === "you")
  return (
    <div className="flex flex-col gap-1.5 px-gutter pb-[var(--safe-bottom)]">
      {matches.length > 0 && (
        <Section title={plural(matches.length, "match", "matches")}>
          {matches.map((match) => (
            <MatchRow key={match.key} match={match} />
          ))}
        </Section>
      )}
      {friends.length > 0 && (
        <Section title={`${friends.length} from friends`}>
          <Shelf items={friends} />
        </Section>
      )}
      {picks.length > 0 && (
        <Section title={`${picks.length} for you`}>
          <Shelf items={picks} />
        </Section>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[22px] font-medium leading-[44px]">{title}</h2>
      {children}
    </section>
  )
}

function MatchRow({ match }: { match: Match }) {
  const names = match.friends.map((friend) => friend.name).join(", ")
  return (
    <Link href={matchHref(match)} className={cn("flex min-h-[73px] items-center gap-3.5 border-t border-line", focusRing)}>
      <SmallPoster path={match.posterPath} title="" className="h-[60px] w-10 flex-none" />
      <span className="min-w-0 flex-1 text-[17px] font-medium leading-[1.22]">
        <span className="line-clamp-2">{match.title}</span>
        <span className="line-clamp-1 text-[16px] font-normal text-lamp">{matchStatus(match)}</span>
        <span className="sr-only">, saved by you and {names}</span>
      </span>
      <span aria-hidden="true" className="flex flex-none">
        {match.friends.slice(0, FACES).map((friend, i) => (
          <Person key={friend.id} {...friend} size={28} ring="cutout" decorative className={i > 0 ? "-ml-2" : undefined} />
        ))}
      </span>
    </Link>
  )
}
