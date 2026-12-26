import { type NextRequest, NextResponse } from "next/server"
import { fail, signedIn } from "@/lib/api"
import { createInvite, previewInvite } from "@/lib/invites/server"
import { CODE } from "@/lib/invites/types"
import { requireAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

/** Who sent a link. Open to everyone, because the person invited has no account yet. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code") ?? ""
  if (!CODE.test(code)) return fail(404, "No such invite")
  try {
    const preview = await previewInvite(requireAdminClient(), code)
    return preview ? NextResponse.json(preview) : fail(404, "No such invite")
  } catch (error) {
    console.error("Invite preview error:", error)
    return fail(500, "Something went wrong")
  }
}

export const POST = () =>
  signedIn("New invite", async (_db, me) => {
    const code = await createInvite(requireAdminClient(), me)
    return code ? NextResponse.json({ code }) : fail(429, "Too many invites today")
  })
