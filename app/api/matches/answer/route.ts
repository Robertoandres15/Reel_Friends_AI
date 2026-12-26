import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { fail, withBody } from "@/lib/api"
import { answerMatch } from "@/lib/matches/change"
import { loadMatches } from "@/lib/matches/load"
import { loadNow } from "@/lib/now/load"
import { requireAdminClient } from "@/lib/supabase/admin"

const answer = z.object({ key: z.string().max(20), answer: z.enum(["yes", "no", "waiting"]) })

export const POST = (request: NextRequest) =>
  withBody("Match answer", request, answer, async (db, id, body) => {
    const { me, ...now } = await loadNow(db, id)
    if (!me) return fail(404, "No profile yet")
    const admin = requireAdminClient()
    // The group is worked out here from real saves and friendships, never taken from the request.
    const match = (await loadMatches(admin, { me, ...now })).find((candidate) => candidate.key === body.key)
    if (!match) return fail(404, "Not found")
    return NextResponse.json({ match: await answerMatch(admin, match, now.rows, body.answer) })
  })
