// @vitest-environment node
import { beforeAll, beforeEach, expect, it, vi } from "vitest"
import { acceptInvite, createInvite, previewInvite } from "@/lib/invites/server"
import { loadBefore } from "@/lib/matches/before"
import type { SavedRow } from "@/lib/now/queue"
import { askable, savedTitles } from "@/lib/start/load"
import { cleanQuery, findPeople } from "@/lib/start/people"
import { testDb } from "./test-db"

vi.mock("next/cache", () => ({ unstable_cache: (run: unknown) => run }))
vi.mock("@/lib/titles", async (original) => ({ ...(await original<object>()), titleDetails: async () => ({ facts: null, inTheaters: false, art: { kind: "poster", src: null, background: "#090B0E" } }) }))

const held = vi.hoisted(() => ({ db: null as unknown }))
vi.mock("@/lib/supabase/admin", () => ({ requireAdminClient: () => held.db, createAdminClient: () => held.db }))
const PEOPLE = ["Ana", "Priya", "Dev"] as const
type Name = (typeof PEOPLE)[number]
const id = (name: Name) => `00000000-0000-4000-8000-00000000000${PEOPLE.indexOf(name) + 1}`

let test: Awaited<ReturnType<typeof testDb>>
beforeAll(async () => {
  test = await testDb()
  held.db = test.db
  for (const name of PEOPLE)
    await test.pg.query("insert into auth.users(id, raw_user_meta_data) values ($1, $2)", [id(name), JSON.stringify({ username: name.toLowerCase(), display_name: name })])
}, 30_000)
beforeEach(() => test.pg.exec("delete from invites; delete from friends; delete from notifications"))

const invite = async (name: Name) => (await createInvite(test.db, id(name)))!
const accept = (name: Name, code: string) => acceptInvite(test.db, id(name), code)
const links = async () => (await test.pg.query<{ user_id: string; friend_id: string; status: string }>("select user_id, friend_id, status from friends order by status")).rows
const notices = async () => (await test.pg.query<{ user_id: string; type: string; message: string }>("select user_id, type, message from notifications")).rows

it("makes friends at once, and tells the sender once", async () => {
  const code = await invite("Ana")
  expect(await previewInvite(test.db, code)).toEqual({ from: { name: "Ana", photo: null }, open: true })
  expect(await accept("Priya", code)).toEqual({ outcome: "friends", name: "Ana" })
  expect(await accept("Priya", code)).toEqual({ outcome: "already", name: "Ana" })
  expect(await links()).toEqual([{ user_id: id("Ana"), friend_id: id("Priya"), status: "accepted" }])
  expect(await notices()).toEqual([{ user_id: id("Ana"), type: "friend_request_accepted", message: "Priya accepted your invite" }])
})

it("turns a used link into a friend request", async () => {
  const code = await invite("Ana")
  await accept("Priya", code)
  expect((await previewInvite(test.db, code))?.open).toBe(false)
  expect((await accept("Dev", code))?.outcome).toBe("requested")
  expect((await accept("Dev", code))?.outcome).toBe("requested")
  expect(await links()).toContainEqual({ user_id: id("Dev"), friend_id: id("Ana"), status: "pending" })
  expect((await notices()).filter((notice) => notice.type === "friend_request_received")).toHaveLength(1)
})

it("lets only one of two people use a link at the same moment", async () => {
  const code = await invite("Ana")
  const outcomes = await Promise.all([accept("Priya", code), accept("Dev", code)])
  expect(outcomes.map((each) => each?.outcome).sort()).toEqual(["friends", "requested"])
})

it("stays used when the person who accepted deletes their account", async () => {
  await test.pg.query("insert into auth.users(id, raw_user_meta_data) values ('00000000-0000-4000-8000-000000000009', '{\"username\":\"gone\"}')")
  const code = await invite("Ana")
  await acceptInvite(test.db, "00000000-0000-4000-8000-000000000009", code)
  await test.pg.exec("delete from auth.users where id = '00000000-0000-4000-8000-000000000009'")
  expect((await accept("Dev", code))?.outcome).toBe("requested")
})

it("asks first when a link is over 30 days old", async () => {
  const code = await invite("Ana")
  await test.pg.exec("update invites set created_at = now() - interval '31 days'")
  expect((await accept("Priya", code))?.outcome).toBe("requested")
})

it("settles a request that was already waiting", async () => {
  await test.pg.query("insert into friends(user_id, friend_id, status) values ($1, $2, 'pending')", [id("Priya"), id("Ana")])
  expect((await accept("Priya", await invite("Ana")))?.outcome).toBe("friends")
  expect(await links()).toEqual([{ user_id: id("Priya"), friend_id: id("Ana"), status: "accepted" }])
})

it("refuses unknown links, blocked people and my own link", async () => {
  const code = await invite("Ana")
  expect(await accept("Priya", "zzzzzzzzzz")).toBeNull()
  expect((await accept("Ana", code))?.outcome).toBe("own")
  await test.pg.query("insert into friends(user_id, friend_id, status) values ($1, $2, 'blocked')", [id("Ana"), id("Priya")])
  expect(await accept("Priya", code)).toBeNull()
  expect(await links()).toHaveLength(1)
})

it("stops making new links after 30 in a day", async () => {
  const codes = new Set<string>()
  for (let i = 0; i < 32; i++) codes.add(await invite("Ana"))
  expect(codes.size).toBe(30)
})

it("keeps the table and function away from the public key", async () => {
  const { rows } = await test.pg.query("select has_table_privilege(r, 'invites', 'select, insert, update, delete') t, has_function_privilege(r, 'accept_invite(uuid, text)', 'execute') f from unnest(array['anon', 'authenticated']) r")
  expect(rows).toEqual([{ t: false, f: false }, { t: false, f: false }])
})

const row = (owner: Name, tmdb_id: number, added_at: string, list: Partial<SavedRow["list"]> = {}): SavedRow => ({
  tmdb_id, added_at, media_type: "movie", title: `Film ${tmdb_id}`, poster_path: null, release_date: null, note: null,
  list: { id: "main", user_id: id(owner), type: "wishlist", is_public: true, ...list },
})

it("counts each saved title once, newest first", () => {
  const rows = [row("Ana", 1, "2026-01-01"), row("Ana", 1, "2026-01-05", { id: "two" }), row("Ana", 2, "2026-01-03"), row("Priya", 3, "2026-01-09"), row("Ana", 4, "2026-01-09", { type: "recommendations" })]
  expect(savedTitles(rows, id("Ana")).map((title) => title.tmdbId)).toEqual([1, 2])
})

it("leaves private lists out of what could match", async () => {
  await accept("Priya", await invite("Ana"))
  const friend = (name: Name) => ({ id: id(name), name, photo: null })
  const before = await loadBefore(test.db, { me: friend("Ana"), friends: [friend("Priya")], rows: [row("Ana", 1, "2026-01-01"), row("Ana", 2, "2026-01-02", { id: "secret", is_public: false })] })
  expect(before).toMatchObject({ saved: 1, listId: "main", justJoined: true, latest: { title: "Film 1" }, friends: [{ name: "Priya" }] })
})

it("finds people by name, without search symbols or phone numbers", async () => {
  expect(cleanQuery("  a%(b),c*  ")).toBe("abc")
  await test.pg.query("insert into friends(user_id, friend_id, status) values ($1, $2, 'pending')", [id("Priya"), id("Ana")])
  expect(await findPeople(test.db, id("Ana"), "pri")).toEqual([{ requestId: expect.any(String), id: id("Priya"), name: "Priya", photo: null, username: "priya", status: "received" }])
  expect(await findPeople(test.db, id("Ana"), "ana")).toEqual([])
})

it("asks new people only about titles others know", () => {
  const raw = { id: 1, title: "A", poster_path: "/a.jpg", media_type: "movie", vote_count: 500 }
  expect(askable(raw)).toBe(true)
  expect([askable({ ...raw, media_type: "person" }), askable({ ...raw, adult: true }), askable({ ...raw, poster_path: null }), askable({ ...raw, vote_count: 3 })]).toEqual([false, false, false, false])
})
