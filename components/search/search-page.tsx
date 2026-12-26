"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { type ReactNode, useState } from "react"
import { Stage } from "@/components/castd/artwork"
import { OfflineNotice } from "@/components/castd/states"
import { TopNav } from "@/components/castd/top-nav"
import { HOUSE_ART } from "@/components/now/api"
import { describeFilters, type Filters, readFilters } from "@/lib/search/filters"
import { FilterSheet } from "./filter-sheet"
import { Results } from "./results"
import { SearchBar } from "./search-bar"

type Props = {
  path: string
  title: string
  matches?: number
  me?: { id: string; name: string; photo?: string | null }
  /** What shows before a search. */
  children: ReactNode
}

/** The search box, filters and results. The search lives in the address, so Back from a title returns to it. */
export function SearchPage({ path, title, matches, me, children }: Props) {
  const router = useRouter()
  const params = useSearchParams()
  const q = params.get("q")?.trim() ?? ""
  const filters = readFilters(new URLSearchParams(params))
  const browsing = !q && Object.keys(filters).length > 0
  const [text, setText] = useState(q)
  const [filtering, setFiltering] = useState(false)

  const go = (next: Record<string, string>) => {
    const query = new URLSearchParams(next).toString()
    router.replace(query ? `${path}?${query}` : path, { scroll: false })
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
    <Stage art={HOUSE_ART}>
      <TopNav matches={matches} me={me} />
      <OfflineNotice />
      <SearchBar text={text} onText={setText} onSearch={search} onFilter={() => setFiltering(true)} active={browsing} onClear={() => browse({})} />
      <main className="flex flex-1 flex-col px-gutter pt-1">
        <h1 className="sr-only">{title}</h1>
        {query ? (
          <Results key={query} query={query} heading={q ? `Results for “${q}”` : describeFilters(filters)} />
        ) : (
          <div className="-mx-gutter flex flex-1 flex-col">{children}</div>
        )}
      </main>
      {filtering && <FilterSheet filters={filters} onApply={browse} onClose={() => setFiltering(false)} />}
    </Stage>
  )
}
