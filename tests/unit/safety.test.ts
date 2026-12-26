// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js"
import { beforeAll, beforeEach, expect, it, vi } from "vitest"
import { acceptInvite, createInvite } from "@/lib/invites/server"
import { addComment, likeList } from "@/lib/lists/change"
import { loadList, loadLists } from "@/lib/lists/load"
import { loadMatch } from "@/lib/matches/load"
import { block, blockedWith, loadBlocked, report, unblock } from "@/lib/safety/server"
import { findPeople } from "@/lib/start/people"
import { testDb } from "./test-db"

const held = vi.hoisted(() => ({ db: null as unknown }))
vi.mock("@/lib/supabase/admin", () => ({ requireAdminClient: () => held.db, createAdminClient: () => held.db }))

const [ANA, MAYA, DEV] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000000${n}`)
let test: Awaited<ReturnType<typeof testDb>>
let db: SupabaseClient
const all = async <T = Record<string, unknown>>(sql: string, values: unknown[] = []) => (await test.pg.query<T>(sql, values)).rows
const listOf = async (person: string) => (await all<{ id: string }>("select id from lists where user_id = $1 and type = 'wishlist'", [person]))[0].id

beforeAll(async () => {
  test = await testDb()
  db = test.db
  held.db = db
  for (const [id, name] of [[ANA, "ana"], [MAYA, "maya"], [DEV, "dev"]]) await all("insert into auth.users(id, raw_user_meta_data) values ($1, $2)", [id, JSON.stringify({ username: name, display_name: name })])
}, 30_000)
beforeEach(async () => {
  await test.pg.exec("delete from blocks; delete from reports; delete from friends; delete from social_signals; delete from notifications; delete from invites; delete from watch_parties; update lists set is_public = true")
  await all("insert into friends(user_id, friend_id, status) values ($1, $2, 'accepted'), ($3, $1, 'accepted'), ($3, $2, 'accepted')", [ANA, MAYA, DEV])
})

it("ends the friendship and hides both people from each other", async () => {
  const [hers, mayas] = [await listOf(ANA), await listOf(MAYA)]
  await addComment(db, db, MAYA, hers, "Mean")
  await addComment(db, db, DEV, hers, "Nice")
  await likeList(db, db, MAYA, hers, true)
  expect(await block(db, ANA, MAYA)).toBe(true)
  await block(db, ANA, MAYA)

  expect(await all("select 1 from friends where $1 in (user_id, friend_id) and $2 in (user_id, friend_id)", [ANA, MAYA])).toEqual([])
  expect(await all("select 1 from friends")).toHaveLength(2)
  expect(await all("select from_user_id from notifications where user_id = $1", [ANA])).toEqual([{ from_user_id: DEV }])
  const page = (await loadList(db, ANA, hers))!
  expect(page.comments.map(({ text, mine }) => [text, mine])).toEqual([["Nice", false]])
  expect(page.likedBy).toEqual([])
  expect((await loadLists(db, ANA)).find((card) => card.id === hers)).toMatchObject({ comments: 1, likes: 0 })
  // Everyone else still sees the comment, until it is deleted.
  expect((await loadList(db, DEV, hers))!.comments).toHaveLength(2)

  for (const [me, list, name] of [[ANA, mayas, "maya"], [MAYA, hers, "ana"]]) {
    expect(await loadList(db, me, list)).toBeNull()
    expect(await addComment(db, db, me, list, "Hi")).toBe(false)
    expect(await likeList(db, db, me, list, true)).toBe(false)
    expect(await findPeople(db, me, name)).toEqual([])
  }
})

it("stops new requests and invites both ways, even straight through the database", async () => {
  await block(db, ANA, MAYA)
  for (const [from, to] of [[ANA, MAYA], [MAYA, ANA]]) {
    await expect(all("insert into friends(user_id, friend_id, status) values ($1, $2, 'pending')", [from, to])).rejects.toMatchObject({ code: "CB001" })
    expect(await acceptInvite(db, to, (await createInvite(db, from))!)).toBeNull()
  }
  await unblock(db, MAYA, ANA)
  expect(await blockedWith(db, MAYA)).toEqual(new Set([ANA]))
  await unblock(db, ANA, MAYA)
  await all("insert into friends(user_id, friend_id, status) values ($1, $2, 'pending')", [MAYA, ANA])
})

it("shows only the people I blocked, and never myself or nobody", async () => {
  await block(db, ANA, MAYA)
  expect((await loadBlocked(db, ANA)).map(({ name }) => name)).toEqual(["maya"])
  expect(await loadBlocked(db, MAYA)).toEqual([])
  expect(await block(db, ANA, ANA)).toBe(false)
  expect(await block(db, ANA, "00000000-0000-4000-8000-000000000009")).toBe(false)
})

it("keeps them apart in a group they share through a friend", async () => {
  const [{ id }] = await all<{ id: string }>("insert into watch_parties(item_id, tmdb_id, media_type, title, creator_id, status) values (gen_random_uuid(), 1, 'movie', 'Fern', $1, 'pending') returning id", [DEV])
  for (const person of [ANA, MAYA, DEV]) await all("insert into watch_party_participants(watch_party_id, user_id, status) values ($1, $2, 'accepted')", [id, person])
  const seen = async (me: string) => (await loadMatch(db, me, id))!.friends.map(({ name }) => name).sort()
  expect(await seen(ANA)).toEqual(["dev", "maya"])
  await block(db, ANA, MAYA)
  expect([await seen(ANA), await seen(MAYA), await seen(DEV)]).toEqual([["dev"], ["dev"], ["ana", "maya"]])
})

it("keeps what was said with the report, and takes the writer from the database", async () => {
  const hers = await listOf(ANA)
  await addComment(db, db, MAYA, hers, "Mean")
  const [{ id }] = await all<{ id: string }>("select id from social_signals")
  expect(await report(db, ANA, { kind: "comment", id }, "harassment")).toBe("sent")
  await all("delete from social_signals")
  expect(await report(db, ANA, { kind: "comment", id }, "harassment")).toBe("missing")
  expect(await report(db, ANA, { kind: "person", id: MAYA }, "spam")).toBe("sent")
  expect(await report(db, ANA, { kind: "list", id: await listOf(MAYA) }, "other")).toBe("sent")
  expect(await report(db, ANA, { kind: "person", id: ANA }, "spam")).toBe("missing")
  expect(await report(db, ANA, { kind: "list", id: hers }, "spam")).toBe("missing")
  const rows = await all("select kind, reporter_id, reported_id, content from reports order by kind")
  expect(rows[0]).toEqual({ kind: "comment", reporter_id: ANA, reported_id: MAYA, content: "Mean" })
  expect(rows).toHaveLength(3)
  await all("insert into reports(reporter_id, reported_id, kind, reason) select $1, $2, 'person', 'spam' from generate_series(1, 50)", [ANA, MAYA])
  expect(await report(db, ANA, { kind: "person", id: MAYA }, "spam")).toBe("too many")
})

it("is closed to the public key and to signed-in people", async () => {
  await block(db, ANA, MAYA)
  for (const role of ["anon", "authenticated"]) {
    await test.pg.exec(`set role ${role}`)
    try {
      for (const sql of ["select * from blocks", "select * from reports", "delete from blocks", `select block_person('${MAYA}', '${ANA}')`]) await expect(all(sql), `${role}: ${sql}`).rejects.toThrow(/permission denied/)
    } finally {
      await test.pg.exec("reset role")
    }
  }
})

it("holds when the blocked person asks through the app's own rules", async () => {
  await block(db, ANA, MAYA)
  await test.pg.exec("grant select, insert on friends to authenticated; set role authenticated")
  try {
    await all("select set_config('request.uid', $1, false)", [MAYA])
    await expect(all("insert into friends(user_id, friend_id, status) values ($1, $2, 'accepted')", [MAYA, ANA])).rejects.toMatchObject({ code: "CB001" })
  } finally {
    await test.pg.exec("reset role; select set_config('request.uid', '', false)")
  }
})
