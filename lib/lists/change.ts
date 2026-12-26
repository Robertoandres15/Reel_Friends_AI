import type { SupabaseClient } from "@supabase/supabase-js"
import { acceptedFriendIds, must, toFriend, type UserRow } from "@/lib/now/load"
import type { NewTitle } from "@/lib/now/decide"
import { openableList } from "./load"
import type { ListType } from "./types"

const DUPLICATE = "23505"

async function check(query: PromiseLike<{ error: unknown }>) {
  const { error } = await query
  if (error) throw error
}

type Notice = { type: "list_like" | "list_comment" | "list_shared"; title: string; message: (name: string) => string }

async function send(db: SupabaseClient, admin: SupabaseClient | null, me: string, to: string[], listId: string, { type, title, message }: Notice) {
  const [row] = must<UserRow[]>(await db.from("users").select("id, username, display_name, avatar_url").eq("id", me))
  const name = row ? toFriend(row).name : "A friend"
  await check(
    (admin ?? db).from("notifications").insert(
      to.map((user_id) => ({ type, title, message: message(name), user_id, from_user_id: me, related_id: listId, related_type: "list", data: {} })),
    ),
  )
}

/** A failed notice must not undo the like or comment it is about. */
const notify = (...args: Parameters<typeof send>) => send(...args).catch((error) => console.error("List notification error:", error))

export async function createList(db: SupabaseClient, me: string, list: { name: string; type: ListType; isPublic: boolean }): Promise<string> {
  const { data, error } = await db
    .from("lists")
    .insert({ user_id: me, name: list.name, type: list.type, is_public: list.isPublic })
    .select("id")
    .single()
  if (error) throw error
  return data.id
}

/** False when it isn't my list. */
export async function changeList(db: SupabaseClient, me: string, listId: string, change: { name: string; isPublic: boolean }) {
  const { data, error } = await db
    .from("lists")
    .update({ name: change.name, is_public: change.isPublic })
    .eq("id", listId)
    .eq("user_id", me)
    .select("id")
  if (error) throw error
  return data.length > 0
}

/** Its titles go with it. Likes and comments aren't linked in the database, so they are removed here. */
export async function deleteList(db: SupabaseClient, admin: SupabaseClient | null, me: string, listId: string) {
  const { data, error } = await db.from("lists").delete().eq("id", listId).eq("user_id", me).select("id")
  if (error) throw error
  if (data.length === 0) return false
  const left = await (admin ?? db).from("social_signals").delete().eq("target_type", "list").eq("target_id", listId)
  if (left.error) console.error("List cleanup error:", left.error)
  return true
}

/** Puts back a title I just removed, with its note and place. */
export async function restoreItem(db: SupabaseClient, me: string, listId: string, item: NewTitle & { note: string | null; added_at: string }) {
  const list = await openableList(db, me, listId)
  if (list?.user_id !== me) return false
  const { error } = await db.from("list_items").insert({ ...item, list_id: listId }).select("id").single()
  if (error && error.code !== DUPLICATE) throw error
  return true
}

export async function likeList(db: SupabaseClient, admin: SupabaseClient | null, me: string, listId: string, liked: boolean) {
  const list = await openableList(db, me, listId)
  if (!list) return false
  const mine = { user_id: me, target_type: "list", target_id: listId, signal_type: "like" }
  if (!liked) {
    await check(db.from("social_signals").delete().eq("user_id", me).eq("target_type", "list").eq("target_id", listId).eq("signal_type", "like"))
    return true
  }
  const before = must<{ id: string }[]>(
    await db.from("social_signals").select("id").eq("user_id", me).eq("target_type", "list").eq("target_id", listId).eq("signal_type", "like"),
  )
  if (before.length > 0) return true
  await check(db.from("social_signals").insert(mine))
  if (list.user_id !== me && !(await alreadyTold(admin, me, list.user_id, listId))) {
    await notify(db, admin, me, [list.user_id], listId, { type: "list_like", title: "List liked", message: (name) => `${name} liked your list "${list.name}"` })
  }
  return true
}

/** Liking, unliking and liking again sends one notice. */
async function alreadyTold(admin: SupabaseClient | null, me: string, owner: string, listId: string) {
  if (!admin) return false
  const { data } = await admin.from("notifications").select("id").eq("type", "list_like").eq("user_id", owner).eq("from_user_id", me).eq("related_id", listId)
  return !!data?.length
}

export async function addComment(db: SupabaseClient, admin: SupabaseClient | null, me: string, listId: string, text: string) {
  const list = await openableList(db, me, listId)
  if (!list) return false
  await check(db.from("social_signals").insert({ user_id: me, target_type: "list", target_id: listId, signal_type: "comment", content: text }))
  if (list.user_id !== me) {
    await notify(db, admin, me, [list.user_id], listId, { type: "list_comment", title: "New comment", message: (name) => `${name} commented on your list "${list.name}"` })
  }
  return true
}

/** My own comments anywhere, and anyone's on my list. The rules only cover the first, so the second needs `admin`. */
export async function removeComment(db: SupabaseClient, admin: SupabaseClient | null, me: string, listId: string, commentId: string) {
  const list = await openableList(db, me, listId)
  if (!list) return false
  const owner = list.user_id === me
  const from = owner ? (admin ?? db) : db
  let query = from.from("social_signals").delete().eq("id", commentId).eq("signal_type", "comment").eq("target_type", "list").eq("target_id", listId)
  if (!owner) query = query.eq("user_id", me)
  await check(query)
  return true
}

/** Tells friends about my public list. Anyone who isn't an accepted friend is left out. */
export async function shareList(db: SupabaseClient, admin: SupabaseClient | null, me: string, listId: string, people: string[]) {
  const list = await openableList(db, me, listId)
  if (list?.user_id !== me || list.is_public === false) return false
  const friends = await acceptedFriendIds(db, me)
  const to = friends.filter((id) => people.includes(id))
  if (to.length === 0) return false
  await send(db, admin, me, to, listId, { type: "list_shared", title: "List shared", message: (name) => `${name} shared the list "${list.name}" with you` })
  return true
}
