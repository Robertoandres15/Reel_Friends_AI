import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { fail, withBody } from "@/lib/api"
import { notifyRecommenders } from "@/lib/now/decide"
import { createAdminClient } from "@/lib/supabase/admin"
import { addToList, removeItem } from "@/lib/title/change"
import { loadSocial } from "@/lib/title/load"
import { newTitle, titleRef } from "@/lib/title/schema"
import { LIST_NAME_MAX } from "@/lib/title/types"

const add = z.object({ title: newTitle, listId: z.string().uuid().optional(), newList: z.string().trim().min(1).max(LIST_NAME_MAX).optional() })
const remove = z.object({ title: titleRef, itemId: z.string().uuid() })

const refOf = (title: z.infer<typeof titleRef>) => ({ tmdbId: title.tmdb_id, mediaType: title.media_type })

/** Without a list, saves to the oldest wishlist. */
export const POST = (request: NextRequest) =>
  withBody("Add to list", request, add, async (db, me, { title, ...to }) => {
    const added = await addToList(db, me, title, to)
    if (!added) return fail(404, "Not found")
    if (added.created) {
      // The save already worked, so a failed notification must not report it as lost.
      await notifyRecommenders(db, createAdminClient(), me, title).catch((error) => console.error("Recommender notification error:", error))
    }
    return NextResponse.json({ social: await loadSocial(db, me, refOf(title)) })
  })

export const DELETE = (request: NextRequest) =>
  withBody("Remove from list", request, remove, async (db, me, { title, itemId }) => {
    await removeItem(db, me, itemId)
    return NextResponse.json({ social: await loadSocial(db, me, refOf(title)) })
  })
