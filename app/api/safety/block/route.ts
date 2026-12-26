import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { fail, signedIn, withBody } from "@/lib/api"
import { block, loadBlocked, unblock } from "@/lib/safety/server"
import type { BlockedResponse } from "@/lib/safety/types"
import { requireAdminClient } from "@/lib/supabase/admin"

const body = z.object({ person: z.string().uuid() })

export const GET = () =>
  signedIn("Blocked people", async (_db, me) => NextResponse.json({ people: await loadBlocked(requireAdminClient(), me) } satisfies BlockedResponse))

export const POST = (request: NextRequest) =>
  withBody("Block", request, body, async (_db, me, { person }) =>
    (await block(requireAdminClient(), me, person)) ? NextResponse.json({ ok: true }) : fail(404, "Not found"),
  )

export const DELETE = (request: NextRequest) =>
  withBody("Unblock", request, body, async (_db, me, { person }) => {
    await unblock(requireAdminClient(), me, person)
    return NextResponse.json({ ok: true })
  })
