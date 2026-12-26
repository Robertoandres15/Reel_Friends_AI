import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { fail, signedIn, withBody } from "@/lib/api"
import { chooseService, groupById, loadGroup, loadPlans, servicesFor } from "@/lib/matches/night"
import { jumpTo, loadSeries, markWatched, undoWatched } from "@/lib/matches/series"
import type { SeriesPage } from "@/lib/matches/types"
import { requireAdminClient } from "@/lib/supabase/admin"
import { homeDetails } from "@/lib/titles"

const episode = z.object({ partyId: z.string().uuid(), season: z.number().int().min(1).max(200), episode: z.number().int().min(1).max(5000) })
const undo = episode.extend({ stamp: z.string().datetime() })

export const GET = (request: NextRequest) =>
  signedIn("Series", async (_db, me) => {
    const admin = requireAdminClient()
    const match = await loadGroup(admin, me, request.nextUrl.searchParams.get("id") ?? "")
    if (match?.mediaType !== "tv") return fail(404, "Not found")
    const [home, plans, series] = await Promise.all([
      homeDetails("tv", match.tmdbId, match.posterPath),
      loadPlans(admin, match),
      loadSeries(admin, match),
    ])
    const service = chooseService(servicesFor(home.providers, plans.plans), plans.chosen, plans.hostId)
    return NextResponse.json({ match, art: home.art, service: service?.name ?? null, series } satisfies SeriesPage)
  })

/** "We watched it" */
export const POST = (request: NextRequest) =>
  withBody("Watched", request, episode, async (_db, me, { partyId, ...at }) => {
    const admin = requireAdminClient()
    const match = await groupById(admin, me, partyId)
    if (match?.mediaType !== "tv") return fail(404, "Not found")
    const stamp = await markWatched(admin, match, at)
    return NextResponse.json({ stamp, series: await loadSeries(admin, match) })
  })

export const DELETE = (request: NextRequest) =>
  withBody("Undo watched", request, undo, async (_db, me, { partyId, stamp, ...at }) => {
    const admin = requireAdminClient()
    const match = await groupById(admin, me, partyId)
    if (match?.mediaType !== "tv") return fail(404, "Not found")
    await undoWatched(admin, match, at, stamp)
    return NextResponse.json({ series: await loadSeries(admin, match) })
  })

/** Another episode comes next. */
export const PUT = (request: NextRequest) =>
  withBody("Jump to episode", request, episode, async (_db, me, { partyId, ...at }) => {
    const admin = requireAdminClient()
    const match = await groupById(admin, me, partyId)
    if (match?.mediaType !== "tv" || !(await jumpTo(admin, match, at))) return fail(404, "Not found")
    return NextResponse.json({ series: await loadSeries(admin, match) })
  })
