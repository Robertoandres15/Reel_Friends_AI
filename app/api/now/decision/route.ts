import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { fail, withBody } from "@/lib/api"
import { moveItem, notifyRecommenders, saveTitle, skipTitle, undoSave, undoSkip } from "@/lib/now/decide"
import type { SaveResult } from "@/lib/now/types"
import { createAdminClient } from "@/lib/supabase/admin"
import { newTitle, titleRef } from "@/lib/title/schema"

const decide = z.discriminatedUnion("action", [
  z.object({ action: z.literal("skip"), title: titleRef }),
  z.object({ action: z.literal("save"), title: newTitle }),
])
const move = z.object({ itemId: z.string().uuid(), listId: z.string().uuid() })
const undo = z.discriminatedUnion("action", [
  z.object({ action: z.literal("skip"), title: titleRef }),
  z.object({ action: z.literal("save"), itemId: z.string().uuid(), noticeIds: z.array(z.string().uuid()).max(100) }),
])

export const POST = (request: NextRequest) =>
  withBody("Now decision", request, decide, async (db, me, body) => {
    if (body.action === "skip") {
      await skipTitle(db, me, body.title)
      return NextResponse.json({ ok: true })
    }
    const saved = await saveTitle(db, me, body.title)
    let noticeIds: string[] = []
    if (saved.created) {
      // The save already worked, so a failed notification must not report it as lost.
      noticeIds = await notifyRecommenders(db, createAdminClient(), me, body.title).catch((error) => {
        console.error("Recommender notification error:", error)
        return []
      })
    }
    return NextResponse.json({ ...saved, noticeIds } satisfies SaveResult)
  })

export const PATCH = (request: NextRequest) =>
  withBody("Now decision", request, move, async (db, me, { itemId, listId }) =>
    (await moveItem(db, me, itemId, listId))
      ? NextResponse.json({ ok: true })
      : fail(404, "Not found"),
  )

export const DELETE = (request: NextRequest) =>
  withBody("Now decision", request, undo, async (db, me, body) => {
    if (body.action === "skip") {
      await undoSkip(db, me, body.title)
      return NextResponse.json({ ok: true })
    }
    await undoSave(db, body.itemId)
    const admin = createAdminClient()
    if (admin && body.noticeIds.length) {
      // from_user_id keeps this to notifications the same person caused.
      const { error } = await admin.from("notifications").delete().in("id", body.noticeIds).eq("from_user_id", me)
      if (error) console.error("Notification undo error:", error)
    }
    return NextResponse.json({ ok: true })
  })
