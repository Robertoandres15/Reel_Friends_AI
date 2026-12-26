import type { NextRequest } from "next/server"
import { withBody } from "@/lib/api"
import { answerList } from "@/lib/lists/answer"
import { addComment, removeComment } from "@/lib/lists/change"
import { comment, commentRef } from "@/lib/lists/schema"
import { createAdminClient } from "@/lib/supabase/admin"

export const POST = (request: NextRequest) =>
  withBody("Comment", request, comment, async (db, me, { listId, text }) =>
    answerList(db, me, listId, await addComment(db, createAdminClient(), me, listId, text)),
  )

export const DELETE = (request: NextRequest) =>
  withBody("Delete comment", request, commentRef, async (db, me, { listId, commentId }) =>
    answerList(db, me, listId, await removeComment(db, createAdminClient(), me, listId, commentId)),
  )
