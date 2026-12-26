import { type NextRequest, NextResponse } from "next/server"
import { fail } from "@/lib/api"
import { parseKey } from "@/lib/now/types"
import { createClient } from "@/lib/supabase/server"
import { loadSocial } from "@/lib/title/load"
import type { TitlePage } from "@/lib/title/types"
import { titleInfo } from "@/lib/titles"

/** /api/title?key=movie-550. Works signed out too, because shared links are public. */
export async function GET(request: NextRequest) {
  const key = parseKey(request.nextUrl.searchParams.get("key") ?? "")
  if (!key) return fail(404, "Not found")
  try {
    const db = await createClient()
    const {
      data: { user },
    } = await db.auth.getUser()
    const [title, social] = await Promise.all([titleInfo(key.mediaType, key.tmdbId), user ? loadSocial(db, user.id, key) : null])
    return title ? NextResponse.json({ title, social } satisfies TitlePage) : fail(404, "Not found")
  } catch (error) {
    console.error("Title page error:", error)
    return fail(500, "Something went wrong")
  }
}
