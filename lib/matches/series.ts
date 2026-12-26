import type { SupabaseClient } from "@supabase/supabase-js"
import { must } from "@/lib/now/load"
import { seasonDetails, seasonsOf } from "@/lib/titles"
import { type Episode, episodeBefore, exists, furthest, nextEpisode, together } from "./episodes"
import type { Match, Series } from "./types"

type Row = { user_id: string; season_number: number; episode_number: number }

const people = (match: Match) => [match.me.id, ...match.friends.map((friend) => friend.id)]
const DAY = 86_400_000

async function read(admin: SupabaseClient, match: Match) {
  const [rows, show] = await Promise.all([
    admin.from("episode_progress").select("user_id, season_number, episode_number").eq("watch_party_id", match.partyId!).in("user_id", people(match)).then(must<Row[]>),
    seasonsOf(match.tmdbId),
  ])
  const at = furthest(rows)
  const done = together(people(match), at)
  return { at, done, next: nextEpisode(done, show.seasons), show }
}

export async function loadSeries(admin: SupabaseClient, match: Match): Promise<Series> {
  const { at, done, next, show } = await read(admin, match)
  const season = next?.season ?? done?.season ?? 1
  const episodes = await seasonDetails(match.tmdbId, season)
  const current = next && episodes.find((each) => each.episode === next.episode)
  return {
    next,
    season,
    count: show.seasons.find((each) => each.season === season)?.episodes ?? null,
    done: done?.season === season ? done.episode : 0,
    minutes: current?.minutes ?? null,
    airDate: current?.airDate ?? null,
    over: show.over,
    seasons: show.seasons,
    at: Object.fromEntries(at),
  }
}

/**
 * Marks one episode for the whole group. The returned stamp undoes exactly this.
 * Null when it was already marked, such as when two friends press the button together.
 */
export async function markWatched(admin: SupabaseClient, match: Match, episode: Episode, now = new Date()): Promise<string | null> {
  const { next } = await read(admin, match)
  if (next?.season !== episode.season || next.episode !== episode.episode) return null
  const stamp = now.toISOString()
  const added = must<Row[]>(
    await admin.from("episode_progress").upsert(
      people(match).map((user_id) => ({ watch_party_id: match.partyId!, user_id, season_number: episode.season, episode_number: episode.episode, completed_at: stamp })),
      { onConflict: "watch_party_id,user_id,season_number,episode_number", ignoreDuplicates: true },
    ).select("user_id"),
  )
  // The night for this episode is over. One planned for later stays.
  if (match.night && Date.parse(match.night) <= now.getTime()) {
    const { error } = await admin.from("watch_parties").update({ scheduled_date: null }).eq("id", match.partyId!)
    if (error) console.error("Clearing a finished night:", error.message)
  }
  return added.length > 0 ? stamp : null
}

export async function undoWatched(admin: SupabaseClient, match: Match, { season, episode }: Episode, stamp: string) {
  if (Date.now() - Date.parse(stamp) > DAY) return
  const { error } = await admin.from("episode_progress").delete()
    .eq("watch_party_id", match.partyId!).eq("season_number", season).eq("episode_number", episode).eq("completed_at", stamp)
  if (error) throw error
}

/** Starts the group at another episode. False when there is no such episode. */
export async function jumpTo(admin: SupabaseClient, match: Match, to: Episode): Promise<boolean> {
  const { seasons } = await seasonsOf(match.tmdbId)
  if (!exists(to, seasons)) return false
  const before = episodeBefore(to, seasons)
  const mine = () => admin.from("episode_progress").delete().eq("watch_party_id", match.partyId!).in("user_id", people(match))
  // The new place first, so a failure halfway never loses where the group was.
  if (before) {
    const { error } = await admin.from("episode_progress").upsert(
      people(match).map((user_id) => ({ watch_party_id: match.partyId!, user_id, season_number: before.season, episode_number: before.episode })),
      { onConflict: "watch_party_id,user_id,season_number,episode_number", ignoreDuplicates: true },
    )
    if (error) throw error
  }
  for (const later of [mine().gt("season_number", to.season), mine().eq("season_number", to.season).gte("episode_number", to.episode)]) {
    const { error } = await later
    if (error) throw error
  }
  return true
}
