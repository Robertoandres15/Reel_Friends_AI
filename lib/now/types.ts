import type { Match } from "@/lib/matches/types"

export type MediaType = "movie" | "tv"

export type Friend = { id: string; name: string; photo: string | null }

export type Title = {
  /** "movie-550": unique across movies and series. */
  key: string
  tmdbId: number
  mediaType: MediaType
  title: string
  posterPath: string | null
  releaseDate: string | null
}

export type NowItem =
  | (Title & { kind: "friends"; friends: Friend[]; quote: string | null })
  | (Title & { kind: "you"; because: string })

/** Wide artwork without text, for the website. */
export type Wide = { src: string; shade: number }

export type Art =
  /** Tall artwork without text, edge to edge. `shade` (0 to 1) darkens it so text passes contrast. */
  | {
      kind: "tall"
      src: string
      shade: number
      /** The top is bright enough for black text, as on the match screen. */
      ink: boolean
      wide?: Wide
    }
  /** No textless artwork: the poster on its own color (screen C11). */
  | { kind: "poster"; src: string | null; background: string; wide?: Wide }

export type TitleDetails = {
  /** Such as "Sci-fi, 1h 52m". Null when TMDB doesn't say. */
  facts: string | null
  inTheaters: boolean
  art: Art
}

export type NowResponse = {
  me: Friend
  matches: Match[]
  items: NowItem[]
  /** Details for the first few items, so the first screen needs one request. */
  details: Record<string, TitleDetails>
  friendCount: number
  /** True when TMDB couldn't be reached for "for you" picks. */
  picksFailed: boolean
}

export type SaveResult = {
  itemId: string
  /** False when it was already on a wishlist; Undo must not remove it then. */
  created: boolean
  list: { id: string; name: string }
  otherLists: { id: string; name: string }[]
  noticeIds: string[]
}

export const titleKey = (mediaType: string, tmdbId: number) => `${mediaType}-${tmdbId}`

export function parseKey(key: string): { mediaType: MediaType; tmdbId: number } | null {
  const found = /^(movie|tv)-([1-9]\d{0,8})$/.exec(key)
  return found && { mediaType: found[1] as MediaType, tmdbId: Number(found[2]) }
}
