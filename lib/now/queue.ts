import { MATCH_THRESHOLD, PICKS } from "@/lib/config"
import { type Friend, type MediaType, type NowItem, type Title, titleKey } from "./types"

export type SavedRow = {
  id?: string
  tmdb_id: number
  media_type: MediaType
  title: string
  poster_path: string | null
  release_date: string | null
  note: string | null
  added_at: string | null
  list: { id?: string; user_id: string; type: "wishlist" | "recommendations"; is_public: boolean | null }
}

const toTitle = (row: SavedRow): Title => ({
  key: titleKey(row.media_type, row.tmdb_id),
  tmdbId: row.tmdb_id,
  mediaType: row.media_type,
  title: row.title,
  posterPath: row.poster_path,
  releaseDate: row.release_date,
})

const newestFirst = (a: SavedRow, b: SavedRow) => (b.added_at ?? "").localeCompare(a.added_at ?? "")

type Input = {
  me: string
  /** Accepted friends only. */
  friends: Friend[]
  /** My rows and my friends' rows. */
  rows: SavedRow[]
  /** Keys I skipped or have seen. */
  hidden: Set<string>
}

export type Pair = Title & { friends: Friend[] }

/** Titles I and enough friends saved. Private lists never count: a match would reveal the save. */
export function findMatches({ me, friends, rows, hidden }: Input): Pair[] {
  const people = new Map(friends.map((friend) => [friend.id, friend]))
  const wishes = rows.filter((row) => row.list.type === "wishlist" && row.list.is_public !== false).sort(newestFirst)
  const matches = new Map<string, Pair>()

  for (const row of wishes.filter((row) => row.list.user_id === me)) {
    const title = toTitle(row)
    if (hidden.has(title.key) || matches.has(title.key)) continue
    const ids = new Set(wishes.filter((other) => titleKey(other.media_type, other.tmdb_id) === title.key).map((other) => other.list.user_id))
    const others = [...ids].flatMap((id) => people.get(id) ?? [])
    if (others.length + 1 >= MATCH_THRESHOLD && others.length > 0) matches.set(title.key, { ...title, friends: others })
  }
  return [...matches.values()]
}

/** Friends' recommendations I haven't dealt with: most recommended first, then newest. */
export function findRecommendations({ me, friends, rows, hidden }: Input): NowItem[] {
  const people = new Map(friends.map((friend) => [friend.id, friend]))
  const mine = new Set(rows.filter((row) => row.list.user_id === me).map((row) => titleKey(row.media_type, row.tmdb_id)))
  const found = new Map<string, Extract<NowItem, { kind: "friends" }>>()

  for (const row of [...rows].sort(newestFirst)) {
    const friend = people.get(row.list.user_id)
    if (!friend || row.list.type !== "recommendations" || row.list.is_public === false) continue
    const title = toTitle(row)
    if (hidden.has(title.key) || mine.has(title.key)) continue

    const quote = row.note?.trim() || null
    const item = found.get(title.key)
    if (!item) {
      found.set(title.key, { ...title, kind: "friends", friends: [friend], quote })
    } else if (!item.friends.some((other) => other.id === friend.id)) {
      // Whoever wrote the quote goes first, so it is shown next to their face.
      if (quote && !item.quote) {
        item.quote = quote
        item.friends.unshift(friend)
      } else item.friends.push(friend)
    }
  }
  return [...found.values()].sort((a, b) => b.friends.length - a.friends.length)
}

export type Suggestion = Title & { adult: boolean; votes: number }

/** Takes one pick from each saved title in turn, so one save can't fill the queue. */
export function choosePicks(
  seeds: { because: string; suggestions: Suggestion[] }[],
  taken: Set<string>,
  limit = PICKS,
): NowItem[] {
  const used = new Set(taken)
  const queues = seeds.map((seed) => ({
    because: seed.because,
    left: seed.suggestions.filter((s) => s.posterPath && !s.adult && s.votes >= 50),
  }))
  const picks: NowItem[] = []

  while (picks.length < limit && queues.some((queue) => queue.left.length > 0)) {
    for (const queue of queues) {
      const next = queue.left.shift()
      if (!next || used.has(next.key) || picks.length >= limit) continue
      used.add(next.key)
      const { key, tmdbId, mediaType, title, posterPath, releaseDate } = next
      picks.push({ key, tmdbId, mediaType, title, posterPath, releaseDate, kind: "you", because: queue.because })
    }
  }
  return picks
}
