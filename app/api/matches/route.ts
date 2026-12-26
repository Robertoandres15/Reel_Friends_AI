import { NextResponse } from "next/server"
import { fail, signedIn } from "@/lib/api"
import { loadBefore } from "@/lib/matches/before"
import { loadMatches, shownMatches } from "@/lib/matches/load"
import type { MatchesResponse } from "@/lib/matches/types"
import { loadNow } from "@/lib/now/load"
import { requireAdminClient } from "@/lib/supabase/admin"
import { titleDetails } from "@/lib/titles"

const READY = 3

export const GET = () =>
  signedIn("Matches", async (db, id) => {
    const { me, ...now } = await loadNow(db, id)
    if (!me) return fail(404, "No profile yet")
    const matches = shownMatches(await loadMatches(requireAdminClient(), { me, ...now }))
    const details = await Promise.all(
      matches.slice(0, READY).map(async (match) => [match.key, await titleDetails(match.mediaType, match.tmdbId, match.posterPath)] as const),
    )
    return NextResponse.json({
      me, matches, details: Object.fromEntries(details), friendCount: now.friends.length,
      before: matches.length ? null : await loadBefore(db, { me, ...now }),
    } satisfies MatchesResponse)
  })
