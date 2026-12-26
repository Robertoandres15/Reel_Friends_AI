import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { fail, withBody } from "@/lib/api"
import { pickTime, suggestTime } from "@/lib/matches/change"
import { requireAdminClient } from "@/lib/supabase/admin"

const DAYS_AHEAD = 180
const suggest = z.object({ partyId: z.string().uuid(), startsAt: z.string().datetime() })
const pick = z.object({ partyId: z.string().uuid(), timeId: z.string().uuid(), picked: z.boolean() })

export const POST = (request: NextRequest) =>
  withBody("Suggest time", request, suggest, async (_db, me, { partyId, startsAt }) => {
    const ahead = Date.parse(startsAt) - Date.now()
    if (ahead <= 0 || ahead > DAYS_AHEAD * 86_400_000) return fail(400, "Pick a time in the future")
    const match = await suggestTime(requireAdminClient(), me, partyId, startsAt)
    if (match === "full") return fail(409, "Too many times")
    return match ? NextResponse.json({ match }) : fail(404, "Not found")
  })

export const PATCH = (request: NextRequest) =>
  withBody("Pick time", request, pick, async (_db, me, { partyId, timeId, picked }) => {
    const match = await pickTime(requireAdminClient(), me, partyId, timeId, picked)
    return match ? NextResponse.json({ match }) : fail(404, "Not found")
  })
