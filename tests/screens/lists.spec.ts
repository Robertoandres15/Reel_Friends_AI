import { expect, type Page, type Route, test } from "@playwright/test"
import type { ListCard, ListItem, ListPage } from "../../lib/lists/types"
import type { Art } from "../../lib/now/types"
import { LONG, offlineAssets, person, settle, shot, signIn } from "./helpers"

const you = person("You")
const [maya, dev, jo] = [person("Maya"), person("Dev"), person("Jo")]
const FERN: Art = { kind: "tall", src: "/__sample/fern_tall.jpg", shade: 0, ink: false }
const ARTS: Record<string, Art> = {
  fern: FERN,
  bright: { kind: "tall", src: "/__sample/white.jpg", shade: 0.65, ink: true },
  poster: { kind: "poster", src: "/__sample/domino.jpg", background: "#0B4636" },
}

// Poster numbers that helpers.ts maps to the sample art; 8 is added below.
const item = (id: number, title: string, note: string | null = null): ListItem => ({
  key: `movie-${id}`, tmdbId: id, mediaType: "movie", title, posterPath: `/p${id}.jpg`, releaseDate: "2026-01-10", itemId: `item-${id}`, note, addedAt: "2026-01-10T10:00:00+00:00",
})
const scary = [item(2, "Fern"), item(4, "The Understudy’s Knife"), item(8, "Grandma Runs the Numbers"), item(1, "Everyone We Know Is on the Moon")]
const card = (id: string, name: string, change: Partial<ListCard> = {}): ListCard => ({
  id, name, type: "wishlist", isPublic: true, count: 9, titles: scary, likes: 0, comments: 0, latest: null, ...change,
})
const lists = (change: Partial<ListCard> = {}) => [
  card("a", "Scary, but make it funny", { count: 14, likes: 23, comments: 6, latest: { person: dev, text: "Fern is NOT funny" }, ...change }),
  card("b", "Date night, no crying", { isPublic: false, titles: [item(11, "Double Nine")] }),
  card("c", "Rainy days", { count: 0, titles: [] }),
  card("d", "My Recommendations", { type: "recommendations", count: 1 }),
  card("e", LONG, { type: "recommendations", count: 3 }),
]
const open = (change: Partial<ListPage> = {}): ListPage => ({
  id: "a", name: "Scary, but make it funny", type: "wishlist", isPublic: true, description: null, owner: you, mine: true, items: scary, liked: false, likedBy: [maya, jo],
  comments: [
    { id: "c1", person: maya, text: "Adding all of these.", at: "2026-01-11T10:00:00Z", mine: false, canDelete: true },
    { id: "c2", person: dev, text: "Fern is NOT funny", at: "2026-01-12T10:00:00Z", mine: false, canDelete: true },
  ],
  friends: [dev, jo, maya], ...change,
})

type Sent = { method: string; path: string; body: Record<string, unknown> }

async function start(page: Page, path: string, { cards = lists(), list = open() as ListPage | null, art = FERN, iphone = true } = {}) {
  const server = { list, cards, broken: false, sent: [] as Sent[] }
  await offlineAssets(page)
  await page.route("https://image.tmdb.org/**/p8.jpg", (route) => route.fulfill({ path: "design/sample-art/grandma.jpg" }))
  await signIn(page)
  await page.route("**/api/titles?*", (route) => {
    const keys = new URL(route.request().url()).searchParams.get("keys")!.split(",")
    return route.fulfill({ json: { details: Object.fromEntries(keys.map((key) => [key, { facts: null, inTheaters: false, art: key === "movie-11" ? ARTS.poster : art }])) } })
  })
  const answer = (route: Route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    if (method === "GET") {
      if (server.broken) return route.fulfill({ status: 500, json: {} })
      if (!url.searchParams.has("id")) return route.fulfill({ json: { me: you, matches: 3, lists: server.cards } })
      return server.list ? route.fulfill({ json: { list: server.list } }) : route.fulfill({ status: 404, json: {} })
    }
    const body = request.postDataJSON()
    server.sent.push({ method, path: url.pathname, body })
    if (server.broken) return route.fulfill({ status: 500, json: {} })
    const now = server.list!
    const next: Record<string, () => Partial<ListPage>> = {
      "PATCH /api/list": () => ({ name: body.name, isPublic: body.isPublic }),
      "PUT /api/list/like": () => ({ liked: body.liked, likedBy: body.liked ? [...now.likedBy, you] : now.likedBy.filter((each) => each.id !== you.id) }),
      "POST /api/list/comment": () => ({ comments: [...now.comments, { id: "new", person: you, text: body.text, at: "2026-01-13T10:00:00Z", mine: true, canDelete: true }] }),
      "DELETE /api/list/comment": () => ({ comments: now.comments.filter((each) => each.id !== body.commentId) }),
      "DELETE /api/list/item": () => ({ items: now.items.filter((each) => each.itemId !== body.itemId) }),
      "POST /api/list/item": () => ({ items: scary }),
    }
    const change = next[`${method} ${url.pathname}`]
    if (!change) return route.fulfill({ json: { ok: true, id: "a" } })
    server.list = { ...now, ...change() }
    return route.fulfill({ json: { list: server.list } })
  }
  await page.route((url) => url.pathname === "/api/list" || url.pathname.startsWith("/api/list/"), answer)
  await page.goto(path)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await settle(page, iphone)
  return server
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name })
const fits = async (page: Page, width: number) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
const bigTargets = async (page: Page) => {
  for (const target of await page.locator("[data-stage] button:visible, [data-stage] a:visible").all()) {
    const size = (await target.boundingBox())!
    expect(Math.min(size.width, size.height), (await target.getAttribute("aria-label")) ?? (await target.innerText())).toBeGreaterThanOrEqual(44)
  }
}

test("C4 matches the design", async ({ page }) => {
  await start(page, "/lists", { cards: lists().filter((list) => list.id !== "e").concat(card("e", "More", { type: "recommendations" })) })
  await expect(page.getByText("Public wishlist, 14 titles", { exact: true })).toBeVisible()
  await expect(page.getByText("Next: Date night, no crying. Private, 9 titles")).toBeVisible()
  await expect(page.getByText("“Fern is NOT funny”")).toBeVisible()
  await expect(page.getByRole("link", { name: "Matches, 3 waiting" })).toBeVisible()
  await expect(page.locator("[data-stage] img[src*='fern_tall']")).toBeVisible()
  await settle(page)
  await shot(page, "C4")
  expect((await heading(page, "Scary, but make it funny").boundingBox())!.y).toBeCloseTo(128, 0)
  expect((await page.getByRole("list", { name: "Newest titles" }).boundingBox())!.y).toBeCloseTo(366, -1)
  expect((await page.getByRole("link", { name: "Open list" }).boundingBox())!.y).toBeCloseTo(684, -1)
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(852)
})

test("moves through lists by button, swipe and menu, and Back returns to the same one", async ({ page }) => {
  await start(page, "/lists")
  await expect(button(page, "Previous list")).toBeDisabled()
  await button(page, "Next list").click()
  await expect(heading(page, "Date night, no crying")).toBeVisible()
  await expect(page.getByText("Private wishlist, 9 titles", { exact: true })).toBeVisible()
  await settle(page)
  await shot(page, "lists-private")
  await page.mouse.move(300, 300)
  await page.mouse.down()
  await page.mouse.move(100, 300, { steps: 6 })
  await page.mouse.up()
  await expect(heading(page, "Rainy days")).toBeVisible()
  await expect(page.getByText(/Nothing in it yet/)).toBeVisible()
  await page.getByRole("link", { name: "Open list" }).click()
  await expect(page).toHaveURL(/detail\?id=c/)
  await button(page, "Back").click()
  await expect(heading(page, "Rainy days")).toBeVisible()
  await button(page, "Previous list").click()
  await expect(heading(page, "Date night, no crying")).toBeVisible()
  await page.getByRole("button", { name: /See all your lists/ }).click()
  await settle(page)
  await shot(page, "lists-all")
  await page.getByRole("button", { name: /My Recommendations/ }).click()
  await expect(heading(page, "My Recommendations")).toBeVisible()
})

test("a swipe right on the first list stays, and the last leads to a new one", async ({ page }) => {
  const server = await start(page, "/lists?at=e")
  await expect(page.getByText("Next: a new list")).toBeVisible()
  await button(page, "New list").click()
  await expect(button(page, "Create list")).toBeDisabled()
  await page.getByLabel("Name").fill("Rainy days")
  await page.getByText("Private", { exact: true }).click()
  await settle(page)
  await shot(page, "lists-new")
  server.broken = true
  await button(page, "Create list").click()
  await expect(page.getByText("The list wasn’t created. Try again.")).toBeVisible()
  server.broken = false
  await button(page, "Create list").click()
  await expect(page).toHaveURL(/detail\?id=a/)
  expect(server.sent[1]).toMatchObject({ method: "POST", body: { name: "Rainy days", type: "wishlist", isPublic: false } })
  await page.goto("/lists")
  await expect(heading(page, "Scary, but make it funny")).toBeVisible()
  await page.mouse.move(100, 300)
  await page.mouse.down()
  await page.mouse.move(320, 300, { steps: 6 })
  await page.mouse.up()
  await expect(heading(page, "Scary, but make it funny")).toBeVisible()
})

test("no lists yet, and a failed load can be retried", async ({ page }) => {
  await start(page, "/lists", { cards: [] })
  await expect(heading(page, "No lists yet")).toBeVisible()
  await shot(page, "lists-empty")
  await page.unroute((url) => url.pathname === "/api/list")
  const server = await start(page, "/lists")
  server.broken = true
  await page.reload()
  await expect(heading(page, "That didn’t load")).toBeVisible()
  server.broken = false
  await button(page, "Try again").click()
  await expect(heading(page, "Scary, but make it funny")).toBeVisible()
})

test("removing a title can be undone", async ({ page }) => {
  const server = await start(page, "/lists/detail?id=a")
  await shot(page, "list-open")
  await bigTargets(page)
  await button(page, "Remove Fern").click()
  await expect(page.getByText("Public wishlist, 3 titles")).toBeVisible()
  await shot(page, "list-removed")
  await button(page, "Undo").click()
  await expect(page.getByText("Public wishlist, 4 titles")).toBeVisible()
  expect(server.sent.at(-1)).toMatchObject({ method: "POST", path: "/api/list/item", body: { title: { tmdb_id: 2 }, addedAt: scary[0].addedAt } })
  server.broken = true
  await button(page, "Remove Fern").click()
  await expect(page.getByText("That didn’t go through. Try again.")).toBeVisible()
  await expect(page.getByText("Public wishlist, 4 titles")).toBeVisible()
})

test("comments open from Lists, and can be added and deleted", async ({ page }) => {
  const server = await start(page, "/lists")
  await page.getByRole("link", { name: "6 comments" }).click()
  const sheet = page.getByRole("dialog")
  await expect(sheet.getByText("Maya and Jo liked it.")).toBeVisible()
  await settle(page)
  await shot(page, "list-comments")
  server.broken = true
  await sheet.getByLabel("Add a comment").fill("It is a little funny")
  await sheet.getByRole("button", { name: "Send" }).click()
  await expect(sheet.getByText("That didn’t go through. Try again.")).toBeVisible()
  await expect(sheet.getByLabel("Add a comment")).toHaveValue("It is a little funny")
  server.broken = false
  await sheet.getByRole("button", { name: "Send" }).click()
  await expect(sheet.getByText("It is a little funny")).toBeVisible()
  await expect(sheet.getByLabel("Add a comment")).toHaveValue("")
  await sheet.getByRole("button", { name: "Delete the comment by Dev" }).click()
  await expect(sheet.getByText("Fern is NOT funny")).toBeVisible()
  await sheet.getByRole("button", { name: "Confirm deleting the comment by Dev" }).click()
  await expect(sheet.getByText("Fern is NOT funny")).toHaveCount(0)
  await page.keyboard.press("Escape")
  await expect(button(page, "2 comments")).toBeVisible()
})

/** Stands in for the report and block endpoints. */
async function safety(page: Page) {
  const calls: { method: string; path: string; body: unknown }[] = []
  const state = { broken: false, calls }
  await page.route("**/api/safety/*", (route) => {
    const request = route.request()
    calls.push({ method: request.method(), path: new URL(request.url()).pathname, body: request.postDataJSON() })
    return route.fulfill({ status: state.broken ? 500 : 200, json: { ok: true } })
  })
  return state
}

test("a comment can be reported, and its writer blocked", async ({ page }) => {
  const server = await start(page, "/lists/detail?id=a")
  const sent = await safety(page)
  await button(page, "2 comments").click()
  const sheet = page.getByRole("dialog")
  await expect(sheet.getByRole("button", { name: "Report or block Maya" })).toBeVisible()
  await settle(page)
  await shot(page, "safety-comments")
  await sheet.getByRole("button", { name: "Report or block Dev" }).click()
  await sheet.getByRole("button", { name: "Report this comment" }).click()
  await expect(sheet.getByRole("button", { name: "Send report" })).toBeDisabled()
  await sheet.getByLabel("Bullying or harassment").check()
  await shot(page, "safety-report")
  sent.broken = true
  await sheet.getByRole("button", { name: "Send report" }).click()
  await expect(sheet.getByText("That didn’t go through. Try again.")).toBeVisible()
  sent.broken = false
  await sheet.getByRole("button", { name: "Send report" }).click()
  await expect(sheet.getByText(/We’ll look into it/)).toBeVisible()
  expect(sent.calls.at(-1)).toEqual({ method: "POST", path: "/api/safety/report", body: { kind: "comment", id: "c2", reason: "harassment" } })
  await sheet.getByRole("button", { name: "Block Dev too" }).click()
  await shot(page, "safety-block")
  server.list = open({ comments: open().comments.slice(0, 1) })
  await sheet.getByRole("button", { name: "Block", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Likes and comments" })).toBeVisible()
  await expect(sheet.getByText("Fern is NOT funny")).toHaveCount(0)
  expect(sent.calls.at(-1)).toEqual({ method: "POST", path: "/api/safety/block", body: { person: "dev" } })
})

test("a friend's list can be reported, and blocking them leaves it", async ({ page }) => {
  await start(page, "/lists/detail?id=a", { list: open({ mine: false, owner: maya, friends: [] }) })
  const sent = await safety(page)
  await bigTargets(page)
  await button(page, "Report or block").click()
  await expect(button(page, "Report this list")).toBeVisible()
  await button(page, "Block Maya").click()
  await button(page, "Block").click()
  await page.waitForURL("**/friends")
  expect(sent.calls).toEqual([{ method: "POST", path: "/api/safety/block", body: { person: "maya" } }])
})

test("the report panel fits a small phone with a very long name", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await start(page, "/lists/detail?id=a", { list: open({ mine: false, owner: { ...maya, name: LONG }, friends: [] }), iphone: false })
  await button(page, "Report or block").click()
  await button(page, "Report this list").click()
  await page.getByLabel("Something else").check()
  await button(page, "Send report").scrollIntoViewIfNeeded()
  await expect(button(page, "Send report")).toBeInViewport()
  await shot(page, "safety-small")
  await fits(page, 320)
})

test("editing, sharing and deleting my list", async ({ page }) => {
  const server = await start(page, "/lists/detail?id=a")
  await button(page, "Share list").click()
  await button(page, "Dev").click()
  await button(page, "Maya").click()
  await shot(page, "list-share")
  await button(page, "Send to 2 friends").click()
  await expect(page.getByText("Sent to Dev and Maya.")).toBeVisible()
  expect(server.sent[0].body).toEqual({ listId: "a", people: ["dev", "maya"] })

  await button(page, "Edit list").click()
  await page.getByText("Private", { exact: true }).click()
  await shot(page, "list-edit")
  await button(page, "Save").click()
  await expect(page.getByText("Private wishlist, 4 titles")).toBeVisible()
  await expect(button(page, "Share list")).toHaveCount(0)

  await button(page, "Edit list").click()
  await button(page, "Delete list").click()
  await expect(page.getByText(/Its 4 titles, likes and comments go too/)).toBeVisible()
  await expect(button(page, "Keep it")).toBeFocused()
  await shot(page, "list-delete")
  expect(server.sent.some((each) => each.method === "DELETE")).toBe(false)
  await button(page, "Delete list").click()
  await expect(page).toHaveURL(/\/lists$/)
})

test("a friend's list can be liked but not changed", async ({ page, context }) => {
  const list = open({ mine: false, owner: dev, friends: [], items: [item(2, "Fern", "Go in blind."), item(4, "The Understudy’s Knife")], description: "Laugh, then sleep with the lights on.", type: "recommendations" })
  await start(page, "/lists/detail?id=a", { list })
  await expect(page.getByText("Dev’s recommendations, 2 titles")).toBeVisible()
  await expect(page.getByText("“Go in blind.”")).toBeVisible()
  for (const name of ["Edit list", "Share list", "Remove Fern"]) await expect(button(page, name)).toHaveCount(0)
  await button(page, "Like, 2").click()
  await expect(button(page, "Like, 3")).toHaveAttribute("aria-pressed", "true")
  await shot(page, "list-friend")
  await context.setOffline(true)
  await expect(button(page, "Like, 3")).toBeDisabled()
})

test("a private or deleted list says so, and an empty one offers titles", async ({ page }) => {
  await start(page, "/lists/detail?id=a", { list: null })
  await expect(heading(page, "We can’t find that list")).toBeVisible()
  await page.unroute((url) => url.pathname === "/api/list")
  await start(page, "/lists/detail?id=a", { list: open({ items: [], comments: [], likedBy: [] }) })
  await expect(page.getByRole("link", { name: "Add titles" })).toHaveAttribute("href", "/search")
})

for (const [width, height] of [[375, 667], [393, 852], [768, 1024], [1440, 900]]) {
  for (const [name, art] of Object.entries(ARTS)) {
    test(`Lists over ${name} fits ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await start(page, "/lists", { art, iphone: false, cards: lists(name === "fern" ? {} : { name: LONG, latest: { person: dev, text: LONG } }) })
      await expect(page.locator("[data-card]")).toBeVisible()
      await page.waitForTimeout(100)
      await fits(page, width)
      await shot(page, `lists-${width}-${name}`)
      await bigTargets(page)
      await expect(page.getByRole("link", { name: "Open list" })).toBeInViewport({ ratio: 1 })
    })
  }
  test(`the open list fits ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await start(page, "/lists/detail?id=a", { iphone: false, list: open({ name: LONG, items: [item(2, LONG, LONG), ...scary.slice(1)] }) })
    await fits(page, width)
    await shot(page, `list-${width}`)
  })
}
