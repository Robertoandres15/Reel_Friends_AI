import { expect, type Page, type Route, test } from "@playwright/test"
import type { BeforeMatch } from "../../lib/matches/types"
import type { Art, Title } from "../../lib/now/types"
import type { StartResponse } from "../../lib/start/types"
import { LONG, offlineAssets, person, settle, shot, signIn } from "./helpers"

const CODE = "abcdefgh23"
const title = (tmdbId: number, name: string): Title => ({ key: `movie-${tmdbId}`, tmdbId, mediaType: "movie", title: name, posterPath: `/p${tmdbId}.jpg`, releaseDate: null })
const FILMS = [title(21, "The Last Lighthouse Keeper of Santa Rosalía"), title(1, "Everyone We Know Is on the Moon"), title(4, "The Understudy’s Knife"), title(2, "Fern"), title(13, "Saltwater Motel"), title(3, "Cold Pizza, Warm Hands"), title(11, "Double Nine"), title(12, "Sub")]
const NEXT = [title(14, "Night Shift at the Aquarium"), title(5, "Bad Kite"), title(6, "Cactus Season")]
const tall = (name: string, ink = false): Art => ({ kind: "tall", src: `/__sample/${name}.jpg`, shade: name === "white" && !ink ? 0.65 : 0, ink })
const POSTER: Art = { kind: "poster", src: "/__sample/pizza.jpg", background: "#3a2a1c" }

function day(saved: number, change: Partial<StartResponse> = {}, art: Art = tall("aquarium_tall", true)): StartResponse {
  return {
    me: person("You"), saved: FILMS.slice(0, saved), requests: [], friends: [], page: 1, more: false,
    items: saved < 8 ? NEXT : [],
    details: { "movie-14": { facts: "Comedy, 1h 46m", inTheaters: false, art }, "movie-5": { facts: null, inTheaters: false, art: POSTER }, "movie-6": { facts: null, inTheaters: false, art: POSTER } },
    ...change,
  }
}

type Sent = { url: string; method: string; body: unknown }
async function setup(page: Page, answers: Record<string, (route: Route) => unknown> = {}, canCopy = true) {
  const sent: Sent[] = []
  await offlineAssets(page)
  await signIn(page)
  // No share sheet, and copying works, as on a desktop browser.
  await page.addInitScript((allowed) => {
    Object.defineProperty(navigator, "share", { value: undefined })
    Object.defineProperty(navigator, "canShare", { value: undefined })
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => {
      if (!allowed) throw new Error("Not allowed")
      ;(window as unknown as { copied: string }).copied = text
    } } })
  }, canCopy)
  const defaults: Record<string, (route: Route) => unknown> = {
    "/api/now/decision": (route) => route.fulfill({ json: route.request().method() === "POST" && route.request().postDataJSON().action === "save" ? { itemId: "i", created: true, list: { id: "l", name: "My Wishlist" }, otherLists: [], noticeIds: [] } : { ok: true } }),
    "/api/invite": (route) => route.fulfill({ json: route.request().method() === "POST" ? { code: CODE } : { from: { name: "Priya", photo: "/__sample/av_priya.jpg" }, open: true } }),
    "/api/titles": (route) => route.fulfill({ json: { details: {} } }),
  }
  await page.route("**/api/**", (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    if (request.method() !== "GET") sent.push({ url: pathname, method: request.method(), body: request.postDataJSON() })
    return (answers[pathname] ?? defaults[pathname] ?? ((each: Route) => each.fulfill({ json: {} })))(route)
  })
  return sent
}
const open = async (page: Page, data: StartResponse, answers = {}) => {
  const sent = await setup(page, { "/api/start": (route: Route) => route.fulfill({ json: data }), ...answers })
  await page.goto("/start")
  await settle(page)
  return sent
}
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

test("C5 matches the design", async ({ page }) => {
  await open(page, day(7))
  await expect(page.getByRole("heading", { name: "Night Shift at the Aquarium" })).toBeVisible()
  await expect(page.getByText("7 saved. One more and we can start matching.").last()).toBeVisible()
  await shot(page, "C5")
})

test("the eighth save leads to bringing a friend", async ({ page }) => {
  const sent = await open(page, day(7))
  await page.getByRole("button", { name: "Save Night Shift at the Aquarium" }).click()
  await expect(page.getByRole("heading", { name: "Eight saved. Who’s watching with you?" })).toBeVisible()
  await expect(page.getByRole("list", { name: "What you saved" }).getByRole("listitem")).toHaveCount(8)
  expect(sent[0].body).toMatchObject({ action: "save", title: { tmdb_id: 14 } })
})

test("a save that fails doesn't count", async ({ page }) => {
  await open(page, day(7), { "/api/now/decision": (route: Route) => route.fulfill({ status: 500, json: {} }) })
  await page.getByRole("button", { name: "Save Night Shift at the Aquarium" }).click()
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Bad Kite" })).toBeVisible()
  await expect(page.getByRole("heading", { name: /Eight saved/ })).toHaveCount(0)
  await shot(page, "C5-failed")
})

test("skip and undo", async ({ page }) => {
  const sent = await open(page, day(0))
  await expect(page.getByText("Save eight and we can start matching.").last()).toBeVisible()
  await page.getByRole("button", { name: "Skip Night Shift at the Aquarium" }).click()
  await expect(page.getByRole("heading", { name: "Bad Kite" })).toBeVisible()
  await settle(page)
  await shot(page, "C5-poster")
  await page.getByRole("button", { name: "Undo" }).click()
  await expect(page.getByRole("heading", { name: "Night Shift at the Aquarium" })).toBeVisible()
  await expect.poll(() => sent.map((each) => each.method)).toEqual(["POST", "DELETE"])
})

test("more titles arrive before these run out", async ({ page }) => {
  await open(page, day(1), {
    "/api/start": (route: Route) => route.fulfill({ json: route.request().url().endsWith("page=1") ? day(1, { more: true }) : day(1, { page: 2, items: [NEXT[0], title(23, "Second Page")] }) }),
  })
  for (const name of NEXT.map((each) => each.title)) await page.getByRole("button", { name: `Skip ${name}` }).click()
  await expect(page.getByRole("heading", { name: "Second Page" })).toBeVisible()
  await page.getByRole("button", { name: "Skip Second Page" }).click()
  await expect(page.getByRole("heading", { name: "That’s all the popular ones" })).toBeVisible()
})

test("day one can be retried, and works offline without losing its place", async ({ page, context }) => {
  let fail = true
  await open(page, day(3), { "/api/start": (route: Route) => (fail ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: day(3) })) })
  await shot(page, "C5-error")
  fail = false
  await page.getByRole("button", { name: "Try again" }).click()
  await expect(page.getByRole("heading", { name: "Night Shift at the Aquarium" })).toBeVisible()
  await context.setOffline(true)
  await expect(page.getByRole("button", { name: "Save Night Shift at the Aquarium" })).toBeDisabled()
  await shot(page, "C5-offline")
})

test("C6 matches the design", async ({ page }) => {
  const sent = await open(page, day(8, { requests: [{ id: "00000000-0000-4000-8000-0000000000aa", person: person("Priya Shah", null) }] }))
  await expect(page.getByText("Wants to be friends")).toBeVisible()
  await shot(page, "C6")
  await page.getByRole("button", { name: "Accept Priya Shah" }).click()
  await expect(page.getByText("You’re friends on Castd")).toBeVisible()
  expect(sent).toEqual([{ url: "/api/friends/respond", method: "POST", body: { friendshipId: "00000000-0000-4000-8000-0000000000aa", action: "accept" } }])
})

test("inviting copies a link where there is no share sheet", async ({ page }) => {
  await open(page, day(8))
  await page.getByRole("button", { name: "Text an invite" }).click()
  await expect(page.getByText("Invite copied. Paste it into a message.")).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toContain(`/invite?code=${CODE}`)
  await shot(page, "C6-copied")
})

test("the link can be shared by hand when nothing else works", async ({ page }) => {
  await setup(page, { "/api/start": (route) => route.fulfill({ json: day(8) }) }, false)
  await page.goto("/start")
  await settle(page)
  await page.getByRole("button", { name: "Text an invite" }).click()
  await expect(page.getByRole("dialog", { name: "Your invite is ready" }).getByRole("textbox")).toHaveValue(new RegExp(`/invite\\?code=${CODE}$`))
  await shot(page, "C6-link")
})

test("finding a friend who is already here", async ({ page }) => {
  const people = [{ ...person("Priya Shah", null), username: "priya", status: "none", requestId: null }, { ...person("Priyanka", null), username: "priyanka", status: "received", requestId: "r1" }]
  const sent = await open(page, day(8), { "/api/people": (route: Route) => route.fulfill({ json: { people: route.request().url().includes("zz") ? [] : people } }) })
  await page.getByRole("button", { name: "Find", exact: true }).click()
  await page.getByRole("searchbox").fill("pri")
  await page.getByRole("button", { name: "Add Priya Shah" }).click()
  await page.getByRole("button", { name: "Accept Priyanka" }).click()
  await expect(page.getByText("Asked")).toBeVisible()
  await expect(page.getByText("Friends", { exact: true })).toBeVisible()
  expect(sent.map((each) => each.url)).toEqual(["/api/friends/request", "/api/friends/respond"])
  await shot(page, "find")
  await page.getByRole("searchbox").fill("zz")
  await expect(page.getByText("Nobody called “zz” yet.")).toBeVisible()
})

const priya = person("Priya")
const before = (change: Partial<BeforeMatch> = {}, art: Art = tall("lighthouse_tall", true)): BeforeMatch => ({ friends: [priya], justJoined: true, saved: 8, listId: "l1", latest: { title: "The Last Lighthouse Keeper of Santa Rosalía", art }, ...change })
const waiting = async (page: Page, data: BeforeMatch, answers = {}) => {
  const sent = await setup(page, { "/api/matches": (route: Route) => route.fulfill({ json: { me: person("You"), matches: [], details: {}, friendCount: data.friends.length, before: data } }), ...answers })
  await page.goto("/matches")
  await settle(page)
  return sent
}

test("C7 matches the design", async ({ page }) => {
  const sent = await waiting(page, before())
  await expect(page.getByRole("heading", { name: "Priya just joined" })).toBeVisible()
  await shot(page, "C7")
  await page.getByRole("button", { name: "Send Priya my list" }).click()
  await expect(page.getByText("Sent to Priya.")).toBeVisible()
  expect(sent).toEqual([{ url: "/api/list/share", method: "POST", body: { listId: "l1", people: ["priya"] } }])
})

test("C7 without friends, with many, and with nothing saved", async ({ page }) => {
  await waiting(page, before({ friends: [], justJoined: false }, POSTER))
  await expect(page.getByRole("heading", { name: "Nobody else is here yet" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Find someone on Castd" })).toBeVisible()
  await shot(page, "C7-alone")
  const many = ["Maya", "Dev", "Bartholomew Featherstonehaugh", "Jo", "Theo"].map((name) => person(name, null))
  await waiting(page, before({ friends: many, justJoined: false }, tall("fern_tall")))
  await expect(page.getByRole("heading", { name: "You and 5 friends" })).toBeVisible()
  await shot(page, "C7-many")
  await waiting(page, before({ friends: [priya], justJoined: false, saved: 0, listId: null, latest: null }))
  await expect(page.getByRole("link", { name: "Save something" })).toBeVisible()
  await shot(page, "C7-nothing")
})

test("an invite opens without an account, and is kept through sign-up", async ({ page, context }) => {
  await setup(page)
  await context.clearCookies()
  await page.goto(`/invite?code=${CODE}`)
  await settle(page)
  await expect(page.getByRole("heading", { name: "Priya wants to watch something with you" })).toBeVisible()
  await shot(page, "invite")
  await page.getByRole("link", { name: "Make an account" }).click()
  await page.waitForURL("**/auth/signup")
  expect(await page.evaluate(() => localStorage.getItem("castd-invite"))).toContain(CODE)
})

test("a kept invite is used on day one, before anything loads", async ({ page }) => {
  const sent = await setup(page, { "/api/start": (route) => route.fulfill({ json: day(0) }), "/api/invite/accept": (route) => route.fulfill({ json: { outcome: "friends", name: "Priya" } }) })
  await page.addInitScript((code) => localStorage.setItem("castd-invite", JSON.stringify({ code, at: Date.now() })), CODE)
  await page.goto("/start")
  await expect(page.getByRole("heading", { name: "Night Shift at the Aquarium" })).toBeVisible()
  expect(sent).toEqual([{ url: "/api/invite/accept", method: "POST", body: { code: CODE } }])
  expect(await page.evaluate(() => localStorage.getItem("castd-invite"))).toBeNull()
})

for (const [outcome, heading] of [["friends", "You and Priya are friends"], ["requested", "We asked Priya"], ["own", "This is your own link"]]) {
  test(`accepting an invite: ${outcome}`, async ({ page }) => {
    await setup(page, { "/api/invite/accept": (route) => route.fulfill({ json: { outcome, name: "Priya" } }) })
    await page.goto(`/invite?code=${CODE}`)
    await settle(page)
    await page.getByRole("button", { name: "Join Priya" }).click()
    await expect(page.getByRole("heading", { name: heading })).toBeFocused()
    await shot(page, `invite-${outcome}`)
  })
}

test("a broken invite link says so", async ({ page }) => {
  await setup(page, { "/api/invite": (route) => route.fulfill({ status: 404, json: {} }) })
  await page.goto("/invite?code=nope")
  await expect(page.getByRole("heading", { name: "This invite doesn’t work" })).toBeVisible()
})

test("the profile step saves, then day one starts", async ({ page }) => {
  await setup(page, { "/api/start": (route) => route.fulfill({ json: day(0) }) })
  let taken = true
  const saved: unknown[] = []
  await page.route("**/rest/v1/users**", (route) => {
    const request = route.request()
    if (request.method() === "GET") return route.fulfill({ json: [{ id: "00000000-0000-4000-8000-000000000001" }] })
    if (request.method() === "PATCH" && taken) return route.fulfill({ status: 409, json: { code: "23505", message: "duplicate" } })
    saved.push(request.postDataJSON())
    return route.fulfill({ status: 204, body: "" })
  })
  await page.route("https://api.zippopotam.us/**", (route) => route.fulfill({ json: { places: [{ "place name": "Miami", "state abbreviation": "FL" }] } }))
  await page.goto("/onboarding")
  await settle(page)
  await page.getByLabel("Username").fill("Movie Fan!")
  await page.getByLabel("Zip code").fill("33101")
  await expect(page.getByLabel("City")).toHaveValue("Miami")
  await shot(page, "profile")
  await page.getByRole("button", { name: "Continue" }).click()
  await expect(page.getByText("That username is taken. Try another.")).toBeVisible()
  taken = false
  await page.getByRole("button", { name: "Continue" }).click()
  await page.waitForURL("**/start")
  expect(saved).toMatchObject([{ username: "moviefan", city: "Miami", state: "FL", phone_number: null }])
})

for (const [width, height] of [[375, 667], [393, 852], [768, 1024], [1440, 900]]) {
  test(`day one fits ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const long = title(14, LONG)
    for (const [name, art] of [["tall", tall("aquarium_tall", true)], ["bright", tall("white")], ["poster", POSTER]] as const) {
      await open(page, day(3, { items: [long, ...NEXT.slice(1)] }, art))
      await expect(page.getByRole("button", { name: `Save ${LONG}` })).toBeInViewport({ ratio: 1 })
      await fits(page)
      await shot(page, `C5-${width}-${name}`)
    }
    await open(page, day(8, { friends: [person("Bartholomew Featherstonehaugh-Cholmondeley", null)] }))
    await expect(page.getByRole("button", { name: "Text an invite" })).toBeInViewport({ ratio: 1 })
    await fits(page)
    await shot(page, `C6-${width}`)
    await waiting(page, before({ friends: [person("Bartholomew Featherstonehaugh-Cholmondeley", null)] }, width === 768 ? POSTER : tall("lighthouse_tall", true)))
    await expect(page.getByRole("button", { name: "Invite another friend" })).toBeInViewport({ ratio: 1 })
    await fits(page)
    await shot(page, `C7-${width}`)
  })
}
