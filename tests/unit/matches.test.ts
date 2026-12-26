// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { answerMatch, pickTime, suggestTime } from "@/lib/matches/change"
import { loadMatch, loadMatches, shownMatches } from "@/lib/matches/load"
import { connectedTo, favorite, groupState } from "@/lib/matches/rules"
import type { Answer, Match, WatchTime } from "@/lib/matches/types"
import { matchLine, matchStatus, names, whenWords, withYou } from "@/lib/matches/words"
import type { SavedRow } from "@/lib/now/queue"
import { inTheaters } from "@/lib/titles"
import { testDb } from "./test-db"

vi.mock("next/cache", () => ({ unstable_cache: (run: unknown) => run }))

const PEOPLE = ["Ana", "Maya", "Dev", "Jo", "Stranger"] as const
type Name = (typeof PEOPLE)[number]
const id = (name: Name) => `00000000-0000-4000-8000-00000000000${PEOPLE.indexOf(name) + 1}`
const FILM = 550
const KEY = "movie-550"

let test: Awaited<ReturnType<typeof testDb>>
beforeAll(async () => {
  test = await testDb()
  for (const name of PEOPLE)
    await test.pg.query("insert into auth.users(id, raw_user_meta_data) values ($1, $2)", [id(name), JSON.stringify({ username: name.toLowerCase(), display_name: name })])
}, 30_000)

/** Ana is friends with Maya and Dev. Jo only knows Dev. Nobody knows Stranger. */
beforeEach(async () => {
  await test.pg.exec("delete from watch_parties; delete from notifications; delete from list_items; delete from friends; update lists set is_public = true")
  for (const [a, b, status] of [["Ana", "Maya", "accepted"], ["Dev", "Ana", "accepted"], ["Dev", "Jo", "accepted"], ["Stranger", "Ana", "pending"]] as const)
    await test.pg.query("insert into friends(user_id, friend_id, status) values ($1, $2, $3)", [id(a), id(b), status])
})

const save = (...people: Name[]) =>
  Promise.all(people.map((name) =>
    test.pg.query("insert into list_items(list_id, tmdb_id, media_type, title) select id, $2, 'movie', 'Fern' from lists where user_id = $1 and type = 'wishlist'", [id(name), FILM])))

/** What loadNow reads for this person. */
async function nowFor(name: Name) {
  const { rows: links } = await test.pg.query<{ user_id: string; friend_id: string }>("select user_id, friend_id from friends where status = 'accepted' and $1 in (user_id, friend_id)", [id(name)])
  const friends = links.map((link) => (link.user_id === id(name) ? link.friend_id : link.user_id))
  const { rows } = await test.pg.query<Record<string, unknown>>("select i.*, l.user_id, l.type, l.is_public from list_items i join lists l on l.id = i.list_id where l.user_id = any($1)", [[id(name), ...friends]])
  const person = (userId: string) => ({ id: userId, name: PEOPLE.find((p) => id(p) === userId)!, photo: null })
  return {
    me: person(id(name)), friends: friends.map(person), hidden: new Set<string>(),
    rows: rows.map((row) => ({ ...row, added_at: null, list: { user_id: row.user_id, type: row.type, is_public: row.is_public } })) as unknown as SavedRow[],
  }
}

const see = async (name: Name) => (await loadMatches(test.db, await nowFor(name))).find((match) => match.key === KEY)
async function say(name: Name, answer: Answer) {
  const now = await nowFor(name)
  const match = (await loadMatches(test.db, now)).find((candidate) => candidate.key === KEY)
  return answerMatch(test.db, match!, now.rows, answer)
}
const notices = async (type: string) =>
  (await test.pg.query<{ user_id: string }>("select user_id from notifications where type = $1 order by user_id", [type])).rows.map((row) => row.user_id)
const partyCount = async () => (await test.pg.query("select id from watch_parties")).rows.length
const soon = (hours: number) => new Date(Math.ceil(Date.now() / 60000) * 60000 + hours * 3_600_000).toISOString()

describe("answering", () => {
  it("opens times only when everyone has said yes", async () => {
    await save("Ana", "Maya", "Dev")
    expect((await see("Ana"))?.stage).toBe("ask")
    expect((await say("Ana", "yes")).stage).toBe("waiting")
    expect(await notices("mutual_match")).toEqual([id("Maya"), id("Dev")])
    const middle = await say("Maya", "yes")
    expect(middle.stage).toBe("waiting")
    expect(await suggestTime(test.db, id("Ana"), middle.partyId!, soon(5))).toBeNull()
    expect((await say("Dev", "yes")).stage).toBe("in")
    expect((await see("Ana"))?.stage).toBe("in")
    expect(await partyCount()).toBe(1)
    expect(await notices("everyone_in")).toEqual([id("Ana"), id("Maya")])
  })

  it("lets one person drop out without stopping the rest", async () => {
    await save("Ana", "Maya", "Dev")
    await say("Ana", "yes")
    expect((await say("Maya", "no")).stage).toBe("out")
    expect((await say("Dev", "yes")).stage).toBe("in")
    expect(await see("Ana")).toMatchObject({ stage: "in", gone: ["Maya"], friends: [{ name: "Dev" }] })
    expect(shownMatches([(await see("Maya"))!])).toEqual([])
  })

  it("ends below two people, and comes back when someone changes their mind", async () => {
    await save("Ana", "Maya")
    await say("Ana", "yes")
    await say("Maya", "no")
    expect((await see("Ana"))?.stage).toBe("ended")
    expect((await say("Maya", "waiting")).stage).toBe("ask")
    expect((await see("Ana"))?.stage).toBe("waiting")
    expect((await say("Maya", "yes")).stage).toBe("in")
    expect(await partyCount()).toBe(1)
  })

  it("starts fresh when a new friend saves a title whose group ended", async () => {
    await save("Ana", "Maya")
    await say("Ana", "yes")
    await say("Maya", "no")
    await save("Dev")
    expect((await see("Ana"))?.stage).toBe("ask")
    await say("Ana", "yes")
    expect(await partyCount()).toBe(2)
  })

  it("adds someone who saved later without reopening a full group", async () => {
    await save("Ana", "Maya")
    await say("Ana", "yes")
    await say("Maya", "yes")
    await save("Dev")
    expect((await see("Dev"))?.stage).toBe("ask")
    expect((await see("Ana"))?.stage).toBe("in")
    expect((await say("Dev", "yes")).stage).toBe("in")
    expect((await see("Ana"))?.friends).toHaveLength(2)
    expect(await partyCount()).toBe(1)
  })

  it("keeps two people answering at the same moment in one group", async () => {
    await save("Ana", "Maya")
    await Promise.all([say("Ana", "yes"), say("Maya", "yes")])
    expect(await partyCount()).toBe(1)
    expect((await see("Ana"))?.stage).toBe("in")
    expect(await notices("everyone_in")).toHaveLength(1)
  })

  it("links friends of friends, and leaves out strangers the old app added", async () => {
    await save("Ana", "Dev", "Jo", "Stranger")
    const party = await say("Dev", "yes")
    await test.pg.query("insert into watch_party_participants(watch_party_id, user_id, status) values ($1, $2, 'pending')", [party.partyId, id("Stranger")])
    expect((await see("Ana"))?.friends.map((friend) => friend.name).sort()).toEqual(["Dev", "Jo"])
  })

  it("doesn't wait for someone who took the title off their list, or made it private", async () => {
    await save("Ana", "Maya", "Dev")
    await say("Ana", "yes")
    await say("Dev", "yes")
    await test.pg.query("update lists set is_public = false where user_id = $1", [id("Maya")])
    expect(await see("Ana")).toMatchObject({ stage: "in", friends: [{ name: "Dev" }] })
  })

  it("doesn't show a group to anyone outside it", async () => {
    await save("Ana", "Maya")
    const { partyId } = await say("Ana", "yes")
    expect(await loadMatch(test.db, id("Stranger"), partyId!)).toBeNull()
  })
})

describe("times", () => {
  const ready = async () => {
    await save("Ana", "Maya", "Dev")
    for (const name of ["Ana", "Maya"] as const) await say(name, "yes")
    return (await say("Dev", "yes")).partyId!
  }

  it("counts a vote for whoever suggests, joins duplicates, and lets people take a vote back", async () => {
    const party = await ready()
    const at = soon(26)
    const first = (await suggestTime(test.db, id("Ana"), party, at)) as Match
    expect(first.times).toMatchObject([{ startsAt: at, votes: [id("Ana")] }])
    const second = (await suggestTime(test.db, id("Maya"), party, at)) as Match
    expect(second.times).toHaveLength(1)
    expect(second.times[0].votes).toHaveLength(2)
    expect(await notices("time_suggested")).toEqual([id("Maya"), id("Dev")])
    await pickTime(test.db, id("Dev"), party, first.times[0].id, true)
    const back = await pickTime(test.db, id("Dev"), party, first.times[0].id, false)
    expect(back?.times[0].votes).toHaveLength(2)
  })

  it("refuses strangers and people who said no, and drops their votes", async () => {
    const party = await ready()
    const { times } = (await suggestTime(test.db, id("Maya"), party, soon(26))) as Match
    expect(await pickTime(test.db, id("Stranger"), party, times[0].id, true)).toBeNull()
    await say("Maya", "no")
    expect(await suggestTime(test.db, id("Maya"), party, soon(30))).toBeNull()
    expect((await see("Ana"))?.times[0].votes).toEqual([])
  })
})

it("keeps the new tables and function away from the public key", async () => {
  for (const role of ["anon", "authenticated"])
    for (const sql of ["select * from watch_times", "select * from watch_time_votes", `select * from answer_match('${id("Ana")}', '{}', 1, 'movie', 'x', null, null, 'accepted')`]) {
      await test.pg.exec(`set role ${role}`)
      await expect(test.pg.query(sql), `${role}: ${sql}`).rejects.toThrow(/permission denied/)
      await test.pg.exec("reset role")
    }
})

describe("rules and words", () => {
  it("reads the group", () => {
    expect(groupState(["yes", "waiting", "no"])).toBe("open")
    expect(groupState(["yes", "yes", "no"])).toBe("in")
    expect(groupState(["yes", "no"])).toBe("ended")
    expect([...connectedTo("a", ["b", "c", "d"], [{ user_id: "b", friend_id: "a" }, { user_id: "b", friend_id: "c" }])]).toEqual(["a", "b", "c"])
  })

  const person = (name: string, answer: Answer) => ({ id: name, name, photo: null, answer })
  const base = { key: KEY, tmdbId: 1, mediaType: "movie" as const, title: "Fern", posterPath: null, releaseDate: null, partyId: "p", gone: [], times: [] as WatchTime[], night: null }
  const with_ = (stage: Match["stage"], ...friends: Match["friends"]): Match => ({ ...base, stage, friends, me: person("You", "yes") })

  it("writes the lines in the design", () => {
    const ask = with_("ask", person("Maya", "yes"), person("Dev", "yes"), person("Jo", "waiting"))
    expect(matchLine(ask, true)).toBe("Maya and Dev said yes. It’s in theaters now. Want to watch it together?")
    expect(matchLine(with_("ask", person("Maya", "waiting")), false)).toBe("Maya saved it too. Want to watch it together?")
    expect(matchLine(with_("waiting", person("Tomás", "waiting"), person("Jo", "waiting")), true)).toBe("You’re in. Waiting on Tomás and Jo.")
    expect(matchLine(with_("waiting", person("Tomás", "yes"), person("Jo", "waiting")), true, "Tomás")).toBe("Tomás is in. Just Jo left.")
    expect(matchLine(with_("in", person("Jo", "yes")), true, "Jo")).toBe("Jo is in. That’s everyone.")
    expect(matchLine({ ...with_("ended"), gone: ["Jo"] }, true)).toMatch(/^Jo is sitting this one out/)
    expect(names(["A", "B", "C", "D"].map((name) => ({ name })))).toBe("A, B and 2 others")
    expect(withYou([{ name: "Maya" }])).toBe("You and Maya")
    expect(withYou([{ name: "Maya" }, { name: "Dev" }])).toBe("You, Maya and Dev")
    expect(matchStatus(ask)).toBe("Needs your vote")
  })

  it("writes times without am or pm being a guess", () => {
    const now = new Date(2026, 0, 7, 10)
    const at = (day: number, hour: number) => whenWords(new Date(2026, 0, day, hour, 40).toISOString(), now, "en-US")
    expect(at(10, 19)).toEqual({ day: "Saturday evening", clock: "7:40" })
    expect(at(7, 19).day).toBe("Tonight")
    expect(at(8, 9).day).toBe("Tomorrow morning")
    expect(at(24, 14).day).toBe("Sat, Jan 24, afternoon")
    expect(whenWords(new Date(2026, 0, 10, 19, 40).toISOString(), now, "en-GB")).toEqual({ day: "Saturday", clock: "19:40" })
  })

  it("shows the favorite time first", () => {
    const time = (key: string, startsAt: string, votes: number): WatchTime => ({ id: key, startsAt, suggestedBy: "a", votes: Array(votes).fill("x") })
    expect(favorite([time("a", "2026-01-01T00:00Z", 1), time("b", "2026-01-03T00:00Z", 2), time("c", "2026-01-02T00:00Z", 2)])?.id).toBe("c")
  })

  it("knows a US theater run from other releases", () => {
    const release = (country: string, type: number, release_date: string) => ({ release_dates: { results: [{ iso_3166_1: country, release_dates: [{ type, release_date }] }] } })
    const now = Date.parse("2026-02-01")
    expect(inTheaters(release("US", 3, "2026-01-10"), now)).toBe(true)
    expect(inTheaters(release("US", 4, "2026-01-10"), now)).toBe(false)
    expect(inTheaters(release("US", 3, "2025-11-01"), now)).toBe(false)
    expect(inTheaters(release("FR", 3, "2026-01-10"), now)).toBe(false)
  })
})
