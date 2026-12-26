import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { deleteAccount, passwordIsRight } from "@/lib/account/delete"
import { fail, withBody } from "@/lib/api"
import { requireAdminClient } from "@/lib/supabase/admin"

const body = z.object({ password: z.string().min(1).max(200) })

/** Deletes the account of whoever is signed in, for good. */
export const POST = (request: NextRequest) =>
  withBody("Delete account", request, body, async (db, me, { password }) => {
    const admin = requireAdminClient()
    const { data } = await db.auth.getUser()
    if (data.user?.id !== me || !data.user.email) throw new Error("No email to check the password against")
    if (!(await passwordIsRight(data.user.email, password))) return fail(403, "Wrong password")
    await deleteAccount(admin, me)
    return NextResponse.json({ ok: true })
  })
