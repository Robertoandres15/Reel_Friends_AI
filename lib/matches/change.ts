import type { SupabaseClient } from "@supabase/supabase-js"
import type { SavedRow } from "@/lib/now/queue"
import { titleKey } from "@/lib/now/types"
import { loadMatch } from "./load"
import { groupState } from "./rules"
import type { Answer, Match } from "./types"

const STATUS: Record<Answer, string> = { yes: "accepted", no: "declined", waiting: "pending" }
const MAX_TIMES = 12
const DUPLICATE = "23505"

type Notice = { type: "mutual_match" | "everyone_in" | "time_suggested" | "night_planned"; title: string; message: string }

/** Who gets it is always read from the group, never from a request. A failed notice must not undo the vote. */
export async function notify(admin: SupabaseClient, match: Match, to: string[], notice: Notice) {
  if (to.length === 0) return
  const { error } = await admin.from("notifications").insert(
    to.map((user_id) => ({
      ...notice,
      user_id,
      from_user_id: match.me.id,
      related_id: match.partyId,
      related_type: "watch_party",
      data: { movieTitle: match.title, key: match.key },
    })),
  )
  if (error) console.error(`${notice.type} notification error:`, error.message)
}

/** Saves my answer, then updates the group. `match` comes from loadMatches, so the people are already checked. */
export async function answerMatch(admin: SupabaseClient, match: Match, rows: SavedRow[], answer: Answer): Promise<Match> {
  const item = rows.find((row) => row.list.user_id === match.me.id && titleKey(row.media_type, row.tmdb_id) === match.key)
  const { data, error } = await admin.rpc("answer_match", {
    p_me: match.me.id,
    p_people: match.friends.map((friend) => friend.id),
    p_tmdb_id: match.tmdbId,
    p_media_type: match.mediaType,
    p_title: match.title,
    p_poster_path: match.posterPath,
    p_item_id: item?.id ?? null,
    p_answer: STATUS[answer],
  })
  if (error) throw error
  const { party_id, created } = data[0] as { party_id: string; created: boolean }
  const updated = await loadMatch(admin, match.me.id, party_id)
  if (!updated) throw new Error("The match disappeared while saving")

  const state = groupState([updated.me.answer, ...updated.friends.map((friend) => friend.answer)])
  const status = state === "in" ? "accepted" : state === "ended" ? "cancelled" : "pending"
  // The last two answers can arrive together. Only the one that changes the row sends the notice.
  const changed = await admin.from("watch_parties").update({ status }).eq("id", party_id).neq("status", status).select("id")
  if (changed.error) throw changed.error

  const others = updated.friends.map((friend) => friend.id)
  if (state === "in" && changed.data.length > 0) {
    await notify(admin, updated, others, { type: "everyone_in", title: "Everyone’s in", message: `Everyone said yes to "${match.title}". Pick a time.` })
  } else if (created && answer === "yes") {
    await notify(admin, updated, others, { type: "mutual_match", title: "It’s a match", message: `${updated.me.name} wants to watch "${match.title}" with you` })
  }
  // The group row has no release date, so keep what the caller knew.
  return { ...updated, releaseDate: match.releaseDate }
}

/** Times open only once everyone is in. */
async function openMatch(admin: SupabaseClient, me: string, partyId: string) {
  const match = await loadMatch(admin, me, partyId)
  return match?.stage === "in" ? match : null
}

async function vote(admin: SupabaseClient, me: string, timeId: string) {
  const { error } = await admin
    .from("watch_time_votes")
    .upsert({ watch_time_id: timeId, user_id: me }, { onConflict: "watch_time_id,user_id", ignoreDuplicates: true })
  if (error) throw error
}

/** Suggesting a time also picks it. Suggesting one that exists just picks it. */
export async function suggestTime(admin: SupabaseClient, me: string, partyId: string, startsAt: string): Promise<Match | "full" | null> {
  const match = await openMatch(admin, me, partyId)
  if (!match) return null
  const iso = new Date(startsAt).toISOString()
  let id = match.times.find((time) => time.startsAt === iso)?.id
  let added = false
  if (!id) {
    if (match.times.length >= MAX_TIMES) return "full"
    const made = await admin.from("watch_times").insert({ watch_party_id: partyId, starts_at: iso, suggested_by: me }).select("id").single()
    if (made.error?.code === DUPLICATE) return suggestTime(admin, me, partyId, startsAt)
    if (made.error) throw made.error
    id = made.data.id as string
    added = true
  }
  await vote(admin, me, id)
  if (added) {
    await notify(admin, match, match.friends.map((friend) => friend.id), {
      type: "time_suggested", title: "New time suggested", message: `${match.me.name} suggested a time for "${match.title}"`,
    })
  }
  return loadMatch(admin, me, partyId)
}

export async function pickTime(admin: SupabaseClient, me: string, partyId: string, timeId: string, picked: boolean): Promise<Match | null> {
  const match = await openMatch(admin, me, partyId)
  if (!match?.times.some((time) => time.id === timeId)) return null
  if (picked) await vote(admin, me, timeId)
  else {
    const { error } = await admin.from("watch_time_votes").delete().eq("watch_time_id", timeId).eq("user_id", me)
    if (error) throw error
  }
  return loadMatch(admin, me, partyId)
}
