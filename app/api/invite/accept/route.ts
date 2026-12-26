import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { fail, withBody } from "@/lib/api"
import { acceptInvite } from "@/lib/invites/server"
import { CODE } from "@/lib/invites/types"
import { requireAdminClient } from "@/lib/supabase/admin"

const body = z.object({ code: z.string().regex(CODE) })

export const POST = (request: NextRequest) =>
  withBody("Accept invite", request, body, async (_db, me, { code }) => {
    const answer = await acceptInvite(requireAdminClient(), me, code)
    return answer ? NextResponse.json(answer) : fail(404, "No such invite")
  })
