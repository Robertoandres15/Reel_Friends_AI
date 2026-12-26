"use client"

import { type FormEvent, useEffect, useRef } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { cn } from "@/lib/utils"

const PAUSE_MS = 350

type Props = {
  text: string
  /** Typing, before the search runs. */
  onText: (text: string) => void
  onSearch: (text: string) => void
  onFilter: () => void
  active: boolean
  onClear: () => void
}

export function SearchBar({ text, onText, onSearch, onFilter, active, onClear }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const type = (value: string) => {
    onText(value)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => onSearch(value), PAUSE_MS)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    window.clearTimeout(timer.current)
    onSearch(text)
    input.current?.blur() // Puts the phone's keyboard away.
  }
  const clear = () => {
    window.clearTimeout(timer.current)
    onClear()
    input.current?.focus()
  }

  return (
    <form role="search" onSubmit={submit} className="flex items-center gap-2 px-gutter pt-1">
      <div className="relative min-w-0 flex-1">
        <span className="pointer-events-none absolute left-4 top-3.5 text-soft">
          <Icon name="search" />
        </span>
        <input
          ref={input}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={100}
          aria-label="Search movies, series and people"
          placeholder="Movies, series, people"
          value={text}
          onChange={(event) => type(event.target.value)}
          className={cn(
            "h-12 w-full appearance-none rounded-full border-[1.5px] border-rule bg-house pl-11 pr-12 text-[17px] text-white placeholder:text-soft [&::-webkit-search-cancel-button]:hidden",
            focusRing,
            "focus-visible:outline-offset-0",
          )}
        />
        {(text || active) && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={clear}
            className={cn("absolute right-0.5 top-0.5 flex size-11 items-center justify-center rounded-full", focusRing, "focus-visible:-outline-offset-2")}
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      <Button size="round" className="size-12" aria-label="Browse with filters" onClick={onFilter}>
        <Icon name="filter" />
      </Button>
    </form>
  )
}
