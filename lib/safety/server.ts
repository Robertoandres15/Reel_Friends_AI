import type { SupabaseClient } from "@supabase/supabase-js"
import { must, toFriend, type UserRow } from "@/lib/now/load"
import type { Friend } from "@/lib/now/types"
import type { Reason, Subject } from "./types"

/** What the database answers when a friendship would cross a block. */
export const BLOCKED = "CB001"
const DAY = 86_400_000
const PER_DAY = 50
const KEPT = 2000

/** `admin` everywhere here: the tables are closed to the public key, so nobody can look up who blocked them. */
export async function blockedWith(admin: SupabaseClient, me: string): Promise<Set<string>> {
  const rows = must<{ blocker_id: string; blocked_id: string }[]>(
    await admin.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${me},blocked_id.eq.${me}`),
  )
  return new Set(rows.map((row) => (row.blocker_id === me ? row.blocked_id : row.blocker_id)))
}

/** Only the people I blocked. */
export async function loadBlocked(admin: SupabaseClient, me: string): Promise<Friend[]> {
  const rows = must<{ blocked_id: string }[]>(await admin.from("blocks").select("blocked_id").eq("blocker_id", me).order("created_at", { ascending: false }))
  if (rows.length === 0) return []
  const ids = rows.map((row) => row.blocked_id)
  const people = must<UserRow[]>(await admin.from("users").select("id, username, display_name, avatar_url").in("id", ids)).map(toFriend)
  return ids.flatMap((id) => people.find((person) => person.id === id) ?? [])
}

/** False when there is no such person, or it's me. */
export async function block(admin: SupabaseClient, me: string, other: string): Promise<boolean> {
  if (me === other) return false
  if (must<{ id: string }[]>(await admin.from("users").select("id").eq("id", other)).length === 0) return false
  const { error } = await admin.rpc("block_person", { p_me: me, p_other: other })
  if (error) throw error
  return true
}

/** Doesn't make them friends again. */
export async function unblock(admin: SupabaseClient, me: string, other: string): Promise<void> {
  const { error } = await admin.from("blocks").delete().eq("blocker_id", me).eq("blocked_id", other)
  if (error) throw error
}

/** Who wrote it and what it says, read here so a report can't be made up. */
async function evidence(admin: SupabaseClient, { kind, id }: Subject): Promise<{ person: string; content: string | null } | null> {
  if (kind === "comment") {
    const [row] = must<{ user_id: string; content: string | null }[]>(await admin.from("social_signals").select("user_id, content").eq("id", id).eq("signal_type", "comment"))
    return row ? { person: row.user_id, content: row.content } : null
  }
  if (kind === "list") {
    const [row] = must<{ user_id: string; name: string; description: string | null; is_public: boolean | null }[]>(
      await admin.from("lists").select("user_id, name, description, is_public").eq("id", id),
    )
    return row && row.is_public !== false ? { person: row.user_id, content: [row.name, row.description].filter(Boolean).join("\n") } : null
  }
  const [row] = must<{ username: string | null; display_name: string | null; bio: string | null }[]>(await admin.from("users").select("username, display_name, bio").eq("id", id))
  return row ? { person: id, content: [row.display_name, row.username && `@${row.username}`, row.bio].filter(Boolean).join("\n") } : null
}

export async function report(admin: SupabaseClient, me: string, subject: Subject, reason: Reason): Promise<"sent" | "missing" | "too many"> {
  const found = await evidence(admin, subject)
  if (!found || found.person === me) return "missing"
  const recent = must<{ id: string }[]>(await admin.from("reports").select("id").eq("reporter_id", me).gt("created_at", new Date(Date.now() - DAY).toISOString()).limit(PER_DAY))
  if (recent.length >= PER_DAY) return "too many"
  const { error } = await admin.from("reports").insert({
    reporter_id: me,
    reported_id: found.person,
    kind: subject.kind,
    target_id: subject.kind === "person" ? null : subject.id,
    reason,
    content: found.content?.slice(0, KEPT) ?? null,
  })
  if (error) throw error
  return "sent"
}
