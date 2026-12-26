// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { addComment, changeList, createList, deleteList, likeList, removeComment, restoreItem, shareList } from "@/lib/lists/change"
import { loadList, loadLists } from "@/lib/lists/load"
import { listChange, newList, oldItem } from "@/lib/lists/schema"
import { listLine, nextLine } from "@/lib/lists/words"
import { addToList, removeItem } from "@/lib/title/change"
import { testDb } from "./test-db"

const held = vi.hoisted(() => ({ db: null as unknown }))
vi.mock("@/lib/supabase/admin", () => ({ requireAdminClient: () => held.db, createAdminClient: () => held.db }))
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const [me, maya, dev, stranger] = [1, 2, 3, 4].map(id)
const film = (n: number) => ({ tmdb_id: n, media_type: "movie" as const, title: `Film ${n}`, poster_path: null, release_date: "2026-01-10" })

describe("words", () => {
  const list = { id: "a", name: "Date night, no crying.", type: "wishlist" as const, isPublic: false }
  it("says who can see it", () => {
    expect(listLine({ ...list, isPublic: true }, 14)).toBe("Public wishlist, 14 titles")
    expect(listLine(list, 1)).toBe("Private wishlist, 1 title")
    expect(listLine({ ...list, isPublic: true, type: "recommendations" }, 0, "Dev")).toBe("Dev’s recommendations, 0 titles")
    expect(nextLine(list, 9)).toBe("Next: Date night, no crying. Private, 9 titles")
  })
  it("checks what is sent", () => {
    expect(newList.safeParse({ name: "  ", type: "wishlist", isPublic: true }).success).toBe(false)
    expect(listChange.safeParse({ listId: me, name: "x".repeat(90), isPublic: true }).success).toBe(true)
    expect(oldItem.safeParse({ listId: me, title: film(1), note: null, addedAt: "2026-01-10T10:00:00.123456+00:00" }).success).toBe(true)
  })
})

describe("lists", () => {
  let test: Awaited<ReturnType<typeof testDb>>
  let db: SupabaseClient
  let list: string
  const notices = async () => (await test.pg.query<{ type: string; user_id: string; message: string }>("select type, user_id, message from notifications order by created_at")).rows

  /** The test database rounds to milliseconds, so rows made together need clear times. */
  const spread = () =>
    test.pg.exec(`update lists l set created_at = '2026-01-01'::timestamptz + o.n * interval '1 minute' from (select id, row_number() over (order by created_at, ctid) n from lists) o where o.id = l.id;
      update list_items set added_at = '2026-01-01'::timestamptz + tmdb_id * interval '1 minute';
      update social_signals s set created_at = '2026-01-01'::timestamptz + o.n * interval '1 minute' from (select id, row_number() over (order by created_at, ctid) n from social_signals) o where o.id = s.id`)

  beforeAll(async () => {
    test = await testDb()
    db = test.db
    held.db = db
    for (const [person, name] of [[me, "Ana"], [maya, "Maya"], [dev, "Dev"], [stranger, "Stranger"]])
      await test.pg.query("insert into auth.users(id, raw_user_meta_data) values ($1, $2)", [person, JSON.stringify({ username: name.toLowerCase(), display_name: name })])
    for (const [a, b, status] of [[me, maya, "accepted"], [dev, me, "accepted"], [stranger, me, "pending"]])
      await test.pg.query("insert into friends(user_id, friend_id, status) values ($1, $2, $3)", [a, b, status])
  }, 30_000)
  beforeEach(async () => {
    await test.pg.exec("delete from social_signals; delete from notifications; delete from lists")
    list = await createList(db, me, { name: "Scary", type: "wishlist", isPublic: true })
  })

  it("counts the same on both screens", async () => {
    await createList(db, me, { name: "Good ones", type: "recommendations", isPublic: true })
    await createList(db, me, { name: "Second", type: "wishlist", isPublic: false })
    for (let n = 1; n <= 14; n++) await addToList(db, me, film(n), { listId: list })
    await likeList(db, db, maya, list, true)
    await addComment(db, db, maya, list, "First")
    await addComment(db, db, dev, list, "Film 1 is NOT funny")
    await spread()
    const cards = await loadLists(db, me)
    expect(cards.map((card) => [card.name, card.isPublic, card.count])).toEqual([["Scary", true, 14], ["Second", false, 0], ["Good ones", true, 0]])
    const page = (await loadList(db, me, list))!
    expect(page.items).toHaveLength(cards[0].count)
    expect(cards[0]).toMatchObject({ likes: 1, comments: 2, latest: { person: { name: "Dev" }, text: "Film 1 is NOT funny" } })
    expect(cards[0].titles[0].title).toBe("Film 14")
    expect(page.friends.map((friend) => friend.name)).toEqual(["Dev", "Maya"])
  })

  it("reads past 1,000 rows", async () => {
    await test.pg.query("insert into list_items(list_id, tmdb_id, media_type, title) select $1, n, 'movie', 'Film ' || n from generate_series(1, 1005) n", [list])
    expect((await loadLists(db, me))[0].count).toBe(1005)
  })

  it("keeps private lists to their owner, friends included", async () => {
    await addToList(db, me, film(1), { listId: list })
    expect(await loadList(db, stranger, list)).toMatchObject({ mine: false, friends: [], owner: { name: "Ana" } })
    expect(await changeList(db, me, list, { name: "Mine", isPublic: false })).toBe(true)
    expect(await loadList(db, maya, list)).toBeNull()
    expect(await likeList(db, db, maya, list, true)).toBe(false)
    expect(await addComment(db, db, maya, list, "Hi")).toBe(false)
    expect(await shareList(db, db, me, list, [maya])).toBe(false)
    expect(await loadList(db, me, list)).toMatchObject({ name: "Mine", isPublic: false, mine: true })
  })

  it("changes and deletes only my own", async () => {
    expect(await changeList(db, maya, list, { name: "Hacked", isPublic: true })).toBe(false)
    expect(await deleteList(db, db, maya, list)).toBe(false)
    await addComment(db, db, maya, list, "Hi")
    await addToList(db, me, film(1), { listId: list })
    expect(await deleteList(db, db, me, list)).toBe(true)
    for (const table of ["lists", "list_items", "social_signals"]) expect((await test.pg.query(`select 1 from ${table}`)).rows).toHaveLength(0)
  })

  it("puts a removed title back with its note and place", async () => {
    for (const n of [1, 2]) await addToList(db, me, film(n), { listId: list })
    await test.pg.exec("update list_items set note = 'Go in blind' where tmdb_id = 1")
    await spread()
    const before = (await loadList(db, me, list))!.items
    const old = before[1]
    await removeItem(db, me, old.itemId)
    const back = { ...film(1), note: old.note, added_at: old.addedAt }
    expect(await restoreItem(db, maya, list, back)).toBe(false)
    expect(await restoreItem(db, me, list, back)).toBe(true)
    expect(await restoreItem(db, me, list, back)).toBe(true)
    expect((await loadList(db, me, list))!.items.map(({ title, note }) => [title, note])).toEqual(before.map(({ title, note }) => [title, note]))
  })

  it("likes once, tells the owner once, by name", async () => {
    for (const liked of [true, true, false, true]) await likeList(db, db, maya, list, liked)
    await likeList(db, db, me, list, true)
    const page = (await loadList(db, maya, list))!
    expect(page.liked).toBe(true)
    // These can share a millisecond here, so order isn't checked.
    expect(page.likedBy.map((person) => person.name).sort()).toEqual(["Ana", "Maya"])
    expect(await notices()).toEqual([{ type: "list_like", user_id: me, message: 'Maya liked your list "Scary"' }])
  })

  it("lets writers delete their comments, and owners any on their list", async () => {
    await addComment(db, db, maya, list, "One")
    await addComment(db, db, dev, list, "Two")
    await spread()
    const seen = (await loadList(db, maya, list))!.comments
    expect(seen.map((comment) => comment.canDelete)).toEqual([true, false])
    await removeComment(db, db, maya, list, seen[1].id)
    expect((await loadList(db, me, list))!.comments).toHaveLength(2)
    await removeComment(db, db, maya, list, seen[0].id)
    await removeComment(db, db, me, list, seen[1].id)
    expect((await loadList(db, me, list))!.comments).toHaveLength(0)
  })

  it("shares with accepted friends only, and says when it fails", async () => {
    expect(await shareList(db, db, me, list, [stranger])).toBe(false)
    expect(await shareList(db, db, maya, list, [me])).toBe(false)
    expect(await shareList(db, db, me, list, [maya, stranger])).toBe(true)
    expect(await notices()).toMatchObject([{ type: "list_shared", user_id: maya }])
    const broken = { from: () => ({ insert: async () => ({ error: new Error("down") }) }) } as unknown as SupabaseClient
    await expect(shareList(db, broken, me, list, [maya])).rejects.toThrow("down")
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect(await addComment(db, broken, maya, list, "Still posted")).toBe(true)
  })
})
