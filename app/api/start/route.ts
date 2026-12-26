import { type NextRequest, NextResponse } from "next/server"
import { fail, signedIn } from "@/lib/api"
import { FIRST_SAVES } from "@/lib/config"
import { loadNow, must, toFriend, type UserRow } from "@/lib/now/load"
import { popularTitles, savedTitles } from "@/lib/start/load"
import type { StartResponse } from "@/lib/start/types"
import { titleDetails } from "@/lib/titles"

const READY = 3

export const GET = (request: NextRequest) =>
  signedIn("Day one", async (db, id) => {
    const from = Math.min(Math.max(Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10) || 1, 1), 20)
    const [{ me, friends, rows, hidden }, asked] = await Promise.all([
      loadNow(db, id),
      db
        .from("friends")
        .select("id, person:users!friends_user_id_fkey(id, username, display_name, avatar_url)")
        .eq("friend_id", id)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .then((answer) => must(answer) as unknown as { id: string; person: UserRow | null }[]),
    ])
    if (!me) return fail(404, "No profile yet")
    const saved = savedTitles(rows, id)
    const { items, page, more } =
      saved.length >= FIRST_SAVES
        ? { items: [], page: from, more: false }
        : await popularTitles(new Set([...hidden, ...saved.map((title) => title.key)]), from)
    const details = await Promise.all(
      items.slice(0, READY).map(async (item) => [item.key, await titleDetails(item.mediaType, item.tmdbId, item.posterPath)] as const),
    )
    return NextResponse.json({
      me, saved, friends, items, page, more,
      requests: asked.flatMap(({ id, person }) => (person ? [{ id, person: toFriend(person) }] : [])),
      details: Object.fromEntries(details),
    } satisfies StartResponse)
  })
