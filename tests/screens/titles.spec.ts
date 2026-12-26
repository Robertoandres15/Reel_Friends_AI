import { expect, type Page, type Route, test } from "@playwright/test"
import type { Art, Title } from "../../lib/now/types"
import type { TitleInfo, TitlePage, TitleSocial } from "../../lib/title/types"
import { LONG, match, offlineAssets, person, queue, settle, shot, signIn } from "./helpers"

const TITLE = "The Last Lighthouse Keeper of Santa Rosalía"
const STORY = "A keeper paid to watch an empty sea starts logging ships that sank a century ago. Then one of them signals back."
const ART: Record<string, Art> = {
  lighthouse: { kind: "tall", src: "/__sample/lighthouse_tall.jpg", shade: 0.5, ink: true },
  bright: { kind: "tall", src: "/__sample/white.jpg", shade: 0.65, ink: true },
  poster: { kind: "poster", src: "/__sample/domino.jpg", background: "#0B4636" },
}
const friends = [person("Maya"), person("Dev"), { ...person("Tomas"), name: "Tomás" }, person("Jo")]

const info = (change: Partial<TitleInfo> = {}): TitleInfo => ({
  key: "movie-30", tmdbId: 30, mediaType: "movie", title: TITLE, posterPath: "/p21.jpg", releaseDate: "2026-01-10", facts: "2026, 2h 08m, Mystery",
  overview: STORY, inTheaters: true, art: ART.lighthouse,
  providers: { stream: ["Hulu"], rent: ["Apple TV", "Fandango At Home"], buy: ["Apple TV", "Fandango At Home"], link: "https://www.themoviedb.org/movie/30/watch" }, ...change,
})
const none: TitleSocial = { savedBy: [], recommendedBy: [], wishlists: [{ id: "a", name: "My Wishlist", itemId: null }], recommendation: null }
const social = (change: Partial<TitleSocial> = {}): TitleSocial => ({ ...none, savedBy: friends, recommendedBy: [{ ...friends[0], note: null }], ...change })

type Body = { title?: { tmdb_id: number }; listId?: string; newList?: string; note?: string; itemId?: string }

/** A stand-in server that remembers my lists and note. */
async function openTitle(page: Page, first: TitlePage, { path = "/explore/movie?id=30", signedIn = true, iphone = true } = {}) {
  const server = { page: first, broken: false, sent: [] as (Body & { method: string })[] }
  await offlineAssets(page)
  if (signedIn) await signIn(page)
  const change = (route: Route, run: (now: TitleSocial, body: Body, method: string) => TitleSocial) => {
    const body: Body = route.request().postDataJSON()
    const method = route.request().method()
    server.sent.push({ ...body, method })
    if (server.broken) return route.fulfill({ status: 500, json: {} })
    server.page = { ...server.page, social: run(server.page.social!, body, method) }
    return route.fulfill({ json: { social: server.page.social } })
  }
  await page.route("**/api/title?*", (route) => route.fulfill({ json: server.page }))
  await page.route("**/api/title/list", (route) =>
    change(route, (now, body, method) => {
      if (method === "DELETE") {
        return { ...now, recommendation: now.recommendation?.itemId === body.itemId ? null : now.recommendation, wishlists: now.wishlists.map((list) => (list.itemId === body.itemId ? { ...list, itemId: null } : list)) }
      }
      if (body.newList) return { ...now, wishlists: [...now.wishlists, { id: "new", name: body.newList, itemId: "item-new" }] }
      const target = body.listId ?? now.wishlists[0].id
      return { ...now, wishlists: now.wishlists.map((list) => (list.id === target ? { ...list, itemId: `item-${list.id}` } : list)) }
    }),
  )
  await page.route("**/api/title/recommend", (route) => change(route, (now, body) => ({ ...now, recommendation: { itemId: "rec", note: body.note || null } })))
  await page.goto(path)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await settle(page, iphone)
  return server
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
const fits = async (page: Page, width: number) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

test("C3 matches the design, without prices", async ({ page }) => {
  await openTitle(page, { title: info(), social: social() })
  await expect(page.getByText("4 friends saved it")).toBeVisible()
  await expect(page.getByText("Maya recommends it")).toBeVisible()
  await expect(page.getByRole("link", { name: /Theater/ })).toHaveAttribute("href", /fandango\.com/)
  await expect(page.getByRole("link", { name: /Rent/ })).toHaveAttribute("href", /themoviedb\.org/)
  await expect(page.locator("body")).not.toContainText("$")
  expect(await button(page, "Back").boundingBox()).toMatchObject({ x: 14, y: 59, width: 46 })
  expect((await button(page, "Add to list").boundingBox())!.height).toBe(58)
  await shot(page, "C3")
})

test("one list saves at once, and friends who saved it make a match", async ({ page }) => {
  const server = await openTitle(page, { title: info(), social: social({ savedBy: [friends[0]] }) })
  await button(page, "Add to list").click()
  await expect(page.getByText("Saved to My Wishlist. Maya saved it too.")).toBeVisible()
  await expect(button(page, "Saved")).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole("link", { name: "Open match" })).toHaveAttribute("href", "/matches?id=movie-30")
  expect(server.sent[0]).toMatchObject({ method: "POST", title: { tmdb_id: 30 } })
  await shot(page, "title-saved")
  await button(page, "Saved").click()
  await button(page, "My Wishlist").click()
  await expect(button(page, "My Wishlist")).toHaveAttribute("aria-pressed", "false")
  await button(page, "Done").click()
  await expect(button(page, "Add to list")).toBeVisible()
})

test("several lists ask which, and a new one can be made", async ({ page }) => {
  await openTitle(page, { title: info(), social: social({ wishlists: [...none.wishlists, { id: "b", name: "With the kids", itemId: null }] }) })
  await button(page, "Add to list").click()
  await button(page, "With the kids").click()
  await expect(button(page, "With the kids")).toHaveAttribute("aria-pressed", "true")
  await page.getByLabel(/New list/).fill("Rainy days")
  await button(page, "Create").click()
  await expect(button(page, "Rainy days")).toHaveAttribute("aria-pressed", "true")
  await shot(page, "title-lists")
  await page.keyboard.press("Escape")
  await expect(button(page, "Saved")).toBeVisible()
})

test("recommending with a note, changing it and stopping", async ({ page }) => {
  const server = await openTitle(page, { title: info(), social: social() })
  await button(page, "Recommend").click()
  const sheet = page.getByRole("dialog")
  await sheet.getByLabel(/Why should they/).fill("Cried twice. Go in blind.")
  await shot(page, "title-recommend")
  server.broken = true
  await sheet.getByRole("button", { name: "Recommend" }).click()
  await expect(sheet.getByText("That didn’t go through. Try again.")).toBeVisible()
  await expect(sheet.getByLabel(/Why should they/)).toHaveValue("Cried twice. Go in blind.")
  server.broken = false
  await sheet.getByRole("button", { name: "Recommend" }).click()
  await expect(page.getByText("Your friends will see it on their Now screen.")).toBeVisible()
  await button(page, "Your note").click()
  await button(page, "Stop recommending").click()
  await expect(button(page, "Recommend")).toBeVisible()
  expect(server.sent.at(-1)).toMatchObject({ method: "DELETE", itemId: "rec" })
})

test("a friend's note is quoted, and a long story opens", async ({ page }) => {
  await openTitle(page, { title: info({ overview: `${STORY} `.repeat(4) }), social: social({ recommendedBy: [{ ...friends[1], note: "Go in blind." }] }) })
  await expect(page.getByText("Dev: “Go in blind.”")).toBeVisible()
  await button(page, "Read more").click()
  await expect(button(page, "Read more")).toHaveCount(0)
})

test("a failed save says so, and offline sends nothing", async ({ page, context }) => {
  const server = await openTitle(page, { title: info(), social: social() })
  server.broken = true
  await button(page, "Add to list").click()
  await expect(page.getByText("That didn’t go through. Try again.")).toBeVisible()
  await context.setOffline(true)
  await expect(button(page, "Add to list")).toBeDisabled()
  await expect(button(page, "Recommend")).toBeDisabled()
})

test("a shared link works signed out", async ({ page }) => {
  await openTitle(page, { title: info(), social: null }, { signedIn: false })
  await expect(page.getByText("friends saved it")).toHaveCount(0)
  await button(page, "Add to list").click()
  await expect(page).toHaveURL(/\/auth\/login/)
})

test("missing, broken and nowhere to watch", async ({ page }) => {
  await offlineAssets(page)
  await signIn(page)
  let status = 500
  const page_ = { title: info({ inTheaters: false, providers: { stream: [], rent: [], buy: [], link: null }, overview: null }), social: none }
  await page.route("**/api/title?*", (route) => route.fulfill(status === 200 ? { json: page_ } : { status, json: {} }))
  await page.goto("/explore/tv?id=30")
  await expect(page.getByRole("heading", { name: "That didn’t load" })).toBeVisible()
  status = 200
  await button(page, "Try again").click()
  await expect(page.getByText(/Not in US theaters/)).toBeVisible()
  status = 404
  await page.goto("/explore/movie?id=31")
  await expect(page.getByRole("heading", { name: "We can’t find that title" })).toBeVisible()
  await page.goto("/explore/movie?id=abc")
  await expect(page.getByRole("heading", { name: "We can’t find that title" })).toBeVisible()
})

// Everything and search

const NAMES = ["Fern", "Fernwood", "Cold Pizza, Warm Hands", LONG]
const titles = (from: number): Title[] =>
  NAMES.map((title, i) => ({ key: `movie-${from + i}`, tmdbId: from + i, mediaType: i === 1 ? "tv" : "movie", title, posterPath: i === 3 ? null : `/p${i + 2}.jpg`, releaseDate: i === 2 ? null : "2026-01-10" }))

async function openEverything(page: Page, { path = "/everything", iphone = true, answer }: { path?: string; iphone?: boolean; answer?: (route: Route, params: URLSearchParams) => unknown } = {}) {
  const asked: string[] = []
  await offlineAssets(page)
  await signIn(page)
  const data = queue()
  const [first, ...rest] = data.matches
  const tomas = { ...person("Tomas"), name: "Tomás" }
  const voting = match(21, first.title, "waiting", [[friends[0], "yes"], [friends[1], "yes"], [tomas, "waiting"], [friends[3], "waiting"]])
  await page.route("**/api/now", (route) => route.fulfill({ json: { ...data, matches: [voting, ...rest] } }))
  await page.route("**/api/search?*", (route) => {
    const params = new URL(route.request().url()).searchParams
    asked.push(params.toString())
    if (answer) return answer(route, params)
    const next = Number(params.get("page") ?? 1)
    const people = params.get("q") ? [{ id: 9, heading: "Directed by Fern Alvarez", titles: titles(200) }] : []
    return route.fulfill({ json: { titles: titles(next * 40), people: next === 1 ? people : [], page: next, more: next < 2 } })
  })
  await page.goto(path)
  await settle(page, iphone)
  return asked
}
const field = (page: Page) => page.getByRole("searchbox")

test("C10 matches the design, with search on top", async ({ page }) => {
  await openEverything(page)
  await expect(page.getByRole("heading", { name: "3 matches" })).toBeVisible()
  await expect(page.getByText("Needs your vote")).toBeVisible()
  expect((await page.locator('a[href*="movie-21"]').boundingBox())!.height).toBe(73)
  await settle(page)
  await shot(page, "C10")
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(852)
})

test("typing searches once, more loads, and Back returns to the results", async ({ page }) => {
  const asked = await openEverything(page)
  await field(page).pressSequentially("fern", { delay: 30 })
  await expect(page.getByRole("heading", { name: "Results for “fern”" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Directed by Fern Alvarez" })).toBeVisible()
  await expect(page.getByText("2026, Series")).toBeVisible()
  await settle(page)
  await shot(page, "search")
  await button(page, "Show more").click()
  await expect(page.getByText("2026, Series")).toHaveCount(2)
  await expect(button(page, "Show more")).toHaveCount(0)
  expect(asked).toEqual(["q=fern", "q=fern&page=2"])

  await page.route("**/api/title?*", (route) => route.fulfill({ json: { title: info(), social: none } }))
  await page.getByRole("link", { name: "Fern 2026, Movie" }).first().click()
  await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible()
  await button(page, "Back").click()
  await expect(field(page)).toHaveValue("fern")
  await expect(page.getByRole("heading", { name: "Results for “fern”" })).toBeVisible()
  await button(page, "Clear search").click()
  await expect(page.getByRole("heading", { name: "3 matches" })).toBeVisible()
  await expect(field(page)).toBeFocused()
})

test("filters browse, and stay in the address", async ({ page }) => {
  const asked = await openEverything(page)
  await button(page, "Browse with filters").click()
  await page.getByLabel("Genre").selectOption("horror")
  await page.getByLabel("Streaming on").selectOption("8")
  await shot(page, "filters")
  await button(page, "Show titles").click()
  await expect(page.getByRole("heading", { name: "Horror, Netflix" })).toBeVisible()
  await expect(page).toHaveURL(/genre=horror/)
  expect(asked[0]).toBe("genre=horror&service=8&sort=popular")
  await settle(page)
  await shot(page, "browse")
  await field(page).fill("fern")
  await field(page).press("Enter")
  await expect(page.getByRole("heading", { name: "Results for “fern”" })).toBeVisible()
  expect(asked.at(-1)).toBe("q=fern")
})

test("nothing found, and a failed search can be retried", async ({ page }) => {
  let broken = true
  await openEverything(page, { path: "/everything?q=zzz", answer: (route) => (broken ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: { titles: [], people: [], page: 1, more: false } })) })
  await expect(page.getByText("Search isn’t working right now.")).toBeVisible()
  broken = false
  await button(page, "Try again").click()
  await expect(page.getByText(/Nothing found/)).toBeVisible()
  await shot(page, "search-empty")
})

test("the old Explore address opens Search", async ({ page }) => {
  await openEverything(page, { path: "/explore" })
  await expect(page).toHaveURL(/\/search$/)
})

const me = (page: Page, matches = 3) => page.route("**/api/me", (route) => route.fulfill({ json: { me: person("You"), matches, unread: 0, requests: 0 } }))

test("Search is in the menu, and has titles to browse before typing", async ({ page }) => {
  await me(page)
  const asked = await openEverything(page)
  await page.getByRole("link", { name: "Search", exact: true }).click()
  await expect(page).toHaveURL(/\/search$/)
  await expect(page.getByRole("link", { name: "Search", exact: true })).toHaveAttribute("aria-current", "page")
  for (const name of ["Popular movies", "Popular series", "In theaters now", "Genres"]) await expect(page.getByRole("heading", { name })).toBeVisible()
  expect([...asked].sort()).toEqual(["type=movie", "type=tv&language=en", "when=theaters"])
  await settle(page)
  await shot(page, "discover")

  await page.getByRole("link", { name: "See all: Popular series" }).click()
  await expect(page.getByRole("heading", { name: "Series, In English", exact: true })).toBeVisible()
  await page.goBack()
  await page.getByRole("link", { name: "Horror" }).click()
  await expect(page.getByRole("heading", { name: "Horror", exact: true })).toBeVisible()
  await field(page).fill("fern")
  await expect(page.getByRole("heading", { name: "Results for “fern”" })).toBeVisible()
  await expect(page).toHaveURL(/\/search\?q=fern$/)
  await button(page, "Clear search").click()
  await expect(page.getByRole("heading", { name: "Popular movies" })).toBeVisible()
})

test("one row that fails leaves the others, and can be retried", async ({ page }) => {
  let broken = true
  await me(page)
  await openEverything(page, { path: "/search", answer: (route, params) => (broken && params.get("type") === "tv" ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: { titles: params.get("when") ? [] : titles(40), people: [], page: 1, more: false } })) })
  await expect(page.getByText("These didn’t load.")).toHaveCount(1)
  await expect(page.getByRole("heading", { name: "In theaters now" })).toHaveCount(0)
  await shot(page, "discover-failed")
  broken = false
  await button(page, "Try again: Popular series").click()
  await expect(page.getByText("These didn’t load.")).toHaveCount(0)
})

for (const [width, height] of [[320, 568], [375, 667], [768, 1024], [1440, 900]]) {
  test(`the menu and Search fit ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await me(page, 12)
    await openEverything(page, { path: "/search", iphone: false })
    await expect(page.getByRole("link", { name: "Matches, 12 waiting" })).toBeVisible()
    await fits(page, width)
    const boxes = await page.getByRole("navigation", { name: "Main" }).getByRole("link").evaluateAll((links) => links.map((link) => link.getBoundingClientRect()).filter((box) => box.width).map(({ left, right, width: w, height: h }) => ({ left, right, w, h })))
    for (const [i, box] of boxes.entries()) {
      expect(Math.min(box.w, box.h)).toBeGreaterThanOrEqual(44)
      expect(box.right).toBeLessThanOrEqual(width)
      if (i) expect(box.left).toBeGreaterThanOrEqual(boxes[i - 1].right)
    }
    await shot(page, `discover-${width}`)
  })
}

for (const [width, height] of [[375, 667], [393, 852], [768, 1024], [1440, 900]]) {
  test(`Everything and search fit ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openEverything(page, { iphone: false })
    await expect(page.getByRole("heading", { name: "4 for you" })).toBeVisible()
    await fits(page, width)
    await shot(page, `everything-${width}`)
    await page.goto("/everything?q=fern")
    await expect(page.getByRole("link", { name: LONG }).last()).toBeVisible()
    await fits(page, width)
  })
  for (const [name, art] of Object.entries(ART)) {
    test(`title over ${name} fits ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      const long = name !== "lighthouse"
      await openTitle(page, { title: info({ art, title: long ? LONG : TITLE }), social: social() }, { iphone: false })
      await fits(page, width)
      await shot(page, `title-${width}-${name}`)
      const heading = (await page.getByRole("heading", { level: 1 }).boundingBox())!
      const back = (await button(page, "Back").boundingBox())!
      await expect(button(page, "Add to list")).toBeInViewport({ ratio: 1 })
      await expect(button(page, "Recommend")).toBeInViewport({ ratio: 1 })
      expect(heading.y).toBeGreaterThan(back.y + back.height)
      for (const target of await page.locator("[data-stage] button:visible, [data-stage] a:visible").all()) {
        const size = (await target.boundingBox())!
        expect(Math.min(size.width, size.height), await target.innerText()).toBeGreaterThanOrEqual(44)
      }
    })
  }
}
