import type { SavedRow } from "@/lib/now/queue"
import { type Title, titleKey } from "@/lib/now/types"
import { type RawTitle, tmdb, toTitle } from "@/lib/titles"

/** One of each title on my wishlists, newest first. */
export function savedTitles(rows: SavedRow[], me: string): Title[] {
  const mine = rows
    .filter((row) => row.list.user_id === me && row.list.type === "wishlist")
    .sort((a, b) => (b.added_at ?? "").localeCompare(a.added_at ?? ""))
  const titles = mine.map((row) => ({
    key: titleKey(row.media_type, row.tmdb_id),
    tmdbId: row.tmdb_id,
    mediaType: row.media_type,
    title: row.title,
    posterPath: row.poster_path,
    releaseDate: row.release_date,
  }))
  const seen = new Set<string>()
  return titles.filter((title) => !seen.has(title.key) && seen.add(title.key))
}

type Trending = RawTitle & { media_type?: string }

/** Whether a title is known well enough to ask a new person about. */
export const askable = (raw: Trending) =>
  (raw.media_type === "movie" || raw.media_type === "tv") && !raw.adult && !!raw.poster_path && (raw.vote_count ?? 0) >= 100

const LAST_PAGE = 20
const ENOUGH = 8
const TRIES = 4

/** This week's popular movies and series. Skips ahead when most of a page was already answered. */
export async function popularTitles(taken: Set<string>, from: number) {
  const items: Title[] = []
  let page = from
  let more = true
  for (let i = 0; ; i++, page++) {
    const { results, total_pages } = await tmdb<{ results: Trending[]; total_pages: number }>("/trending/all/week", { page: String(page) })
    for (const raw of results.filter(askable)) {
      const title = toTitle(raw.media_type as "movie" | "tv", raw)
      if (!taken.has(title.key) && !items.some((item) => item.key === title.key)) items.push(title)
    }
    more = page < Math.min(total_pages, LAST_PAGE)
    if (items.length >= ENOUGH || !more || i + 1 >= TRIES) return { items, page, more }
  }
}
