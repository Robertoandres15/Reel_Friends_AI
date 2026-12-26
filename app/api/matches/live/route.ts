import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { fail, signedIn } from "@/lib/api"
import { loadMatch } from "@/lib/matches/load"
import { requireAdminClient } from "@/lib/supabase/admin"

/** One group's answers and times, asked for every few seconds while people wait. */
export const GET = (request: NextRequest) =>
  signedIn("Live match", async (_db, me) => {
    const party = z.string().uuid().safeParse(request.nextUrl.searchParams.get("party"))
    const match = party.success ? await loadMatch(requireAdminClient(), me, party.data) : null
    return match ? NextResponse.json({ match }) : fail(404, "Not found")
  })
