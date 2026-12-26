import { NextResponse } from "next/server"
import type { MeResponse } from "@/lib/account/types"
import { fail, signedIn } from "@/lib/api"
import { countMatches } from "@/lib/matches/count"
import { loadNow } from "@/lib/now/load"

const counted = ({ count, error }: { count: number | null; error: { message: string } | null }) => {
  if (error) throw new Error(error.message)
  return count ?? 0
}

export const GET = () =>
  signedIn("Me", async (db, id) => {
    const [now, unread, requests] = await Promise.all([
      loadNow(db, id),
      db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", id).eq("read", false).then(counted),
      db.from("friends").select("id", { count: "exact", head: true }).eq("friend_id", id).eq("status", "pending").then(counted),
    ])
    const { me } = now
    if (!me) return fail(404, "No profile yet")
    return NextResponse.json({ me, matches: await countMatches({ ...now, me }), unread, requests } satisfies MeResponse)
  })
