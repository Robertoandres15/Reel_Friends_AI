import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withBody } from "@/lib/api"
import { recommend } from "@/lib/title/change"
import { loadSocial } from "@/lib/title/load"
import { newTitle } from "@/lib/title/schema"
import { NOTE_MAX } from "@/lib/title/types"

const body = z.object({ title: newTitle, note: z.string().trim().max(NOTE_MAX) })

/** Recommends a title, or changes the note. To stop, delete the item through /api/title/list. */
export const PUT = (request: NextRequest) =>
  withBody("Recommend", request, body, async (db, me, { title, note }) => {
    await recommend(db, me, title, note || null)
    return NextResponse.json({ social: await loadSocial(db, me, { tmdbId: title.tmdb_id, mediaType: title.media_type }) })
  })
