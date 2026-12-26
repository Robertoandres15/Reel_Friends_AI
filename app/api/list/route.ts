import { type NextRequest, NextResponse } from "next/server"
import { fail, signedIn, withBody } from "@/lib/api"
import { answerList } from "@/lib/lists/answer"
import { changeList, createList, deleteList } from "@/lib/lists/change"
import { loadList, loadLists } from "@/lib/lists/load"
import { listChange, listRef, newList } from "@/lib/lists/schema"
import type { ListsResponse } from "@/lib/lists/types"
import { countMatches } from "@/lib/matches/count"
import { loadNow } from "@/lib/now/load"
import { createAdminClient } from "@/lib/supabase/admin"

/** One list with ?id=, or all of mine. */
export const GET = (request: NextRequest) =>
  signedIn("Lists", async (db, id) => {
    const listId = request.nextUrl.searchParams.get("id")
    if (listId !== null) {
      const ref = listRef.safeParse({ listId })
      const list = ref.success ? await loadList(db, id, listId) : null
      return list ? NextResponse.json({ list }) : fail(404, "Not found")
    }
    const [lists, now] = await Promise.all([loadLists(db, id), loadNow(db, id)])
    const { me } = now
    if (!me) return fail(404, "No profile yet")
    const matches = await countMatches({ ...now, me })
    return NextResponse.json({ me, matches, lists } satisfies ListsResponse)
  })

export const POST = (request: NextRequest) =>
  withBody("Create list", request, newList, async (db, me, list) => NextResponse.json({ id: await createList(db, me, list) }))

export const PATCH = (request: NextRequest) =>
  withBody("Change list", request, listChange, async (db, me, { listId, ...change }) =>
    answerList(db, me, listId, await changeList(db, me, listId, change)),
  )

export const DELETE = (request: NextRequest) =>
  withBody("Delete list", request, listRef, async (db, me, { listId }) =>
    (await deleteList(db, createAdminClient(), me, listId)) ? NextResponse.json({ ok: true }) : fail(404, "Not found"),
  )
