import type { SupabaseClient } from "@supabase/supabase-js"
import { friendIds } from "@/lib/friends"
import type { SavedRow } from "./queue"
import { type Friend, titleKey } from "./types"

export type UserRow = { id: string; username: string | null; display_name: string | null; avatar_url: string | null }

export const toFriend = (row: UserRow): Friend => ({
  id: row.id,
  name: row.display_name?.trim() || row.username || "Friend",
  photo: row.avatar_url || null,
})

export function must<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error || data === null) throw new Error(error?.message ?? "No data")
  return data
}

export async function acceptedFriendIds(supabase: SupabaseClient, me: string): Promise<string[]> {
  const rows = must(
    await supabase.from("friends").select("user_id, friend_id").eq("status", "accepted").or(`user_id.eq.${me},friend_id.eq.${me}`),
  )
  return friendIds(rows, me)
}

const PAGE = 1000

/** Reads past the 1,000 row limit, so a long list can't silently hide a friend's saves. */
async function savedRows(supabase: SupabaseClient, owners: string[]): Promise<SavedRow[]> {
  const rows: SavedRow[] = []
  for (let from = 0; ; from += PAGE) {
    const page = must(
      await supabase
        .from("list_items")
        .select("id, tmdb_id, media_type, title, poster_path, release_date, note, added_at, list:lists!inner(id, user_id, type, is_public)")
        .in("list.user_id", owners)
        .order("id")
        .range(from, from + PAGE - 1),
    ) as unknown as SavedRow[]
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

export async function loadNow(supabase: SupabaseClient, me: string) {
  const ids = await acceptedFriendIds(supabase, me)
  const [people, rows, skipped, seen] = await Promise.all([
    supabase.from("users").select("id, username, display_name, avatar_url").in("id", [me, ...ids]).then(must<UserRow[]>),
    savedRows(supabase, [me, ...ids]),
    supabase.from("user_not_interested").select("tmdb_id, media_type").eq("user_id", me).then(must<{ tmdb_id: number; media_type: string }[]>),
    supabase.from("user_seen").select("tmdb_id, media_type").eq("user_id", me).then(must<{ tmdb_id: number; media_type: string }[]>),
  ])
  const mine = people.find((person) => person.id === me)
  return {
    me: mine ? toFriend(mine) : null,
    friends: people.filter((person) => person.id !== me).map(toFriend),
    rows,
    hidden: new Set([...skipped, ...seen].map((row) => titleKey(row.media_type, row.tmdb_id))),
  }
}
