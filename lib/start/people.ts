import type { SupabaseClient } from "@supabase/supabase-js"
import { must, toFriend, type UserRow } from "@/lib/now/load"
import { blockedWith } from "@/lib/safety/server"
import { requireAdminClient } from "@/lib/supabase/admin"
import type { Found } from "./types"

/** Letters that mean something in a database search are dropped, so a name is only ever a name. */
export const cleanQuery = (text: string) => text.replace(/[^\p{L}\p{M}\p{N}\s_.'’-]/gu, "").replace(/_/g, "\\_").trim().slice(0, 60)

type Link = { id: string; user_id: string; friend_id: string; status: string }

function statusOf(me: string, link: Link | undefined): Found["status"] | "blocked" {
  if (!link) return "none"
  if (link.status === "accepted") return "friends"
  if (link.status === "blocked") return "blocked"
  return link.user_id === me ? "sent" : "received"
}

/** By name or username. Unlike the old search, never by phone number, and never returns one. */
export async function findPeople(db: SupabaseClient, me: string, query: string): Promise<Found[]> {
  const like = (column: string) =>
    db.from("users").select("id, username, display_name, avatar_url").ilike(column, `%${query}%`).neq("id", me).limit(20).then(must<UserRow[]>)
  const [byUsername, byName, links, blocked] = await Promise.all([
    like("username"),
    like("display_name"),
    db.from("friends").select("id, user_id, friend_id, status").or(`user_id.eq.${me},friend_id.eq.${me}`).then(must<Link[]>),
    blockedWith(requireAdminClient(), me),
  ])
  const rows = [...new Map([...byUsername, ...byName].map((row) => [row.id, row])).values()]
  return rows.filter((row) => !blocked.has(row.id)).slice(0, 20).flatMap((row) => {
    const link = links.find((each) => each.user_id === row.id || each.friend_id === row.id)
    const status = statusOf(me, link)
    return status === "blocked" ? [] : [{ ...toFriend(row), username: row.username, status, requestId: status === "received" ? link!.id : null }]
  })
}
