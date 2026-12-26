import { NextResponse } from "next/server"
import { loadMatches, shownMatches } from "@/lib/matches/load"
import { loadNow } from "@/lib/now/load"
import { choosePicks, findRecommendations } from "@/lib/now/queue"
import { type NowResponse, titleKey } from "@/lib/now/types"
import { requireAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { suggestionsFor, titleDetails } from "@/lib/titles"

const SEEDS = 4
const READY = 3

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const { me, friends, rows, hidden } = await loadNow(supabase, user.id)
    if (!me) return NextResponse.json({ error: "No profile yet" }, { status: 404 })

    const input = { me: user.id, friends, rows, hidden }
    // Recommendations still work if votes can't be read.
    const matchesReady = Promise.resolve()
      .then(() => loadMatches(requireAdminClient(), { ...input, me }))
      .then(shownMatches)
      .catch((error) => {
        console.error("Now matches error:", error)
        return []
      })
    const recommended = findRecommendations(input)

    const mine = rows.filter((row) => row.list.user_id === user.id)
    const seeds = mine
      .filter((row) => row.list.type === "wishlist")
      .sort((a, b) => (b.added_at ?? "").localeCompare(a.added_at ?? ""))
      .slice(0, SEEDS)
    const answers = await Promise.allSettled(
      seeds.map(async (seed) => ({ because: seed.title, suggestions: await suggestionsFor(seed.media_type, seed.tmdb_id) })),
    )
    const failed = answers.filter((answer) => answer.status === "rejected")
    if (failed.length) console.error("Picks failed:", String(failed[0].reason?.message))

    const taken = new Set([
      ...hidden,
      ...mine.map((row) => titleKey(row.media_type, row.tmdb_id)),
      ...recommended.map((item) => item.key),
    ])
    const picks = choosePicks(answers.flatMap((answer) => (answer.status === "fulfilled" ? answer.value : [])), taken)

    const matches = await matchesReady
    const items = [...recommended, ...picks]
    const deck = [...matches.filter((match) => match.stage === "ask"), ...items]
    const details = await Promise.all(
      deck.slice(0, READY).map(async (item) => [item.key, await titleDetails(item.mediaType, item.tmdbId, item.posterPath)] as const),
    )

    const body: NowResponse = {
      me,
      matches,
      items,
      details: Object.fromEntries(details),
      friendCount: friends.length,
      picksFailed: seeds.length > 0 && failed.length === seeds.length,
    }
    return NextResponse.json(body)
  } catch (error) {
    console.error("Now queue error:", error)
    return NextResponse.json({ error: "Could not load the queue" }, { status: 500 })
  }
}
