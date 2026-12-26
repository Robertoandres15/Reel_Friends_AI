import type { SupabaseClient } from "@supabase/supabase-js"

type Friendship = { user_id: string; friend_id: string }

/** The other person in each friendship, whoever sent the request. */
export function friendIds(rows: Friendship[], me: string): string[] {
  return [...new Set(rows.map((row) => (row.user_id === me ? row.friend_id : row.user_id)))]
}

/** The one friend count. Use it everywhere a number of friends is shown. */
export async function countFriends(supabase: SupabaseClient, me: string): Promise<number> {
  const { data, error } = await supabase
    .from("friends")
    .select("user_id, friend_id")
    .eq("status", "accepted")
    .or(`user_id.eq.${me},friend_id.eq.${me}`)
  if (error) throw error
  return friendIds(data ?? [], me).length
}
