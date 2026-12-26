// @vitest-environment node
import sharp from "sharp"
import { describe, expect, it, vi } from "vitest"
import { MAX_SHADE } from "@/lib/contrast"
import { notifyRecommenders, saveTitle } from "@/lib/now/decide"
import { recommendedBy, runtime, seasons } from "@/lib/now/format"
import { choosePicks, findMatches, findRecommendations, type SavedRow, type Suggestion } from "@/lib/now/queue"
import { parseKey } from "@/lib/now/types"
import { facts, readColors, textlessPoster } from "@/lib/titles"

vi.mock("next/cache", () => ({ unstable_cache: (run: unknown) => run }))

const friend = (id: string) => ({ id, name: id, photo: null })
const row = (owner: string, id: number, type: "wishlist" | "recommendations" = "wishlist", more: Partial<SavedRow> = {}, open = true): SavedRow => ({
  tmdb_id: id, media_type: "movie", title: `T${id}`, poster_path: null, release_date: null, note: null, added_at: "2026-01-01",
  ...more, list: { user_id: owner, type, is_public: open },
})
const input = (rows: SavedRow[], hidden: string[] = []) => ({ me: "me", friends: [friend("maya"), friend("dev")], rows, hidden: new Set(hidden) })

describe("matches", () => {
  it("needs me and one accepted friend", () => {
    const matches = findMatches(input([row("me", 1), row("maya", 1), row("dev", 1), row("me", 2), row("stranger", 2), row("maya", 3)]))
    expect(matches.map((match) => [match.key, match.friends.map((f) => f.id)])).toEqual([["movie-1", ["maya", "dev"]]])
  })
  it("ignores private lists, skipped titles, and a series with the same number", () => {
    expect(findMatches(input([row("me", 1), row("maya", 1, "wishlist", {}, false)]))).toEqual([])
    expect(findMatches(input([row("me", 1, "wishlist", {}, false), row("maya", 1)]))).toEqual([])
    expect(findMatches(input([row("me", 1), row("maya", 1)], ["movie-1"]))).toEqual([])
    expect(findMatches(input([row("me", 1), row("maya", 1, "wishlist", { media_type: "tv" })]))).toEqual([])
  })
  it("counts a friend once and a title once across several wishlists", () => {
    const matches = findMatches(input([row("me", 1), row("me", 1), row("maya", 1), row("maya", 1)]))
    expect(matches).toHaveLength(1)
    expect(matches[0].friends).toHaveLength(1)
  })
})

describe("recommendations", () => {
  const rec = (owner: string, id: number, more?: Partial<SavedRow>) => row(owner, id, "recommendations", more)
  it("puts the most recommended first, then the newest", () => {
    const items = findRecommendations(input([rec("maya", 1), rec("maya", 2, { added_at: "2026-03-01" }), rec("maya", 3), rec("dev", 3)]))
    expect(items.map((item) => item.key)).toEqual(["movie-3", "movie-2", "movie-1"])
  })
  it("leaves out what I saved, skipped, or strangers recommend", () => {
    expect(findRecommendations(input([rec("maya", 1), row("me", 1), rec("dev", 2), rec("stranger", 3)], ["movie-2"]))).toEqual([])
  })
  it("shows the quote with the person who wrote it", () => {
    const [item] = findRecommendations(input([rec("maya", 1, { added_at: "2026-02-01" }), rec("dev", 1, { note: " Go in blind. " })]))
    expect(item).toMatchObject({ quote: "Go in blind.", friends: [{ id: "dev" }, { id: "maya" }] })
  })
})

it("spreads picks across saved titles and never repeats one", () => {
  const s = (id: number, more: Partial<Suggestion> = {}): Suggestion => ({
    key: `movie-${id}`, tmdbId: id, mediaType: "movie", title: `S${id}`, posterPath: "/p.jpg", releaseDate: null, adult: false, votes: 900, ...more,
  })
  const picks = choosePicks(
    [
      { because: "A", suggestions: [s(1), s(2), s(3), s(4, { adult: true }), s(5, { posterPath: null })] },
      { because: "B", suggestions: [s(1), s(6), s(7, { votes: 3 })] },
    ],
    new Set(["movie-2"]),
    4,
  )
  expect(picks.map((pick) => [pick.key, pick.kind === "you" && pick.because])).toEqual([["movie-1", "A"], ["movie-6", "B"], ["movie-3", "A"]])
})

describe("words", () => {
  it("writes lengths like the design", () => {
    expect([112, 128, 120, 45, 0, null].map(runtime)).toEqual(["1h 52m", "2h 08m", "2h", "45m", null, null])
    expect([1, 3, 0].map(seasons)).toEqual(["1 season", "3 seasons", null])
    expect(facts("movie", { genres: [{ name: "Science Fiction" }], runtime: 112 })).toBe("Sci-fi, 1h 52m")
    expect(facts("tv", {})).toBeNull()
  })
  it("names the people recommending it", () => {
    expect([1, 2, 4].map((n) => recommendedBy(["Maya", "Dev", "Jo", "Theo"].slice(0, n).map(friend)))).toEqual([
      "Maya recommends it", "Maya and Dev recommend it", "Maya and 3 others recommend it",
    ])
  })
  it("only accepts real title keys", () => {
    expect(parseKey("tv-1396")).toEqual({ mediaType: "tv", tmdbId: 1396 })
    for (const bad of ["movie-", "movie-0", "person-5", "movie-1/../../x"]) expect(parseKey(bad)).toBeNull()
  })
})

describe("artwork", () => {
  const flat = (background: string) => sharp({ create: { width: 92, height: 138, channels: 3, background } }).jpeg().toBuffer()
  it("uses only large posters with no language", () => {
    const poster = (file_path: string, iso_639_1: string | null, width: number) => ({ file_path, iso_639_1, width })
    expect(textlessPoster({ images: { posters: [poster("/en.jpg", "en", 2000), poster("/small.jpg", null, 500), poster("/ok.jpg", null, 2000)] } })).toBe("/ok.jpg")
    expect(textlessPoster({})).toBeNull()
  })
  it("shades bright artwork, leaves dark artwork alone, and darkens the poster color", async () => {
    expect((await readColors(await flat("#0A0E1E"))).shade).toBe(0)
    expect((await readColors(await flat("#FFFFFF"))).shade).toBe(MAX_SHADE)
    expect((await readColors(await flat("#FFD400"))).background).not.toBe("#ffd400")
  })
})

/** Just enough of the Supabase client to run the saving rules against plain arrays. */
function fakeDb(tables: Record<string, Record<string, unknown>[]>) {
  const from = (name: string) => {
    let rows = (tables[name] ??= [])
    let single = false
    const get = (r: Record<string, unknown>, path: string) => path.split(".").reduce<unknown>((v, k) => (v as Record<string, unknown>)?.[k], r)
    const query = {
      select: () => query, order: (key: string) => { if (key !== "id") rows = [...rows].sort((a, b) => String(a[key]).localeCompare(String(b[key]))); return query },
      limit: (n: number) => { rows = rows.slice(0, n); return query },
      eq: (key: string, value: unknown) => { rows = rows.filter((r) => get(r, key) === value); return query },
      in: (key: string, values: unknown[]) => { rows = rows.filter((r) => values.includes(get(r, key))); return query },
      or: () => query,
      insert: (added: Record<string, unknown> | Record<string, unknown>[]) => {
        const list = [added].flat().map((r, i) => ({ id: `${name}-new-${i}`, ...r }))
        tables[name].push(...list)
        rows = list
        return query
      },
      single: () => { single = true; return query },
      then: (done: (answer: unknown) => unknown) => Promise.resolve({ data: single ? rows[0] : rows, error: null }).then(done),
    }
    return query
  }
  return { from } as never
}

describe("saving", () => {
  const title = { tmdb_id: 1, media_type: "movie" as const, title: "Fern", poster_path: null, release_date: null }
  const lists = [
    { id: "new", user_id: "me", type: "wishlist", name: "Horror", created_at: "2026-02" },
    { id: "old", user_id: "me", type: "wishlist", name: "My Wishlist", created_at: "2025-01" },
    { id: "hers", user_id: "maya", type: "wishlist", name: "Hers", created_at: "2024-01" },
  ]
  it("uses my oldest wishlist and offers the others", async () => {
    expect(await saveTitle(fakeDb({ lists: [...lists] }), "me", title)).toMatchObject({ created: true, list: { id: "old" }, otherLists: [{ id: "new" }] })
  })
  it("doesn't save twice, so Undo can't remove an older save", async () => {
    const db = fakeDb({ lists: [...lists], list_items: [{ id: "x", list_id: "new", tmdb_id: 1, media_type: "movie" }] })
    expect(await saveTitle(db, "me", title)).toMatchObject({ created: false, itemId: "x", list: { id: "new" } })
  })
  it("makes a wishlist when there is none", async () => {
    expect(await saveTitle(fakeDb({}), "me", title)).toMatchObject({ created: true, list: { name: "My Wishlist" }, otherLists: [] })
  })
  it("notifies only friends who recommended it, by name", async () => {
    const list_items = ["maya", "stranger"].map((user_id) => ({ tmdb_id: 1, media_type: "movie", list: { user_id, type: "recommendations" } }))
    const tables = { friends: [{ user_id: "maya", friend_id: "me", status: "accepted" }], list_items, users: [{ id: "me", display_name: "Ana" }], notifications: [] as Record<string, unknown>[] }
    expect(await notifyRecommenders(fakeDb(tables), null, "me", title)).toHaveLength(1)
    expect(tables.notifications).toMatchObject([{ user_id: "maya", from_user_id: "me", message: expect.stringMatching(/^Ana added "Fern"/) }])
  })
})
