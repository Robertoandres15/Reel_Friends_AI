import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { fail, withBody } from "@/lib/api"
import { report } from "@/lib/safety/server"
import { type Reason, REASONS } from "@/lib/safety/types"
import { requireAdminClient } from "@/lib/supabase/admin"

const body = z.object({
  kind: z.enum(["person", "comment", "list"]),
  id: z.string().uuid(),
  reason: z.enum(Object.keys(REASONS) as [Reason, ...Reason[]]),
})

export const POST = (request: NextRequest) =>
  withBody("Report", request, body, async (_db, me, { reason, ...subject }) => {
    const outcome = await report(requireAdminClient(), me, subject, reason)
    if (outcome === "too many") return fail(429, "Too many reports today")
    return outcome === "sent" ? NextResponse.json({ ok: true }) : fail(404, "Not found")
  })
