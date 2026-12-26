"use client"

import Link from "next/link"
import { Button, focusRing } from "@/components/castd/button"
import { Shelf } from "@/components/castd/shelf"
import { SmallPoster } from "@/components/castd/small-poster"
import { ErrorState, LoadingState } from "@/components/castd/states"
import { titleHref } from "@/components/now/api"
import { cn } from "@/lib/utils"
import { useSearch } from "./use-search"

const kind = { movie: "Movie", tv: "Series" }

export function Results({ query, heading }: { query: string; heading: string }) {
  const { state, retry, showMore } = useSearch(query)
  if (state.status === "loading") return <LoadingState label="Searching" />
  if (state.status === "error") return <ErrorState onRetry={retry}>Search isn’t working right now.</ErrorState>

  const { titles, people } = state
  return (
    <div className="flex flex-col gap-1.5 pb-[var(--safe-bottom)]">
      {people.map((person) => (
        <section key={person.id}>
          <h2 className="text-[22px] font-medium leading-[44px]">{person.heading}</h2>
          <Shelf items={person.titles} />
        </section>
      ))}
      <section>
        <h2 className="line-clamp-2 py-2 text-[22px] font-medium leading-[28px]">{heading}</h2>
        {titles.length === 0 ? (
          <p className="border-t border-line py-4 text-[18px] text-soft">
            {people.length ? "No titles with that name." : "Nothing found. Check the spelling, or try fewer words or filters."}
          </p>
        ) : (
          <ul>
            {titles.map((title) => (
              <li key={title.key}>
                <Link href={titleHref(title)} className={cn("flex min-h-[73px] items-center gap-3.5 border-t border-line py-1.5", focusRing)}>
                  <SmallPoster path={title.posterPath} title="" className="h-[60px] w-10 flex-none" />
                  <span className="min-w-0 flex-1 text-[17px] font-medium leading-[1.22]">
                    <span className="line-clamp-2">{title.title}</span>
                    <span className="block text-[16px] font-normal text-soft">
                      {[title.releaseDate?.slice(0, 4), kind[title.mediaType]].filter(Boolean).join(", ")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p role="status" className="py-1 text-[16px] empty:hidden">
          {state.moreFailed ? "More titles didn’t load. Try again." : ""}
        </p>
        {state.more && titles.length > 0 && (
          <Button className="mt-2 w-full max-w-[520px]" disabled={state.loadingMore} onClick={showMore}>
            {state.loadingMore ? "Loading" : "Show more"}
          </Button>
        )}
      </section>
    </div>
  )
}
