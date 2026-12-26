import { type NextRequest, NextResponse } from "next/server"
import { fail, withBody } from "@/lib/api"
import { shareList } from "@/lib/lists/change"
import { share } from "@/lib/lists/schema"
import { createAdminClient } from "@/lib/supabase/admin"

export const POST = (request: NextRequest) =>
  withBody("Share list", request, share, async (db, me, { listId, people }) =>
    (await shareList(db, createAdminClient(), me, listId, people)) ? NextResponse.json({ ok: true }) : fail(404, "Not found"),
  )
