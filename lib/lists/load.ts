import type { SupabaseClient } from "@supabase/supabase-js"
import { acceptedFriendIds, must, toFriend, type UserRow } from "@/lib/now/load"
import { type Friend, type MediaType, titleKey } from "@/lib/now/types"
import { blockedWith } from "@/lib/safety/server"
import { requireAdminClient } from "@/lib/supabase/admin"
import type { ListCard, ListInfo, ListItem, ListPage, ListType } from "./types"

const POSTERS = 12
const PAGE = 1000

type ListRow = { id: string; user_id: string; name: string; description: string | null; type: ListType; is_public: boolean | null }
type ItemRow = {
  id: string
  list_id: string
  tmdb_id: number
  media_type: MediaType
  title: string
  poster_path: string | null
  release_date: string | null
  note: string | null
  added_at: string | null
}
type SignalRow = { id: string; user_id: string; target_id: string; signal_type: "like" | "comment"; content: string | null; created_at: string }

const LIST = "id, user_id, name, description, type, is_public"

type Answer = PromiseLike<{ data: unknown; error: { message: string } | null }>

/** Reads past the 1,000 row limit, so every count is the real one. */
async function everyRow<T>(read: (from: number, to: number) => Answer): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const page = must(await read(from, from + PAGE - 1)) as T[]
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

/** Items (newest first), likes and comments (oldest first) for these lists. The only place they are counted. */
async function contents(db: SupabaseClient, me: string, listIds: string[]) {
  const [blocked, items, everySignal] = await Promise.all([
    blockedWith(requireAdminClient(), me),
    everyRow<ItemRow>((from, to) =>
      db
        .from("list_items")
        .select("id, list_id, tmdb_id, media_type, title, poster_path, release_date, note, added_at")
        .in("list_id", listIds)
        .order("id")
        .range(from, to),
    ),
    everyRow<SignalRow>((from, to) =>
      db
        .from("social_signals")
        .select("id, user_id, target_id, signal_type, content, created_at")
        .eq("target_type", "list")
        .in("target_id", listIds)
        .in("signal_type", ["like", "comment"])
        .order("id")
        .range(from, to),
    ),
  ])
  // Someone I blocked, or who blocked me, isn't shown or counted.
  const signals = everySignal.filter((signal) => !blocked.has(signal.user_id))
  items.sort((a, b) => (b.added_at ?? "").localeCompare(a.added_at ?? ""))
  signals.sort((a, b) => a.created_at.localeCompare(b.created_at))
  return (listId: string) => {
    const mine = signals.filter((signal) => signal.target_id === listId)
    return {
      items: items.filter((item) => item.list_id === listId),
      // A double tap can store two likes, so people are counted, not rows.
      likers: [...new Set(mine.filter((signal) => signal.signal_type === "like").map((signal) => signal.user_id))],
      comments: mine.filter((signal) => signal.signal_type === "comment" && signal.content?.trim()),
    }
  }
}

async function readPeople(db: SupabaseClient, ids: string[]): Promise<Map<string, Friend>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = must<UserRow[]>(await db.from("users").select("id, username, display_name, avatar_url").in("id", unique))
  return new Map(rows.map((row) => [row.id, toFriend(row)]))
}

const info = (row: ListRow): ListInfo => ({ id: row.id, name: row.name, type: row.type, isPublic: row.is_public !== false })

const toItem = (row: ItemRow): ListItem => ({
  key: titleKey(row.media_type, row.tmdb_id),
  tmdbId: row.tmdb_id,
  mediaType: row.media_type,
  title: row.title,
  posterPath: row.poster_path,
  releaseDate: row.release_date,
  itemId: row.id,
  note: row.note?.trim() || null,
  addedAt: row.added_at ?? "",
})

/** My wishlists, oldest first, then the lists I recommend from. */
export async function loadLists(db: SupabaseClient, me: string): Promise<ListCard[]> {
  const rows = must<ListRow[]>(await db.from("lists").select(LIST).eq("user_id", me).order("created_at").order("id"))
  if (rows.length === 0) return []
  const inside = await contents(db, me, rows.map((row) => row.id))
  const full = rows.map((row) => ({ row, ...inside(row.id) }))
  const people = await readPeople(db, full.flatMap(({ comments }) => comments.slice(-1).map((comment) => comment.user_id)))
  const cards = full.map(({ row, items, likers, comments }): ListCard => {
    const last = comments[comments.length - 1]
    const person = last && people.get(last.user_id)
    return {
      ...info(row),
      count: items.length,
      titles: items.slice(0, POSTERS).map(toItem),
      likes: likers.length,
      comments: comments.length,
      latest: person ? { person, text: last.content!.trim() } : null,
    }
  })
  return [...cards.filter((card) => card.type === "wishlist"), ...cards.filter((card) => card.type !== "wishlist")]
}

/** The list, if I may open it: mine, or anyone's public one unless one of us blocked the other. */
export async function openableList(db: SupabaseClient, me: string, listId: string): Promise<ListRow | null> {
  const [row] = must<ListRow[]>(await db.from("lists").select(LIST).eq("id", listId))
  // Private lists are for their owner only.
  if (!row || row.user_id === me) return row ?? null
  if (row.is_public === false) return null
  return (await blockedWith(requireAdminClient(), me)).has(row.user_id) ? null : row
}

export async function loadList(db: SupabaseClient, me: string, listId: string): Promise<ListPage | null> {
  const row = await openableList(db, me, listId)
  if (!row) return null
  const mine = row.user_id === me
  const [inside, friendIds] = await Promise.all([contents(db, me, [listId]), mine ? acceptedFriendIds(db, me) : []])
  const { items, likers, comments } = inside(listId)
  const people = await readPeople(db, [row.user_id, ...likers, ...comments.map((comment) => comment.user_id), ...friendIds])
  const known = (ids: string[]) => ids.flatMap((id) => people.get(id) ?? [])
  const [owner] = known([row.user_id])
  if (!owner) return null
  return {
    ...info(row),
    description: row.description?.trim() || null,
    owner,
    mine,
    items: items.map(toItem),
    liked: likers.includes(me),
    likedBy: known(likers),
    comments: comments.flatMap((comment) => {
      const person = people.get(comment.user_id)
      return person ? [{ id: comment.id, person, text: comment.content!.trim(), at: comment.created_at, mine: comment.user_id === me, canDelete: mine || comment.user_id === me }] : []
    }),
    friends: known(friendIds).sort((a, b) => a.name.localeCompare(b.name)),
  }
}
