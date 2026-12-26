"use client"

import type { FormEvent } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Sheet } from "@/components/castd/sheet"
import { FILTER_KEYS, type FilterKey, type Filters, GENRES, LANGUAGES, LENGTHS, SERVICES, SORTS, TYPES, WHEN } from "@/lib/search/filters"
import { cn } from "@/lib/utils"

const byLabel = (a: [string, string], b: [string, string]) => a[1].localeCompare(b[1])
const FIRST_YEAR = 1920

/** Uses the phone's own pickers, as the time sheet does. */
export function FilterSheet({ filters, onApply, onClose }: { filters: Filters; onApply: (filters: Filters) => void; onClose: () => void }) {
  const newest = new Date().getFullYear() + 1
  const fields: { key: FilterKey; label: string; any?: string; options: [string, string][] }[] = [
    { key: "type", label: "Type", any: "Movies and series", options: Object.entries(TYPES) },
    { key: "genre", label: "Genre", any: "Any genre", options: Object.entries(GENRES).map(([id, genre]): [string, string] => [id, genre.label]).sort(byLabel) },
    { key: "service", label: "Streaming on", any: "Anywhere", options: Object.entries(SERVICES).sort(byLabel) },
    { key: "when", label: "Release", any: "Any time", options: Object.entries(WHEN) },
    { key: "year", label: "Year", any: "Any year", options: Array.from({ length: newest - FIRST_YEAR + 1 }, (_, i) => [String(newest - i), String(newest - i)]) },
    { key: "length", label: "Movie length", any: "Any length", options: Object.entries(LENGTHS) },
    { key: "language", label: "Language", any: "Any language", options: Object.entries(LANGUAGES) },
    { key: "sort", label: "Show first", options: Object.entries(SORTS) },
  ]

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onApply(Object.fromEntries(FILTER_KEYS.map((key) => [key, String(form.get(key) ?? "")]).filter(([, value]) => value)))
  }

  return (
    <Sheet title="Browse titles" onClose={onClose}>
      <form onSubmit={submit} className="flex min-h-0 flex-col gap-4">
        <div className="-mx-1 grid min-h-0 grid-cols-2 gap-3 overflow-y-auto px-1 pb-1">
          {fields.map(({ key, label, any, options }) => (
            <label key={key} className="min-w-0 text-[16px] text-soft">
              {label}
              <select
                name={key}
                defaultValue={filters[key] ?? (key === "sort" ? "popular" : "")}
                className={cn("mt-1 block h-12 w-full truncate rounded-xl border-[1.5px] border-rule bg-house px-3 text-[17px] text-white [color-scheme:dark]", focusRing, "focus-visible:outline-offset-0")}
              >
                {any && <option value="">{any}</option>}
                {options.map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <Button look="lamp" type="submit" className="flex-none">
          Show titles
        </Button>
        <Button look="plain" size="sm" className="flex-none" onClick={onClose}>
          Cancel
        </Button>
      </form>
    </Sheet>
  )
}
