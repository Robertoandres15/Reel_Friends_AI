import type { NextRequest } from "next/server"
import { withBody } from "@/lib/api"
import { answerList } from "@/lib/lists/answer"
import { likeList } from "@/lib/lists/change"
import { like } from "@/lib/lists/schema"
import { createAdminClient } from "@/lib/supabase/admin"

export const PUT = (request: NextRequest) =>
  withBody("Like list", request, like, async (db, me, { listId, liked }) =>
    answerList(db, me, listId, await likeList(db, createAdminClient(), me, listId, liked)),
  )
