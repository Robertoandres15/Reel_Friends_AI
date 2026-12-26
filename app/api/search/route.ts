import { type NextRequest, NextResponse } from "next/server"
import { signedIn } from "@/lib/api"
import { readFilters } from "@/lib/search/filters"
import { browseTitles, searchTitles } from "@/lib/search/find"

const LAST_PAGE = 500 // TMDB refuses to go further.

/** /api/search?q=fern, or /api/search?genre=horror&sort=rated. Both take &page=2. */
export const GET = (request: NextRequest) =>
  signedIn("Search", async () => {
    const params = request.nextUrl.searchParams
    const page = Math.min(Math.max(Math.trunc(Number(params.get("page"))) || 1, 1), LAST_PAGE)
    const query = params.get("q")?.trim().slice(0, 100)
    return NextResponse.json(query ? await searchTitles(query, page) : await browseTitles(readFilters(params), page))
  })
