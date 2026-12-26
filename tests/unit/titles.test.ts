// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import type { NewTitle } from "@/lib/now/decide"
import { describeFilters, discoverParams, readFilters } from "@/lib/search/filters"
import { browseTitles, pickPerson, searchTitles } from "@/lib/search/find"
import { addToList, recommend, removeItem } from "@/lib/title/change"
import { loadSocial } from "@/lib/title/load"
import { longFacts, providersOf, readWideShade, textlessBackdrop, titleInfo } from "@/lib/titles"
import sharp from "sharp"
import { testDb } from "./test-db"

vi.mock("next/cache", () => ({ unstable_cache: (run: unknown) => run }))

/** Stands in for TMDB. Paths not listed answer 404. */
function fakeTmdb(answers: Record<string, unknown>) {
  const asked: URL[] = []
  vi.stubEnv("TMDB_API_KEY", "test")
  vi.stubGlobal("fetch", async (input: URL | string) => {
    const url = new URL(input)
    asked.push(url)
    const body = answers[url.pathname.replace("/3", "")]
    if (body instanceof Error) throw body
    return new Response(JSON.stringify(body ?? {}), { status: body ? 200 : 404 })
  })
  return asked
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

const page = (results: unknown[], total_pages = 1) => ({ page: 1, total_pages, results })
const film = (id: number, title: string, more = {}) => ({ id, title, poster_path: `/p${id}.jpg`, release_date: "2026-01-10", ...more })

describe("search", () => {
  it("finds movies, series and the person meant, and leaves the rest out", async () => {
    const asked = fakeTmdb({
      "/search/multi": page([
        { ...film(1, "Fern"), media_type: "movie" },
        { id: 2, name: "Fernwood", poster_path: null, first_air_date: "", media_type: "tv" },
        { id: 3, name: "Fern Someone", media_type: "person" },
        { ...film(4, "Not for kids", { adult: true }), media_type: "movie" },
      ], 3),
      "/search/person": page([{ id: 9, name: "Christopher Nolan", known_for_department: "Directing", popularity: 20 }]),
      "/person/9/combined_credits": {
        crew: [
          { ...film(7, "Small"), media_type: "movie", job: "Director", popularity: 1 },
          { ...film(8, "Big"), media_type: "movie", job: "Director", popularity: 9 },
          { ...film(8, "Big"), media_type: "movie", job: "Writer", popularity: 9 },
        ],
      },
    })
    const found = await searchTitles("Chris Nolan", 1)
    expect(found.titles.map((title) => [title.key, title.releaseDate])).toEqual([["movie-1", "2026-01-10"], ["tv-2", null]])
    expect(found.people).toMatchObject([{ heading: "Directed by Christopher Nolan", titles: [{ title: "Big" }, { title: "Small" }] }])
    expect(found.more).toBe(true)
    expect(asked.find((url) => url.pathname.endsWith("/search/person"))!.searchParams.get("query")).toBe("christopher nolan")
  })

  it("still shows titles when the person part fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    fakeTmdb({ "/search/multi": page([{ ...film(1, "Fern"), media_type: "movie" }]) })
    expect(await searchTitles("fern", 1)).toMatchObject({ titles: [{ title: "Fern" }], people: [] })
  })

  it("only names a person when every word fits", () => {
    const people = [{ id: 1, name: "Penélope Cruz", popularity: 5 }, { id: 2, name: "Tom Cruise", popularity: 50 }]
    expect(pickPerson("penelope cru", people)?.id).toBe(1)
    expect(pickPerson("cruise control", people)).toBeUndefined()
  })
})

describe("browsing", () => {
  const now = new Date("2026-02-01T12:00:00Z")

  it("ignores unknown filters", () => {
    expect(readFilters(new URLSearchParams("genre=horror&sort=evil&year=20266&type=tv&service=8"))).toEqual({ genre: "horror", type: "tv", service: "8" })
    expect(describeFilters({ sort: "popular" })).toBe("Popular now")
    expect(describeFilters({ type: "movie", genre: "scifi", service: "8" })).toBe("Movies, Sci-fi, Netflix")
  })

  it("asks TMDB for the right thing", () => {
    expect(discoverParams("movie", { when: "theaters" }, 1, now)).toMatchObject({ with_release_type: "2|3", "release_date.gte": "2025-12-18", "release_date.lte": "2026-02-01" })
    expect(discoverParams("tv", { when: "theaters" }, 1, now)).toBeNull()
    expect(discoverParams("tv", { genre: "horror" }, 1, now)).toBeNull()
    expect(discoverParams("tv", { genre: "scifi", year: "2024" }, 2, now)).toMatchObject({ with_genres: "10765", first_air_date_year: "2024", page: "2" })
    expect(discoverParams("movie", { sort: "newest" }, 1, now)).toMatchObject({ sort_by: "primary_release_date.desc", "primary_release_date.lte": "2026-02-01" })
    expect(discoverParams("movie", { service: "8", length: "short" }, 1, now)).toMatchObject({ with_watch_providers: "8", watch_region: "US", "with_runtime.lte": "89" })
  })

  it("leaves news and talk shows out of series, and can keep to one language", async () => {
    expect(readFilters(new URLSearchParams("language=en"))).toEqual({ language: "en" })
    expect(readFilters(new URLSearchParams("language=xx"))).toEqual({})
    expect(describeFilters({ type: "tv", language: "en" })).toBe("Series, In English")
    expect(discoverParams("tv", { language: "en" }, 1, now)).toMatchObject({ without_genres: "10763,10767", with_original_language: "en" })
    expect(discoverParams("movie", {}, 1, now)).not.toHaveProperty("without_genres")
    const show = (id: number, name: string, genre_ids: number[]) => ({ id, name, poster_path: null, genre_ids })
    fakeTmdb({ "/discover/tv": page([show(1, "News", [10763]), show(2, "Drama", [18]), show(3, "Talk", [35, 10767])]) })
    expect((await browseTitles({ type: "tv" }, 1)).titles.map((title) => title.title)).toEqual(["Drama"])
  })

  it("lets movies and series take turns", async () => {
    fakeTmdb({ "/discover/movie": page([film(1, "A"), film(2, "B")]), "/discover/tv": page([{ id: 3, name: "C", poster_path: null }], 2) })
    const found = await browseTitles({ sort: "popular" }, 1)
    expect(found.titles.map((title) => title.title)).toEqual(["A", "C", "B"])
    expect(found.more).toBe(true)
  })
})

describe("the title itself", () => {
  it("writes the facts line", () => {
    expect(longFacts("movie", { release_date: "2026-01-10", runtime: 128, genres: [{ name: "Mystery" }] })).toBe("2026, 2h 08m, Mystery")
    expect(longFacts("tv", {})).toBeNull()
  })

  it("lists services once, without resold copies", () => {
    const provider = (provider_name: string, display_priority: number) => ({ provider_name, display_priority })
    const raw = { "watch/providers": { results: { US: { link: "https://www.themoviedb.org/movie/1/watch", flatrate: [provider("Starz Apple TV Channel", 1), provider("Hulu", 3), provider("Netflix", 2)], ads: [provider("Netflix Standard with Ads", 0)], rent: [provider("Starz Amazon Channel", 1)] } } } }
    expect(providersOf(raw)).toEqual({ stream: ["Netflix", "Hulu"], rent: ["Starz Amazon Channel"], buy: [], link: "https://www.themoviedb.org/movie/1/watch" })
  })

  it("uses wide artwork only when it has no words and is large enough", async () => {
    const image = (file_path: string, iso_639_1: string | null, width: number) => ({ file_path, iso_639_1, width })
    expect(textlessBackdrop({ images: { backdrops: [image("/en.jpg", "en", 3840), image("/small.jpg", null, 800), image("/good.jpg", null, 1920)] } })).toBe("/good.jpg")
    expect(textlessBackdrop({})).toBeNull()
    const plain = (color: string) => sharp({ create: { width: 300, height: 169, channels: 3, background: color } }).jpeg().toBuffer()
    expect(await readWideShade(await plain("#05060a"))).toBe(0)
    expect(await readWideShade(await plain("#ffffff"))).toBeGreaterThan(0.5)
  })

  it("tells a missing title from TMDB being down", async () => {
    fakeTmdb({})
    expect(await titleInfo("movie", 1)).toBeNull()
    fakeTmdb({ "/movie/1": new Error("offline") })
    await expect(titleInfo("movie", 1)).rejects.toThrow("offline")
  })
})

describe("lists and friends", () => {
  const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
  const [me, maya, dev, stranger] = [1, 2, 3, 4].map(id)
  const FILM: NewTitle = { tmdb_id: 550, media_type: "movie", title: "Fern", poster_path: null, release_date: null }
  const REF = { tmdbId: 550, mediaType: "movie" as const }
  let test: Awaited<ReturnType<typeof testDb>>

  beforeAll(async () => {
    test = await testDb()
    for (const [person, name] of [[me, "Ana"], [maya, "Maya"], [dev, "Dev"], [stranger, "Stranger"]])
      await test.pg.query("insert into auth.users(id, raw_user_meta_data) values ($1, $2)", [person, JSON.stringify({ username: name.toLowerCase(), display_name: name })])
    for (const [a, b, status] of [[me, maya, "accepted"], [dev, me, "accepted"], [stranger, me, "pending"]])
      await test.pg.query("insert into friends(user_id, friend_id, status) values ($1, $2, $3)", [a, b, status])
  }, 30_000)
  beforeEach(async () => {
    await test.pg.exec("delete from list_items; update lists set is_public = true")
    await test.pg.query("delete from lists where user_id = $1", [me])
  })
  const social = () => loadSocial(test.db, me, REF)

  it("shows friends' public saves and notes, never strangers' or private ones", async () => {
    await addToList(test.db, maya, FILM, {})
    await addToList(test.db, stranger, FILM, {})
    await recommend(test.db, maya, FILM, "Go in blind.")
    await recommend(test.db, dev, FILM, null)
    await recommend(test.db, stranger, FILM, "Buy my course")
    expect(await social()).toMatchObject({ savedBy: [{ name: "Maya" }], recommendation: null })
    expect((await social()).recommendedBy.map((person) => [person.name, person.note]).sort()).toEqual([["Dev", null], ["Maya", "Go in blind."]])
    await test.pg.query("update lists set is_public = false where user_id = $1", [maya])
    expect(await social()).toMatchObject({ savedBy: [], recommendedBy: [{ name: "Dev" }] })
  })

  it("makes a first list, adds to a new one, and saves once per list", async () => {
    expect(await addToList(test.db, me, FILM, {})).toEqual({ created: true })
    expect(await addToList(test.db, me, FILM, {})).toEqual({ created: false })
    await addToList(test.db, me, FILM, { newList: "Rainy days" })
    const { wishlists } = await social()
    expect(wishlists.map((list) => [list.name, !!list.itemId])).toEqual([["My Wishlist", true], ["Rainy days", true]])
    await removeItem(test.db, me, wishlists[0].itemId!)
    expect((await social()).wishlists.map((list) => !!list.itemId)).toEqual([false, true])
  })

  it("refuses other people's lists and items", async () => {
    await addToList(test.db, maya, FILM, {})
    const { rows } = await test.pg.query<{ id: string; list_id: string }>("select id, list_id from list_items")
    expect(await addToList(test.db, me, FILM, { listId: rows[0].list_id })).toBeNull()
    await addToList(test.db, me, FILM, {})
    await removeItem(test.db, me, rows[0].id)
    expect((await social()).savedBy).toHaveLength(1)
  })

  it("changes the note instead of recommending twice, and can stop", async () => {
    await recommend(test.db, me, FILM, null)
    await recommend(test.db, me, FILM, "Cried twice.")
    const { recommendation } = await social()
    expect(recommendation?.note).toBe("Cried twice.")
    expect((await test.pg.query("select 1 from list_items")).rows).toHaveLength(1)
    await removeItem(test.db, me, recommendation!.itemId)
    expect((await social()).recommendation).toBeNull()
  })
})
