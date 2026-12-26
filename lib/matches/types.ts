import type { Art, Friend, Title, TitleDetails } from "@/lib/now/types"
import type { Episode, Season } from "./episodes"

export type Answer = "yes" | "no" | "waiting"

export type MatchPerson = Friend & { answer: Answer }

export type WatchTime = {
  id: string
  /** ISO time. Shown in each person's own time zone. */
  startsAt: string
  suggestedBy: string
  /** User ids. */
  votes: string[]
}

/** ask: needs my answer. waiting: I'm in, others aren't yet. in: everyone is. out: I said no. ended: too few left. */
export type MatchStage = "ask" | "waiting" | "in" | "out" | "ended"

export type Match = Title & {
  /** Null until someone answers. */
  partyId: string | null
  /** The others, without anyone who said no. */
  friends: MatchPerson[]
  /** Names of people who said no. */
  gone: string[]
  me: MatchPerson
  stage: MatchStage
  /** Upcoming times only, soonest first. */
  times: WatchTime[]
  /** When the group watches at home. Null once it has passed. */
  night: string | null
}

export type BeforeMatch = {
  /** Newest first. */
  friends: Friend[]
  /** The newest friend made their account in the last two weeks. */
  justJoined: boolean
  /** Titles that could make a match. */
  saved: number
  /** My fullest public wishlist, to send to a friend. */
  listId: string | null
  latest: { title: string; art: Art } | null
}

export type MatchesResponse = {
  me: Friend
  matches: Match[]
  details: Record<string, TitleDetails>
  friendCount: number
  /** Only when there are no matches yet. */
  before: BeforeMatch | null
}

/** Places and notes: one short line. */
export const DETAIL_MAX = 60

export type NightService = {
  name: string
  url: string | null
  rent: boolean
  /** Ids of people in the group who have it. */
  plans: string[]
}

export type NightPage = {
  match: Match
  art: Art
  minutes: number | null
  /** For a series: the one you're on. */
  episode: Episode | null
  hostId: string | null
  place: string | null
  /** "Bringing dumplings", by user id. */
  notes: Record<string, string>
  services: NightService[]
  /** What the group chose, or our best guess. Null when it isn't streaming. */
  service: string | null
}

export type Series = {
  /** Null when you've seen everything there is. */
  next: Episode | null
  /** The season shown, how many episodes it has, and how many you've all finished. */
  season: number
  count: number | null
  done: number
  minutes: number | null
  /** The day the next episode comes out, such as "2026-02-05". */
  airDate: string | null
  /** No more episodes are coming. */
  over: boolean
  seasons: Season[]
  /** The furthest each person has got, by user id. */
  at: Record<string, Episode>
}

export type SeriesPage = { match: Match; art: Art; service: string | null; series: Series }
