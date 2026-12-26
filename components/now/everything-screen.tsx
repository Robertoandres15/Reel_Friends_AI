"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { type ReactNode, useState } from "react"
import { Stage } from "@/components/castd/artwork"
import { Button, focusRing } from "@/components/castd/button"
import { Person } from "@/components/castd/person"
import { Shelf } from "@/components/castd/shelf"
import { SmallPoster } from "@/components/castd/small-poster"
import { ErrorState, LoadingState, MessageState, OfflineNotice } from "@/components/castd/states"
import { TopNav } from "@/components/castd/top-nav"
import { FilterSheet } from "@/components/search/filter-sheet"
import { Results } from "@/components/search/results"
import { SearchBar } from "@/components/search/search-bar"
import type { Match } from "@/lib/matches/types"
import { matchHref, matchStatus } from "@/lib/matches/words"
import { plural } from "@/lib/now/format"
import type { NowResponse } from "@/lib/now/types"
import { describeFilters, type Filters, readFilters } from "@/lib/search/filters"
import { cn } from "@/lib/utils"
import { HOUSE_ART as HOUSE } from "./api"
import { useNow } from "./use-now"

const FACES = 4

/** C10 with search. The search lives in the address, so Back from a title returns to it. */
export function EverythingScreen() {
  const router = useRouter()
  const params = useSearchParams()
  const q = params.get("q")?.trim() ?? ""
  const filters = readFilters(new URLSearchParams(params))
  const browsing = !q && Object.keys(filters).length > 0
  const [text, setText] = useState(q)
  const [filtering, setFiltering] = useState(false)

  const { state, reload } = useNow()
  const data = state.status === "ready" ? state.data : null

  const go = (next: Record<string, string>) => {
    const query = new URLSearchParams(next).toString()
    router.replace(query ? `/everything?${query}` : "/everything", { scroll: false })
  }
  const search = (value: string) => {
    if (value.trim() !== q) go(value.trim() ? { q: value.trim() } : {})
  }
  const browse = (chosen: Filters) => {
    setFiltering(false)
    setText("")
    go(chosen)
  }

  const query = new URLSearchParams(q ? { q } : (filters as Record<string, string>)).toString()

  return (
    <Stage art={HOUSE}>
      <TopNav matches={data?.matches.length} me={data?.me} />
      <OfflineNotice />
      <SearchBar
        text={text}
        onText={setText}
        onSearch={search}
        onFilter={() => setFiltering(true)}
        active={browsing}
        onClear={() => browse({})}
      />
      <main className="flex flex-1 flex-col px-gutter pt-1">
        <h1 className="sr-only">Everything</h1>
        {query ? (
          <Results key={query} query={query} heading={q ? `Results for “${q}”` : describeFilters(filters)} />
        ) : (
          <div className="-mx-gutter flex flex-1 flex-col">
            {state.status === "loading" && <LoadingState />}
            {state.status === "error" && <ErrorState onRetry={reload} />}
            {data && data.matches.length + data.items.length === 0 && (
              <MessageState
                title="Nothing waiting"
                action={
                  <Button look="lamp" onClick={() => browse({ sort: "popular" })}>
                    See what’s popular
                  </Button>
                }
              >
                Matches, friends’ recommendations and picks for you will be listed here.
              </MessageState>
            )}
            {data && data.matches.length + data.items.length > 0 && <Waiting matches={data.matches} items={data.items} />}
          </div>
        )}
      </main>
      {filtering && <FilterSheet filters={filters} onApply={browse} onClose={() => setFiltering(false)} />}
    </Stage>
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
