import type { MatchPerson } from "./types"

export type Episode = { season: number; episode: number }
export type Season = { season: number; episodes: number }

const order = (a: Episode, b: Episode) => a.season - b.season || a.episode - b.episode

/** The furthest episode each person has finished. */
export function furthest(rows: { user_id: string; season_number: number; episode_number: number }[]): Map<string, Episode> {
  const found = new Map<string, Episode>()
  for (const row of rows) {
    const at = { season: row.season_number, episode: row.episode_number }
    const before = found.get(row.user_id)
    if (!before || order(at, before) > 0) found.set(row.user_id, at)
  }
  return found
}

/** What everyone has finished: as far as the person furthest behind. Null when someone hasn't started. */
export function together(people: string[], at: Map<string, Episode>): Episode | null {
  const all = people.map((id) => at.get(id))
  if (all.some((each) => !each)) return null
  return (all as Episode[]).sort(order)[0] ?? null
}

/** Null after the last episode there is. Without season data, simply the next number. */
export function nextEpisode(done: Episode | null, seasons: Season[]): Episode | null {
  if (seasons.length === 0) return done ? { ...done, episode: done.episode + 1 } : { season: 1, episode: 1 }
  if (!done) return { season: seasons[0].season, episode: 1 }
  const now = seasons.find((each) => each.season === done.season)
  if (now && done.episode < now.episodes) return { ...done, episode: done.episode + 1 }
  const later = seasons.find((each) => each.season > done.season)
  return later ? { season: later.season, episode: 1 } : null
}

/** The one before, or null for the very first. */
export function episodeBefore({ season, episode }: Episode, seasons: Season[]): Episode | null {
  if (episode > 1) return { season, episode: episode - 1 }
  const earlier = seasons.filter((each) => each.season < season).at(-1)
  return earlier ? { season: earlier.season, episode: earlier.episodes } : null
}

export const exists = ({ season, episode }: Episode, seasons: Season[]) =>
  episode >= 1 && seasons.some((each) => each.season === season && episode <= each.episodes)

/** "You both finished episode 3", or who is ahead. */
export function progressLine(me: string, friends: Pick<MatchPerson, "id" | "name">[], at: Record<string, Episode>, next: Episode | null): string {
  const all = friends.length > 1 ? "all" : "both"
  const people = [me, ...friends.map((friend) => friend.id)]
  const done = together(people, new Map(Object.entries(at)))
  const isAhead = (id: string) => !!at[id] && (!done || order(at[id], done) > 0)
  const ahead = people.filter(isAhead)
  if (ahead.length === 1) {
    const [id] = ahead
    const { season, episode } = at[id]
    const place = next && next.season !== season ? `season ${season}, episode ${episode}` : `episode ${episode}`
    return id === me ? `You’re ahead, at ${place}` : `${friends.find((friend) => friend.id === id)!.name} is ahead, at ${place}`
  }
  if (ahead.length > 1) return "Some of you are ahead"
  if (!done) return "You’re starting together"
  if (!next) return `You ${all} finished it`
  return next.season === done.season ? `You ${all} finished episode ${done.episode}` : `You ${all} finished season ${done.season}`
}
