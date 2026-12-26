import type { NextRequest } from "next/server"
import { withBody } from "@/lib/api"
import { answerList } from "@/lib/lists/answer"
import { restoreItem } from "@/lib/lists/change"
import { itemRef, oldItem } from "@/lib/lists/schema"
import { removeItem } from "@/lib/title/change"

export const DELETE = (request: NextRequest) =>
  withBody("Remove from list", request, itemRef, async (db, me, { listId, itemId }) => {
    await removeItem(db, me, itemId)
    return answerList(db, me, listId, true)
  })

/** Undo for the above. */
export const POST = (request: NextRequest) =>
  withBody("Restore to list", request, oldItem, async (db, me, { listId, title, note, addedAt }) =>
    answerList(db, me, listId, await restoreItem(db, me, listId, { ...title, note, added_at: addedAt })),
  )
