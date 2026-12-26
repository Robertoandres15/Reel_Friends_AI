// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { deleteAccount } from "@/lib/account/delete"
import { testDb } from "./test-db"

const blob = vi.hoisted(() => ({ list: vi.fn(), del: vi.fn() }))
vi.mock("@vercel/blob", () => blob)

const [ANA, MAYA, DEV] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000000${n}`)
let test: Awaited<ReturnType<typeof testDb>>
let refuse = false
let admin: SupabaseClient

const all = async <T = Record<string, unknown>>(sql: string, values: unknown[] = []) => (await test.pg.query<T>(sql, values)).rows
const count = async (from: string) => Number((await all<{ n: string }>(`select count(*) n from ${from}`))[0].n)

async function group(title: string, creator: string, people: [string, string][]) {
  const [{ id }] = await all<{ id: string }>("insert into watch_parties(item_id, tmdb_id, media_type, title, creator_id, status, host_id) values (gen_random_uuid(), 1, 'tv', $1, $2, 'pending', $2) returning id", [title, creator])
  for (const [person, status] of people) await all("insert into watch_party_participants(watch_party_id, user_id, status, note) values ($1, $2, $3, 'Snacks')", [id, person, status])
  return id
}

beforeEach(async () => {
  test = await testDb()
  refuse = false
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test")
  blob.list.mockReset().mockResolvedValue({ blobs: [], hasMore: false })
  blob.del.mockReset().mockResolvedValue(undefined)
  for (const [id, name] of [[ANA, "ana"], [MAYA, "maya"], [DEV, "dev"]]) await all("insert into auth.users(id, raw_user_meta_data) values ($1, $2)", [id, JSON.stringify({ username: name, display_name: name })])
  const deleteUser = async (id: string) => {
    if (refuse) return { error: Object.assign(new Error("down"), { status: 500 }) }
    const gone = await all("delete from auth.users where id = $1 returning id", [id])
    return { error: gone.length ? null : Object.assign(new Error("User not found"), { status: 404 }) }
  }
  admin = Object.assign(test.db, { auth: { admin: { deleteUser } } }) as unknown as SupabaseClient
}, 30_000)
afterEach(() => vi.unstubAllEnvs())

it("leaves no row anywhere that points to them, and everyone else as they were", async () => {
  const [{ id: hers }] = await all<{ id: string }>("select id from lists where user_id = $1 limit 1", [ANA])
  const [{ id: his }] = await all<{ id: string }>("select id from lists where user_id = $1 limit 1", [DEV])
  await all("insert into friends(user_id, friend_id, status) values ($1, $2, 'pending'), ($3, $1, 'pending'), ($2, $3, 'pending')", [ANA, MAYA, DEV])
  // Accepting adds "became friends" to both people's activity.
  await all("update friends set status = 'accepted'")
  for (const list of [hers, his]) {
    await all("insert into list_items(list_id, tmdb_id, media_type, title) values ($1, 1, 'tv', 'Fern')", [list])
    for (const person of [ANA, MAYA]) await all("insert into social_signals(user_id, target_type, target_id, signal_type, content) values ($1, 'list', $2, 'comment', 'Hi')", [person, list])
  }
  await all("insert into notifications(user_id, from_user_id, type, title, message) values ($1, $2, 'list_like', 'a', 'a'), ($2, $1, 'list_like', 'b', 'b'), ($1, $3, 'list_like', 'c', 'c')", [MAYA, ANA, DEV])
  await all("insert into reports(reporter_id, reported_id, kind, reason) values ($1, $2, 'person', 'spam'), ($2, $1, 'person', 'spam')", [ANA, DEV])
  await all("insert into blocks(blocker_id, blocked_id) values ($1, $2), ($2, $1), ($2, $3)", [ANA, DEV, MAYA])
  await all("insert into invites(code, sender_id, accepted_by, accepted_at) values ('aaaaaaaaaa', $1, null, null), ('bbbbbbbbbb', $2, $1, now())", [ANA, MAYA])
  const party = await group("Fern", MAYA, [[ANA, "accepted"], [MAYA, "accepted"], [DEV, "accepted"]])
  for (const person of [ANA, MAYA]) await all("insert into episode_progress(watch_party_id, user_id, season_number, episode_number) values ($1, $2, 1, 1)", [party, person])

  await deleteAccount(admin, ANA)

  // Every id column in every table, so a table added later is covered too.
  const columns = await all<{ t: string; c: string }>("select format('%I.%I', table_schema, table_name) t, column_name c from information_schema.columns where data_type = 'uuid' and table_schema in ('public', 'auth')")
  expect(columns.length).toBeGreaterThan(30)
  for (const { t, c } of columns) expect(await count(`${t} where ${c} in ('${ANA}', '${hers}')`), `${t}.${c}`).toBe(0)

  expect(await count("auth.users")).toBe(2)
  expect(await count("friends")).toBe(1)
  expect(await count("list_items")).toBe(1)
  expect(await count("feed_activities where activity_type = 'became_friends'")).toBe(2)
  expect(await all("select user_id, target_id from social_signals")).toEqual([{ user_id: MAYA, target_id: his }])
  expect(await all("select title from notifications")).toEqual([{ title: "c" }])
  expect(await count("invites where accepted_at is not null")).toBe(1)
  expect(await all("select user_id from episode_progress")).toEqual([{ user_id: MAYA }])  // The report they sent stays, without their name. The one about them goes.
  expect(await all("select reporter_id, reported_id from reports")).toEqual([{ reporter_id: null, reported_id: DEV }])
  expect(await count("blocks")).toBe(1)
})

it("hands on group matches, and ends the ones with one person left", async () => {
  const kept = await group("Three of us", ANA, [[ANA, "accepted"], [MAYA, "pending"], [DEV, "accepted"]])
  await group("Two of us", ANA, [[ANA, "accepted"], [MAYA, "accepted"]])
  await deleteAccount(admin, ANA)
  expect(await all("select id, creator_id, host_id from watch_parties")).toEqual([{ id: kept, creator_id: DEV, host_id: null }])
  expect(await count("watch_party_participants")).toBe(2)
})

it("keeps a suggested time a friend picked", async () => {
  const party = await group("Fern", MAYA, [[ANA, "accepted"], [MAYA, "accepted"], [DEV, "accepted"]])
  const add = async (hours: number, voters: string[]) => {
    const [{ id }] = await all<{ id: string }>("insert into watch_times(watch_party_id, starts_at, suggested_by) values ($1, now() + $2 * interval '1 hour', $3) returning id", [party, hours, ANA])
    for (const person of voters) await all("insert into watch_time_votes(watch_time_id, user_id) values ($1, $2)", [id, person])
    return id
  }
  const picked = await add(24, [ANA, DEV])
  await add(48, [ANA])
  await deleteAccount(admin, ANA)
  expect(await all("select id, suggested_by from watch_times")).toEqual([{ id: picked, suggested_by: DEV }])
  expect(await all("select user_id from watch_time_votes")).toEqual([{ user_id: DEV }])
})

it("deletes every photo they uploaded, and nobody else's", async () => {
  blob.list.mockResolvedValueOnce({ blobs: [{ url: "one" }], hasMore: true, cursor: "next" }).mockResolvedValueOnce({ blobs: [{ url: "two" }], hasMore: false })
  await deleteAccount(admin, ANA)
  expect(blob.list.mock.calls.map(([options]) => options)).toEqual([{ prefix: `avatars/${ANA}-`, cursor: undefined }, { prefix: `avatars/${ANA}-`, cursor: "next" }])
  expect(blob.del.mock.calls).toEqual([[["one"]], [["two"]]])
})

it("keeps the account when a photo can't be deleted, so they can try again", async () => {
  blob.list.mockRejectedValueOnce(new Error("down"))
  await expect(deleteAccount(admin, ANA)).rejects.toThrow("down")
  expect(await count("auth.users")).toBe(3)
  await all("update users set avatar_url = 'https://x.public.blob.vercel-storage.com/a.png' where id = $1", [ANA])
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "")
  await expect(deleteAccount(admin, ANA)).rejects.toThrow("BLOB_READ_WRITE_TOKEN")
  expect(await count("auth.users")).toBe(3)
})

it("can be tried again after the sign-in service fails, or after it already worked", async () => {
  const [{ id: hers }] = await all<{ id: string }>("select id from lists where user_id = $1 limit 1", [ANA])
  await all("insert into social_signals(user_id, target_type, target_id, signal_type, content) values ($1, 'list', $2, 'comment', 'Hi')", [MAYA, hers])
  refuse = true
  await expect(deleteAccount(admin, ANA)).rejects.toThrow("down")
  expect(await count("social_signals")).toBe(1)
  refuse = false
  await deleteAccount(admin, ANA)
  await deleteAccount(admin, ANA)
  expect(await count("auth.users")).toBe(2)
})
