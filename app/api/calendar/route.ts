import { type NextRequest } from "next/server"
import { z } from "zod"
import { fail } from "@/lib/api"
import { calendarFile } from "@/lib/calendar"
import { calendarEntry } from "@/lib/matches/night"
import { parseKey } from "@/lib/now/types"

export const dynamic = "force-dynamic"

const number = z.coerce.number().int().min(1).max(5000).optional()
const query = z.object({ id: z.string(), at: z.string().datetime(), season: number, episode: number })
const TWO_HOURS = 120

/**
 * A calendar file. Open without signing in, because the iPhone app hands the link to Safari, which has no session.
 * It holds only a public title and a time: never who, where or a note.
 */
export async function GET(request: NextRequest) {
  const asked = query.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  const title = asked.success && parseKey(asked.data.id)
  if (!asked.success || !title) return fail(400, "Invalid request")
  const { id, at, season, episode } = asked.data
  const entry = await calendarEntry(title.mediaType, title.tmdbId, season, episode)
  if (!entry) return fail(502, "Could not load the title")
  const name = [id, season, episode].filter(Boolean).join("-")
  return new Response(calendarFile({ id: name, title: entry.title, startsAt: new Date(at), minutes: entry.minutes ?? TWO_HOURS }), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="castd.ics"' },
  })
}
