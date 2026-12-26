"use client"

import { useState } from "react"
import { focusRing } from "@/components/castd/button"
import { Sheet } from "@/components/castd/sheet"
import type { Episode } from "@/lib/matches/episodes"
import type { Series } from "@/lib/matches/types"
import { cn } from "@/lib/utils"

/** Moves the group to another episode, such as when you started before Castd. */
export function EpisodeSheet({ series, onChoose, onClose }: { series: Series; onChoose: (episode: Episode) => void; onClose: () => void }) {
  const [season, setSeason] = useState(series.season)
  const count = series.seasons.find((each) => each.season === season)?.episodes ?? 0
  return (
    <Sheet title="Which episode is next?" onClose={onClose}>
      <p className="text-[16px] text-soft">This changes it for everyone in the match.</p>
      {series.seasons.length > 1 && (
        <label className="text-[16px] text-soft">
          Season
          <select
            value={season}
            onChange={(event) => setSeason(Number(event.target.value))}
            className={cn("mt-1.5 block h-[52px] w-full rounded-xl border-[1.5px] border-rule bg-house px-4 text-[18px] text-white", focusRing)}
          >
            {series.seasons.map((each) => (
              <option key={each.season} value={each.season}>
                Season {each.season}
              </option>
            ))}
          </select>
        </label>
      )}
      <ul className="grid min-h-0 grid-cols-5 gap-2 overflow-y-auto p-1">
        {Array.from({ length: count }, (_, i) => i + 1).map((episode) => {
          const now = series.next?.season === season && series.next.episode === episode
          return (
            <li key={episode}>
              <button
                type="button"
                aria-label={`Episode ${episode}`}
                aria-pressed={now}
                onClick={() => (now ? onClose() : onChoose({ season, episode }))}
                className={cn("h-12 w-full rounded-full border-[1.5px] text-[18px] font-medium", now ? "border-lamp bg-lamp text-house" : "border-rule", focusRing, "focus-visible:outline-offset-0")}
              >
                {episode}
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
