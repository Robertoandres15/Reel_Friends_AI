import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { fail, signedIn, withBody } from "@/lib/api"
import { changeNight, groupById, loadGroup, loadNight, planNight } from "@/lib/matches/night"
import { DETAIL_MAX } from "@/lib/matches/types"
import { requireAdminClient } from "@/lib/supabase/admin"

const DAYS_AHEAD = 180
const partyId = z.string().uuid()
const short = z.string().trim().min(1).max(DETAIL_MAX)
const plan = z.object({ partyId, startsAt: z.string().datetime().nullable() })
const change = z.object({
  partyId,
  where: z.union([z.object({ hostId: z.string().uuid() }), z.object({ place: short })]).optional(),
  service: short.optional(),
  note: z.string().trim().max(DETAIL_MAX).optional(),
})

export const GET = (request: NextRequest) =>
  signedIn("Night", async (_db, me) => {
    const admin = requireAdminClient()
    const match = await loadGroup(admin, me, request.nextUrl.searchParams.get("id") ?? "")
    return match ? NextResponse.json(await loadNight(admin, match)) : fail(404, "Not found")
  })

export const POST = (request: NextRequest) =>
  withBody("Plan night", request, plan, async (_db, me, { partyId, startsAt }) => {
    if (startsAt) {
      const ahead = Date.parse(startsAt) - Date.now()
      if (ahead <= 0 || ahead > DAYS_AHEAD * 86_400_000) return fail(400, "Pick a time in the future")
    }
    const admin = requireAdminClient()
    const match = await groupById(admin, me, partyId)
    if (!match) return fail(404, "Not found")
    await planNight(admin, match, startsAt && new Date(startsAt).toISOString())
    return NextResponse.json({ ok: true })
  })

export const PATCH = (request: NextRequest) =>
  withBody("Change night", request, change, async (_db, me, { partyId, ...changes }) => {
    const admin = requireAdminClient()
    const match = await groupById(admin, me, partyId)
    if (!match || !(await changeNight(admin, match, changes))) return fail(404, "Not found")
    return NextResponse.json(await loadNight(admin, match))
  })
