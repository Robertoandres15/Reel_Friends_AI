import { type NextRequest, NextResponse } from "next/server"
import type { z } from "zod"
import { createClient } from "@/lib/supabase/server"

export type Db = Awaited<ReturnType<typeof createClient>>

export const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

/** Checks sign-in, then runs. Errors are logged here and never shown to people. */
export async function signedIn(name: string, run: (db: Db, me: string) => Promise<Response>) {
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return fail(401, "Unauthorized")
  try {
    return await run(db, user.id)
  } catch (error) {
    console.error(`${name} error:`, error)
    return fail(500, "Something went wrong")
  }
}

/** The same, for requests with a body that must fit `schema`. */
export const withBody = <T>(name: string, request: NextRequest, schema: z.ZodType<T>, run: (db: Db, me: string, body: T) => Promise<Response>) =>
  signedIn(name, async (db, me) => {
    const body = schema.safeParse(await request.json().catch(() => null))
    return body.success ? run(db, me, body.data) : fail(400, "Invalid request")
  })
