import type { SupabaseClient } from "@supabase/supabase-js"
import { acceptedFriendIds, must, toFriend, type UserRow } from "@/lib/now/load"
import type { MediaType } from "@/lib/now/types"
import type { TitleSocial } from "./types"

type ListRow = { id: string; user_id: string; name: string; type: string; is_public: boolean | null }
type ItemRow = { id: string; list_id: string; note: string | null }

export async function loadSocial(db: SupabaseClient, me: string, title: { tmdbId: number; mediaType: MediaType }): Promise<TitleSocial> {
  const friends = await acceptedFriendIds(db, me)
  const lists = must<ListRow[]>(
    await db.from("lists").select("id, user_id, name, type, is_public").in("user_id", [me, ...friends]).order("created_at").order("id"),
  )
  // Friends' private lists stay private, as in matches.
  const visible = lists.filter((list) => list.user_id === me || list.is_public !== false)
  const items = visible.length
    ? must<ItemRow[]>(
        await db
          .from("list_items")
          .select("id, list_id, note")
          .in("list_id", visible.map((list) => list.id))
          .eq("tmdb_id", title.tmdbId)
          .eq("media_type", title.mediaType),
      )
    : []
  const itemIn = new Map(items.map((item) => [item.list_id, item]))
  const holding = (type: string) => visible.filter((list) => list.type === type && itemIn.has(list.id))
  const theirs = (type: string) => holding(type).filter((list) => list.user_id !== me)

  const savers = [...new Set(theirs("wishlist").map((list) => list.user_id))]
  const notes = new Map<string, string | null>()
  for (const list of theirs("recommendations")) {
    notes.set(list.user_id, notes.get(list.user_id) || itemIn.get(list.id)!.note?.trim() || null)
  }
  const ids = [...new Set([...savers, ...notes.keys()])]
  const people = ids.length
    ? must<UserRow[]>(await db.from("users").select("id, username, display_name, avatar_url").in("id", ids)).map(toFriend)
    : []

  const mine = holding("recommendations").find((list) => list.user_id === me)
  const myItem = mine && itemIn.get(mine.id)!
  return {
    savedBy: people.filter((person) => savers.includes(person.id)),
    recommendedBy: people.filter((person) => notes.has(person.id)).map((person) => ({ ...person, note: notes.get(person.id)! })),
    wishlists: lists
      .filter((list) => list.user_id === me && list.type === "wishlist")
      .map((list) => ({ id: list.id, name: list.name, itemId: itemIn.get(list.id)?.id ?? null })),
    recommendation: myItem ? { itemId: myItem.id, note: myItem.note } : null,
  }
}
