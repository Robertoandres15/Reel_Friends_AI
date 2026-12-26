import type { SupabaseClient } from "@supabase/supabase-js"
import { acceptedFriendIds } from "./load"
import type { MediaType, SaveResult } from "./types"

export type NewTitle = {
  tmdb_id: number
  media_type: MediaType
  title: string
  poster_path: string | null
  release_date: string | null
}

type ListRow = { id: string; name: string }

const DUPLICATE = "23505"

export async function skipTitle(db: SupabaseClient, me: string, title: Pick<NewTitle, "tmdb_id" | "media_type">) {
  const { error } = await db
    .from("user_not_interested")
    .upsert(
      { user_id: me, tmdb_id: title.tmdb_id, media_type: title.media_type },
      { onConflict: "user_id,tmdb_id,media_type", ignoreDuplicates: true },
    )
  if (error) throw error
}

export async function undoSkip(db: SupabaseClient, me: string, title: Pick<NewTitle, "tmdb_id" | "media_type">) {
  const { error } = await db
    .from("user_not_interested")
    .delete()
    .eq("user_id", me)
    .eq("tmdb_id", title.tmdb_id)
    .eq("media_type", title.media_type)
  if (error) throw error
}

/** Saves to the oldest wishlist. Some people have several, so the answer names the others too. */
export async function saveTitle(db: SupabaseClient, me: string, title: NewTitle): Promise<Omit<SaveResult, "noticeIds">> {
  const found = await db.from("lists").select("id, name").eq("user_id", me).eq("type", "wishlist").order("created_at").order("id")
  if (found.error) throw found.error
  let lists = found.data as ListRow[]
  if (lists.length === 0) {
    const made = await db
      .from("lists")
      .insert({ user_id: me, name: "My Wishlist", description: "Movies and shows I want to watch", type: "wishlist" })
      .select("id, name")
      .single()
    if (made.error) throw made.error
    lists = [made.data]
  }

  const existing = await db
    .from("list_items")
    .select("id, list_id")
    .in("list_id", lists.map((list) => list.id))
    .eq("tmdb_id", title.tmdb_id)
    .eq("media_type", title.media_type)
    .limit(1)
  if (existing.error) throw existing.error
  let item: { id: string; list_id: string } | undefined = existing.data[0]
  let created = false

  if (!item) {
    const added = await db.from("list_items").insert({ ...title, list_id: lists[0].id }).select("id, list_id").single()
    if (added.error?.code === DUPLICATE) return saveTitle(db, me, title) // Saved twice at once: use the first.
    if (added.error) throw added.error
    item = added.data as { id: string; list_id: string }
    created = true
  }

  const list = lists.find((candidate) => candidate.id === item.list_id)!
  return { itemId: item.id, created, list, otherLists: lists.filter((candidate) => candidate.id !== list.id) }
}

/** The database rules only let people change items in their own lists. */
export async function moveItem(db: SupabaseClient, me: string, itemId: string, listId: string) {
  const target = await db.from("lists").select("id").eq("id", listId).eq("user_id", me).eq("type", "wishlist").maybeSingle()
  if (target.error) throw target.error
  if (!target.data) return false
  const moved = await db.from("list_items").update({ list_id: listId }).eq("id", itemId).select("id")
  if (moved.error) throw moved.error
  return moved.data.length > 0
}

export async function undoSave(db: SupabaseClient, itemId: string) {
  const { error } = await db.from("list_items").delete().eq("id", itemId)
  if (error) throw error
}

/** Tells friends who recommended the title. Who they are is read here, never taken from the request. */
export async function notifyRecommenders(
  db: SupabaseClient,
  admin: SupabaseClient | null,
  me: string,
  title: NewTitle,
): Promise<string[]> {
  const friends = await acceptedFriendIds(db, me)
  if (friends.length === 0) return []
  const [recommended, profile] = await Promise.all([
    db
      .from("list_items")
      .select("list:lists!inner(user_id, type)")
      .eq("tmdb_id", title.tmdb_id)
      .eq("media_type", title.media_type)
      .eq("list.type", "recommendations")
      .in("list.user_id", friends),
    db.from("users").select("display_name, username").eq("id", me).single(),
  ])
  if (recommended.error) throw recommended.error
  const owners = [...new Set((recommended.data as unknown as { list: { user_id: string } }[]).map((row) => row.list.user_id))]
  if (owners.length === 0) return []

  const name = profile.data?.display_name || profile.data?.username || "A friend"
  const ids = owners.map(() => crypto.randomUUID())
  // No .select(): the rules hide other people's notifications, so reading one back fails the insert.
  const { error } = await (admin ?? db).from("notifications").insert(
    owners.map((owner, i) => ({
      id: ids[i],
      user_id: owner,
      type: "recommendation_added_to_wishlist",
      title: "Recommendation Added",
      message: `${name} added "${title.title}" to their wishlist from your recommendation`,
      from_user_id: me,
      data: { movieTitle: title.title },
    })),
  )
  if (error) throw error
  return ids
}
