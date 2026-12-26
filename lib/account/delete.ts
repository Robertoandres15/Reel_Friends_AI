import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { del, list } from "@vercel/blob"
import { MATCH_THRESHOLD } from "@/lib/config"
import { must } from "@/lib/now/load"

const BLOB_HOST = ".public.blob.vercel-storage.com"

/** False when the password is wrong. Any other problem throws. */
export async function passwordIsRight(email: string, password: string): Promise<boolean> {
  // Its own client, so the session in use isn't touched.
  const auth = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } }).auth
  const { error } = await auth.signInWithPassword({ email, password })
  if (!error) return true
  if (error.code === "invalid_credentials") return false
  throw error
}

/** Deleting someone deletes the groups they started, so a friend who is still in one takes it over. */
async function handOverGroups(admin: SupabaseClient, me: string) {
  const groups = must<{ id: string }[]>(await admin.from("watch_parties").select("id").eq("creator_id", me))
  if (groups.length === 0) return
  const others = must<{ watch_party_id: string; user_id: string; status: string }[]>(
    await admin.from("watch_party_participants").select("watch_party_id, user_id, status").in("watch_party_id", groups.map(({ id }) => id)).neq("user_id", me),
  )
  for (const { id } of groups) {
    const left = others.filter((person) => person.watch_party_id === id)
    if (left.length < MATCH_THRESHOLD) continue
    const next = left.find((person) => person.status === "accepted") ?? left.find((person) => person.status !== "declined") ?? left[0]
    const { error } = await admin.from("watch_parties").update({ creator_id: next.user_id }).eq("id", id)
    if (error) throw error
  }
}

/** A time I suggested stays if a friend picked it. */
async function handOverTimes(admin: SupabaseClient, me: string) {
  const times = must<{ id: string }[]>(await admin.from("watch_times").select("id").eq("suggested_by", me))
  if (times.length === 0) return
  const votes = must<{ watch_time_id: string; user_id: string }[]>(
    await admin.from("watch_time_votes").select("watch_time_id, user_id").in("watch_time_id", times.map(({ id }) => id)).neq("user_id", me),
  )
  for (const [id, friend] of new Map(votes.map((vote) => [vote.watch_time_id, vote.user_id]))) {
    const { error } = await admin.from("watch_times").update({ suggested_by: friend }).eq("id", id)
    if (error) throw error
  }
}

/** Every photo I ever uploaded, not only the one in use. */
async function deletePhotos(admin: SupabaseClient, me: string) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    const [row] = must<{ avatar_url: string | null }[]>(await admin.from("users").select("avatar_url").eq("id", me))
    if (row?.avatar_url?.includes(BLOB_HOST)) throw new Error("BLOB_READ_WRITE_TOKEN is not set, so the photo can't be deleted")
    return
  }
  let cursor: string | undefined
  do {
    const page = await list({ prefix: `avatars/${me}-`, cursor })
    if (page.blobs.length) await del(page.blobs.map(({ url }) => url))
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
}

/**
 * Deletes the sign-in, and with it every row the database links to this person.
 * The steps before that can all run again, so after a failure they can simply try again.
 */
export async function deleteAccount(admin: SupabaseClient, me: string) {
  const lists = must<{ id: string }[]>(await admin.from("lists").select("id").eq("user_id", me)).map(({ id }) => id)
  await handOverGroups(admin, me)
  await handOverTimes(admin, me)
  await deletePhotos(admin, me)

  const { error } = await admin.auth.admin.deleteUser(me)
  if (error && error.status !== 404) throw error

  // These point at me or my lists without a database link, so nothing else removes them:
  // "became friends" in a friend's activity, and likes and comments on my lists.
  const left = await Promise.all([
    admin.from("feed_activities").delete().eq("target_type", "user").eq("target_id", me),
    ...(lists.length ? [admin.from("social_signals").delete().eq("target_type", "list").in("target_id", lists)] : []),
  ])
  for (const { error: problem } of left) if (problem) console.error("Clearing up after an account was deleted:", problem.message)
}
