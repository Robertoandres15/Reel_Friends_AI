import type { SupabaseClient } from "@supabase/supabase-js"
import type { NewTitle } from "@/lib/now/decide"

const DUPLICATE = "23505"

const FIRST_LIST = {
  wishlist: { name: "My Wishlist", description: "Movies and shows I want to watch" },
  recommendations: { name: "My Recommendations", description: "Movies and shows I recommend to others" },
}
type ListType = keyof typeof FIRST_LIST

async function myLists(db: SupabaseClient, me: string, type: ListType): Promise<string[]> {
  const { data, error } = await db.from("lists").select("id").eq("user_id", me).eq("type", type).order("created_at").order("id")
  if (error) throw error
  return data.map((list) => list.id)
}

async function makeList(db: SupabaseClient, me: string, type: ListType, name?: string): Promise<string> {
  const first = FIRST_LIST[type]
  const { data, error } = await db
    .from("lists")
    .insert({ user_id: me, type, is_public: true, name: name ?? first.name, description: name ? null : first.description })
    .select("id")
    .single()
  if (error) throw error
  return data.id
}

/** Null when the list isn't one of my wishlists. `created` is false when the title was already there. */
export async function addToList(db: SupabaseClient, me: string, title: NewTitle, to: { listId?: string; newList?: string }) {
  const lists = to.newList ? [] : await myLists(db, me, "wishlist")
  if (to.listId && !lists.includes(to.listId)) return null
  const listId = to.listId ?? lists[0] ?? (await makeList(db, me, "wishlist", to.newList))
  const { error } = await db.from("list_items").insert({ ...title, list_id: listId }).select("id").single()
  if (error && error.code !== DUPLICATE) throw error
  return { created: !error }
}

/** Only from my own lists, whatever id is sent. */
export async function removeItem(db: SupabaseClient, me: string, itemId: string) {
  const lists = [...(await myLists(db, me, "wishlist")), ...(await myLists(db, me, "recommendations"))]
  const { error } = await db.from("list_items").delete().eq("id", itemId).in("list_id", lists)
  if (error) throw error
}

/** Recommends the title, or changes the note if I already do. */
export async function recommend(db: SupabaseClient, me: string, title: NewTitle, note: string | null) {
  const lists = await myLists(db, me, "recommendations")
  if (lists.length > 0) {
    const { data, error } = await db
      .from("list_items")
      .update({ note })
      .in("list_id", lists)
      .eq("tmdb_id", title.tmdb_id)
      .eq("media_type", title.media_type)
      .select("id")
    if (error) throw error
    if (data.length > 0) return
  }
  const listId = lists[0] ?? (await makeList(db, me, "recommendations"))
  const { error } = await db.from("list_items").insert({ ...title, note, list_id: listId }).select("id").single()
  if (error && error.code !== DUPLICATE) throw error
}
