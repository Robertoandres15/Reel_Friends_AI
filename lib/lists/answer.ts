import { NextResponse } from "next/server"
import { type Db, fail } from "@/lib/api"
import { loadList } from "./load"

/** Every change answers with the whole list, so the screen never has to guess a count. */
export async function answerList(db: Db, me: string, listId: string, changed: boolean) {
  const list = changed ? await loadList(db, me, listId) : null
  return list ? NextResponse.json({ list }) : fail(404, "Not found")
}
