import { type NextRequest, NextResponse } from "next/server"
import { signedIn } from "@/lib/api"
import { cleanQuery, findPeople } from "@/lib/start/people"
import type { PeopleResponse } from "@/lib/start/types"

export const GET = (request: NextRequest) =>
  signedIn("Find people", async (db, me) => {
    const query = cleanQuery(request.nextUrl.searchParams.get("q") ?? "")
    const people = query.length < 2 ? [] : await findPeople(db, me, query)
    return NextResponse.json({ people } satisfies PeopleResponse)
  })
