import type { SupabaseClient } from "@supabase/supabase-js"
import type { SavedRow } from "@/lib/now/queue"
import { must } from "@/lib/now/load"
import type { Friend } from "@/lib/now/types"
import { savedTitles } from "@/lib/start/load"
import { titleDetails } from "@/lib/titles"
import type { BeforeMatch } from "./types"

const NEW_FOR = 14 * 86_400_000

type Input = { me: Friend; friends: Friend[]; rows: SavedRow[] }

/** For the Matches screen before there are any: who is here, and what they could match on. */
export async function loadBefore(db: SupabaseClient, { me, friends, rows }: Input): Promise<BeforeMatch> {
  // Private lists never make a match, so they don't count here.
  const open = rows.filter((row) => row.list.user_id === me.id && row.list.is_public !== false)
  const saved = savedTitles(open, me.id)
  const [links, ages] = await Promise.all([
    db.from("friends").select("user_id, friend_id, created_at").eq("status", "accepted").or(`user_id.eq.${me.id},friend_id.eq.${me.id}`)
      .then(must<{ user_id: string; friend_id: string; created_at: string }[]>),
    friends.length
      ? db.from("users").select("id, created_at").in("id", friends.map((friend) => friend.id)).then(must<{ id: string; created_at: string }[]>)
      : [],
  ])
  const since = new Map(links.map((link) => [link.user_id === me.id ? link.friend_id : link.user_id, link.created_at]))
  const ordered = [...friends].sort((a, b) => (since.get(b.id) ?? "").localeCompare(since.get(a.id) ?? ""))
  const joined = ages.find((row) => row.id === ordered[0]?.id)?.created_at

  const sizes = new Map<string, number>()
  for (const { list } of open) if (list.type === "wishlist" && list.id) sizes.set(list.id, (sizes.get(list.id) ?? 0) + 1)
  const [largest] = [...sizes].sort((a, b) => b[1] - a[1])
  const [latest] = saved
  return {
    friends: ordered,
    justJoined: !!joined && Date.now() - Date.parse(joined) < NEW_FOR,
    saved: saved.length,
    listId: largest?.[0] ?? null,
    latest: latest ? { title: latest.title, art: (await titleDetails(latest.mediaType, latest.tmdbId, latest.posterPath)).art } : null,
  }
}
