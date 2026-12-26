"use client"

import Link from "next/link"
import { useMe } from "@/components/account/page-parts"
import { Button, focusRing } from "@/components/castd/button"
import { Shelf } from "@/components/castd/shelf"
import { GENRES } from "@/lib/search/filters"
import { cn } from "@/lib/utils"
import { SearchPage } from "./search-page"
import { useSearch } from "./use-search"

const SHELVES = [
  { title: "Popular movies", query: "type=movie" },
  { title: "Popular series", query: "type=tv&language=en" },
  { title: "In theaters now", query: "when=theaters" },
]

/** Search, with titles to browse before you type. */
export function DiscoverScreen() {
  const { data } = useMe()
  return (
    <SearchPage path="/search" title="Search" matches={data?.matches} me={data?.me}>
      <div className="flex flex-col gap-3 px-gutter pb-[var(--safe-bottom)]">
        {SHELVES.map((shelf) => (
          <TitleShelf key={shelf.query} {...shelf} />
        ))}
        <section>
          <h2 className="pb-1 text-[22px] font-medium leading-[44px]">Genres</h2>
          <ul className="flex flex-wrap gap-2">
            {Object.entries(GENRES).map(([key, { label }]) => (
              <li key={key}>
                <Button asChild size="sm">
                  <Link href={`/search?genre=${key}`}>{label}</Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </SearchPage>
  )
}

function TitleShelf({ title, query }: { title: string; query: string }) {
  const { state, retry } = useSearch(query)
  if (state.status === "ready" && state.titles.length === 0) return null
  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[22px] font-medium leading-[44px]">{title}</h2>
        <Link href={`/search?${query}`} aria-label={`See all: ${title}`} className={cn("flex h-11 items-center rounded-sm text-[17px] font-medium text-lamp", focusRing)}>
          See all
        </Link>
      </div>
      {/* Holds its height, so nothing jumps when the posters arrive. */}
      <div className="min-h-[147px]">
        {state.status === "loading" && (
          <div role="status" aria-label={`Loading ${title}`} className="flex gap-2 overflow-hidden">
            {Array.from({ length: 4 }, (_, i) => (
              <span key={i} className="h-[147px] w-[98px] flex-none animate-pulse bg-panel motion-reduce:animate-none" />
            ))}
          </div>
        )}
        {state.status === "error" && (
          <div className="flex h-[147px] flex-col items-start justify-center gap-3 text-[17px] text-soft">
            <p role="alert">These didn’t load.</p>
            <Button size="sm" className="text-white" aria-label={`Try again: ${title}`} onClick={retry}>
              Try again
            </Button>
          </div>
        )}
        {state.status === "ready" && <Shelf items={state.titles} />}
      </div>
    </section>
  )
}
