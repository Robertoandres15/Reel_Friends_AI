// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { calendarFile } from "@/lib/calendar"
import { episodeBefore, nextEpisode, progressLine, together } from "@/lib/matches/episodes"
import { changeNight, chooseService, loadGroup, loadNight, planNight, servicesFor } from "@/lib/matches/night"
import { jumpTo, loadSeries, markWatched, undoWatched } from "@/lib/matches/series"
import { serviceName, serviceUrl } from "@/lib/services"
import { testDb } from "./test-db"

vi.mock("next/cache", () => ({ unstable_cache: (run: unknown) => run }))

const PEOPLE = ["Ana", "Theo", "Stranger"] as const
type Name = (typeof PEOPLE)[number]
const id = (name: Name) => `00000000-0000-4000-8000-00000000000${PEOPLE.indexOf(name) + 1}`
const PARTY = "00000000-0000-4000-8000-0000000000aa"
const KEY = "tv-77"
const SHOW = { name: "Saltwater Motel", status: "Returning Series", seasons: [{ season_number: 0, episode_count: 3 }, { season_number: 1, episode_count: 2 }, { season_number: 2, episode_count: 8 }], "watch/providers": { results: { US: { flatrate: [{ provider_name: "Netflix", display_priority: 1 }, { provider_name: "Disney Plus", display_priority: 2 }], rent: [{ provider_name: "Amazon Video", display_priority: 1 }] } } } }
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString()

let test: Awaited<ReturnType<typeof testDb>>
let online = true
beforeAll(async () => {
  process.env.TMDB_API_KEY = "test"
  vi.stubGlobal("fetch", async (url: URL) => {
    if (!online) throw new Error("offline")
    const season = /\/season\/(\d+)/.exec(url.pathname)
    const body = season ? { episodes: Array.from({ length: 8 }, (_, i) => ({ episode_number: i + 1, runtime: 50 + i, air_date: "2025-01-01" })) } : SHOW
    return new Response(JSON.stringify(body))
  })
  vi.spyOn(console, "error").mockImplementation(() => {})
  test = await testDb()
  for (const name of PEOPLE)
    await test.pg.query("insert into auth.users(id, raw_user_meta_data) values ($1, $2)", [id(name), JSON.stringify({ username: name.toLowerCase(), display_name: name })])
}, 30_000)

beforeEach(async () => {
  online = true
  await test.pg.exec("delete from watch_parties; delete from notifications; delete from friends; update users set streaming_services = null")
  await test.pg.query("insert into friends(user_id, friend_id, status) values ($1, $2, 'accepted')", [id("Ana"), id("Theo")])
  await test.pg.query("insert into watch_parties(id, item_id, tmdb_id, media_type, title, creator_id, status) values ($1, gen_random_uuid(), 77, 'tv', 'Saltwater Motel', $2, 'accepted')", [PARTY, id("Ana")])
  for (const name of ["Ana", "Theo"] as const) await test.pg.query("insert into watch_party_participants(watch_party_id, user_id, status) values ($1, $2, 'accepted')", [PARTY, id(name)])
})

const group = async (name: Name) => loadGroup(test.db, id(name), KEY)
const ana = async () => (await group("Ana"))!
const series = async () => loadSeries(test.db, await ana())
const finished = (name: Name, season: number, episode: number) =>
  test.pg.query("insert into episode_progress(watch_party_id, user_id, season_number, episode_number) values ($1, $2, $3, $4)", [PARTY, id(name), season, episode])

describe("a night at home", () => {
  it("is only for the group, and only once everyone is in", async () => {
    expect(await group("Stranger")).toBeNull()
    // Someone who only appears in the group, without being part of the match, sees nothing.
    await test.pg.query("insert into watch_party_participants(watch_party_id, user_id, status) values ($1, $2, 'accepted')", [PARTY, id("Stranger")])
    expect(await group("Stranger")).toBeNull()
    expect((await ana()).friends.map((friend) => friend.name)).toEqual(["Theo"])
    await test.pg.query("update watch_party_participants set status = 'declined' where user_id = $1", [id("Theo")])
    expect(await group("Ana")).toBeNull()
  })

  it("is planned, moved and called off, and the others are told", async () => {
    await planNight(test.db, await ana(), hours(5))
    expect((await group("Theo"))?.night).toBeTruthy()
    await planNight(test.db, (await group("Theo"))!, hours(6))
    await planNight(test.db, await ana(), null)
    expect((await ana()).night).toBeNull()
    const { rows } = await test.pg.query<{ user_id: string; title: string }>("select user_id, title from notifications order by created_at, id")
    expect(rows).toHaveLength(3)
    expect(rows).toEqual(expect.arrayContaining([
      { user_id: id("Theo"), title: "Night planned" }, { user_id: id("Ana"), title: "New time" }, { user_id: id("Theo"), title: "Night called off" }]))
  })

  it("forgets a night that has passed", async () => {
    await test.pg.query("update watch_parties set scheduled_date = $1", [hours(-5)])
    expect((await ana()).night).toBeNull()
  })

  it("keeps where, what and each person's own note", async () => {
    expect(await changeNight(test.db, await ana(), { where: { hostId: id("Stranger") } })).toBe(false)
    expect(await changeNight(test.db, await ana(), { where: { hostId: id("Theo") }, service: "Disney+", note: "Bringing dumplings" })).toBe(true)
    let night = await loadNight(test.db, await ana())
    expect(night).toMatchObject({ hostId: id("Theo"), place: null, service: "Disney+", notes: { [id("Ana")]: "Bringing dumplings" }, episode: { season: 1, episode: 1 }, minutes: 50 })
    await changeNight(test.db, await ana(), { where: { place: "The park" }, note: "" })
    night = await loadNight(test.db, await ana())
    expect(night).toMatchObject({ hostId: null, place: "The park", service: "Disney+", notes: {} })
  })

  it("still shows the plan when title data can't load", async () => {
    online = false
    expect(await loadNight(test.db, await ana())).toMatchObject({ services: [], service: null, minutes: null, episode: { season: 1, episode: 1 } })
  })

  it("picks a service someone has", () => {
    const services = servicesFor({ stream: ["Netflix", "Max"], rent: ["Apple TV", "Netflix"], buy: [], link: null }, new Map([["a", ["HBO Max"]], ["b", ["Netflix"]]]))
    expect(services.map(({ name, rent, plans }) => [name, rent, plans])).toEqual([["Netflix", false, ["b"]], ["HBO Max", false, ["a"]], ["Apple TV", true, []]])
    expect(chooseService(services, null, "a")?.name).toBe("HBO Max")
    expect(chooseService(services, null, null)?.name).toBe("Netflix")
    expect(chooseService(services, "Apple TV", "a")?.name).toBe("Apple TV")
    expect(chooseService(services, "Gone", null)?.name).toBe("Netflix")
    expect(chooseService([], null, null)).toBeNull()
  })

  it("knows one service by its different spellings", () => {
    expect(["Amazon Prime Video", "Disney Plus", "Max", "Apple TV Plus", "Peacock Premium", "Paramount Plus Essential"].map(serviceName)).toEqual(["Prime Video", "Disney+", "HBO Max", "Apple TV", "Peacock", "Paramount+"])
    expect(serviceUrl("Maxdome")).toBeNull()
    expect(serviceName("Parlor")).toBe("Parlor")
  })
})

describe("a series together", () => {
  it("marks an episode for everyone, once, and undoes exactly that", async () => {
    expect(await series()).toMatchObject({ next: { season: 1, episode: 1 }, done: 0, count: 2 })
    const stamp = await markWatched(test.db, await ana(), { season: 1, episode: 1 })
    expect(stamp).toBeTruthy()
    // Theo presses it too, a moment later.
    expect(await markWatched(test.db, (await group("Theo"))!, { season: 1, episode: 1 })).toBeNull()
    expect(await series()).toMatchObject({ next: { season: 1, episode: 2 }, done: 1, minutes: 51 })
    await undoWatched(test.db, await ana(), { season: 1, episode: 1 }, stamp!)
    expect(await series()).toMatchObject({ next: { season: 1, episode: 1 }, done: 0 })
  })

  it("goes on to the next season, then catches up", async () => {
    for (const name of ["Ana", "Theo"] as const) await finished(name, 1, 2)
    expect(await series()).toMatchObject({ next: { season: 2, episode: 1 }, season: 2, done: 0, count: 8 })
    for (const name of ["Ana", "Theo"] as const) await finished(name, 2, 8)
    expect(await series()).toMatchObject({ next: null, season: 2, done: 8, over: false })
  })

  it("waits for whoever is behind, and keeps what someone watched ahead", async () => {
    await finished("Ana", 2, 3)
    await finished("Theo", 2, 5)
    expect(await series()).toMatchObject({ next: { season: 2, episode: 4 }, done: 3 })
    await markWatched(test.db, await ana(), { season: 2, episode: 4 })
    expect((await series()).at[id("Theo")]).toEqual({ season: 2, episode: 5 })
  })

  it("jumps forward and back, only to real episodes", async () => {
    expect(await jumpTo(test.db, await ana(), { season: 2, episode: 9 })).toBe(false)
    await jumpTo(test.db, await ana(), { season: 2, episode: 4 })
    expect(await series()).toMatchObject({ next: { season: 2, episode: 4 }, done: 3 })
    await jumpTo(test.db, await ana(), { season: 2, episode: 1 })
    expect(await series()).toMatchObject({ next: { season: 2, episode: 1 }, done: 0 })
    await jumpTo(test.db, await ana(), { season: 1, episode: 1 })
    expect(await series()).toMatchObject({ next: { season: 1, episode: 1 }, at: {} })
  })

  it("clears the night that just happened, not one planned for later", async () => {
    await planNight(test.db, await ana(), hours(20))
    await markWatched(test.db, await ana(), { season: 1, episode: 1 })
    expect((await ana()).night).toBeTruthy()
    await test.pg.query("update watch_parties set scheduled_date = $1", [hours(-1)])
    await markWatched(test.db, await ana(), { season: 1, episode: 2 })
    expect((await ana()).night).toBeNull()
  })

  it("writes the line in the design, and who is ahead", () => {
    const theo = [{ id: "t", name: "Theo" }]
    const e = (episode: number, season = 2) => ({ season, episode })
    expect(progressLine("me", theo, { me: e(3), t: e(3) }, e(4))).toBe("You both finished episode 3")
    expect(progressLine("me", theo, { me: e(3), t: e(5) }, e(4))).toBe("Theo is ahead, at episode 5")
    expect(progressLine("me", theo, { me: e(1, 3), t: e(3) }, e(4))).toBe("You’re ahead, at season 3, episode 1")
    expect(progressLine("me", theo, {}, e(1, 1))).toBe("You’re starting together")
    expect(progressLine("me", theo, { me: e(8), t: e(8) }, e(1, 3))).toBe("You both finished season 2")
    expect(progressLine("me", [...theo, { id: "j", name: "Jo" }], { me: e(3), t: e(3), j: e(3) }, e(4))).toBe("You all finished episode 3")
    expect(nextEpisode(e(3), [])).toEqual(e(4))
    expect(episodeBefore(e(1), [{ season: 1, episodes: 6 }, { season: 2, episodes: 8 }])).toEqual(e(6, 1))
    expect(together(["a", "b"], new Map([["a", e(1)]]))).toBeNull()
  })
})

it("writes a calendar file that apps can read", () => {
  const file = calendarFile({ id: "movie-1", title: `Fern, or; the ${"é".repeat(60)}\nEND:VEVENT`, startsAt: new Date("2026-01-08T01:30:00Z"), minutes: 106 }, new Date("2026-01-01T00:00:00Z"))
  expect(file).toContain("DTSTART:20260108T013000Z\r\nDTEND:20260108T031600Z")
  expect(file).toContain("SUMMARY:Fern\\, or\\; the é")
  expect(file.split("\r\n").every((line) => Buffer.byteLength(line) <= 75)).toBe(true)
  expect(file.match(/^END:VEVENT/gm)).toHaveLength(1)
})
