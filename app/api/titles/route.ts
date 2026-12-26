import { type NextRequest, NextResponse } from "next/server"
import { parseKey } from "@/lib/now/types"
import { createClient } from "@/lib/supabase/server"
import { titleDetails } from "@/lib/titles"

const MAX = 6

/** Artwork and facts for upcoming titles: /api/titles?keys=movie-550,tv-1396 */
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const keys = (request.nextUrl.searchParams.get("keys") ?? "").split(",").slice(0, MAX)
  const found = await Promise.all(
    keys.map(async (key) => {
      const title = parseKey(key)
      return title ? [[key, await titleDetails(title.mediaType, title.tmdbId)] as const] : []
    }),
  )
  return NextResponse.json({ details: Object.fromEntries(found.flat()) })
}
