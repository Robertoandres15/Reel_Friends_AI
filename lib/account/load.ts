import type { SupabaseClient } from "@supabase/supabase-js"
import { AnswerError, SignedOutError } from "@/components/now/api"
import { countFriends } from "@/lib/friends"
import { titleKey, type Title } from "@/lib/now/types"

/** Only what the screens show. Never phone, zip or payment details. */
const PERSON = "id, username, display_name, bio, avatar_url"
export type PersonRow = { id: string; username: string | null; display_name: string | null; bio: string | null; avatar_url: string | null }

type ItemRow = { id: string; tmdb_id: number; media_type: "movie" | "tv"; title: string; poster_path: string | null; overview: string | null; release_date: string | null; rating: number | null; note: string | null }
export type PublicList = { id: string; name: string; type: string; description: string | null; items: (Title & { itemId: string; overview: string | null; rating: number | null; note: string | null })[] }

function must<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error || data === null) throw new Error(error?.message ?? "No data")
  return data
}

async function publicLists(db: SupabaseClient, owner: string): Promise<PublicList[]> {
  const rows = must(
    await db
      .from("lists")
      .select("id, name, type, description, list_items(id, tmdb_id, media_type, title, poster_path, overview, release_date, rating, note, added_at)")
      .eq("user_id", owner)
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .order("added_at", { referencedTable: "list_items", ascending: false }),
  )
  return rows.map(({ list_items, ...list }) => ({
    ...list,
    items: (list_items as ItemRow[]).map((item) => ({
      key: titleKey(item.media_type, item.tmdb_id),
      tmdbId: item.tmdb_id,
      mediaType: item.media_type,
      title: item.title,
      posterPath: item.poster_path,
      releaseDate: item.release_date,
      itemId: item.id,
      overview: item.overview,
      rating: item.rating,
      note: item.note,
    })),
  }))
}

/** Null when I still have to choose a username. */
export async function loadProfile(db: SupabaseClient) {
  const {
    data: { session },
  } = await db.auth.getSession()
  if (!session) throw new SignedOutError()
  const id = session.user.id
  const { data: person, error } = await db.from("users").select(PERSON).eq("id", id).maybeSingle<PersonRow>()
  if (error) throw error
  if (!person?.username) return null
  if (person.id !== id) throw new Error("The database answered with someone else's profile")
  const [friends, lists, all] = await Promise.all([
    countFriends(db, id),
    publicLists(db, id),
    db.from("lists").select("id").eq("user_id", id).then(must<{ id: string }[]>),
  ])
  return { person, friends, lists, listCount: all.length }
}

/** Only friends can open each other's profile. */
export async function loadFriend(db: SupabaseClient, friend: string) {
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) throw new SignedOutError()
  const missing = () => new AnswerError("Not a friend", 404)
  if (!/^[0-9a-f-]{36}$/i.test(friend)) throw missing()
  const [person, link] = await Promise.all([
    db.from("users").select(PERSON).eq("id", friend).maybeSingle<PersonRow>(),
    db
      .from("friends")
      .select("id")
      .or(`and(user_id.eq.${user.id},friend_id.eq.${friend}),and(user_id.eq.${friend},friend_id.eq.${user.id})`)
      .eq("status", "accepted")
      .limit(1),
  ])
  if (person.error || link.error) throw person.error ?? link.error
  if (!person.data || link.data.length === 0) throw missing()
  return { person: person.data, lists: await publicLists(db, friend) }
}
