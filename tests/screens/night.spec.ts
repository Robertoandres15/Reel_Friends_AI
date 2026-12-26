import { expect, type Page, test } from "@playwright/test"
import type { Match, NightPage, Series, SeriesPage } from "../../lib/matches/types"
import type { Art } from "../../lib/now/types"
import { LONG, match, offlineAssets, person, queue, settle, shot, signIn } from "./helpers"

const NOW = new Date(2026, 0, 7, 10)
const TONIGHT = new Date(2026, 0, 7, 20, 30).toISOString()
const ART: Record<string, Art> = {
  aquarium: { kind: "tall", src: "/__sample/aquarium_tall.jpg", shade: 0, ink: false },
  motel: { kind: "tall", src: "/__sample/motel_tall.jpg", shade: 0, ink: false },
  bright: { kind: "tall", src: "/__sample/white.jpg", shade: 0.65, ink: true },
  poster: { kind: "poster", src: "/__sample/domino.jpg", background: "#0B4636" },
}
const friends = (count: number) => ["Maya", "Dev", "Carmen", "Jo", "Tomas"].slice(0, count).map((name) => [person(name), "yes"] as const)

const nightFor = (change: Partial<NightPage> & { title?: string; night?: string | null; people?: Match } = {}): NightPage => {
  const { title = "Night Shift at the Aquarium", night = TONIGHT, people, ...rest } = change
  const base = people ?? match(22, title, "yes", [[person("Priya"), "yes"]])
  return {
    match: { ...base, title, night }, art: ART.aquarium, minutes: 106, episode: null, hostId: "you", place: null, notes: { priya: "Bringing dumplings" },
    services: [{ name: "Lumen", url: "https://lumen.example", rent: false, plans: ["you"] }, { name: "Parlor", url: null, rent: false, plans: ["priya"] }, { name: "Orbit", url: "https://orbit.example", rent: true, plans: [] }],
    service: "Lumen", ...rest,
  }
}
const seasons = [{ season: 1, episodes: 6 }, { season: 2, episodes: 8 }]
const at = (episode: number, season = 2) => ({ season, episode })
const seriesFor = (change: Partial<Series> = {}): Series => ({
  next: at(4), season: 2, count: 8, done: 3, minutes: 52, airDate: "2025-11-02", over: false, seasons, at: { you: at(3), theo: at(3) }, ...change,
})
const pageFor = (series: Partial<Series> = {}, change: Partial<SeriesPage> & { title?: string; night?: string } = {}): SeriesPage => {
  const { title = "Saltwater Motel", night = null, ...rest } = change
  const base = match(23, title, "yes", [[person("Theo"), "yes"]])
  return { match: { ...base, key: "tv-23", mediaType: "tv", night }, art: ART.motel, service: "Parlor", series: seriesFor(series), ...rest }
}

type Sent = { method: string; body: Record<string, unknown> }
async function start(page: Page) {
  await page.clock.setFixedTime(NOW)
  await offlineAssets(page)
  await signIn(page)
}

async function openNight(page: Page, first: NightPage, { iphone, fail = false }: { iphone?: boolean; fail?: boolean } = {}) {
  const server = { page: first, sent: [] as Sent[], fail }
  await start(page)
  await page.route("**/api/matches/night**", (route) => {
    const method = route.request().method()
    if (method === "GET") return route.fulfill({ json: server.page })
    const body = route.request().postDataJSON()
    server.sent.push({ method, body })
    if (server.fail) return route.fulfill({ status: 500, json: { error: "no" } })
    if (method === "POST") {
      server.page = { ...server.page, match: { ...server.page.match, night: body.startsAt } }
      return route.fulfill({ json: { ok: true } })
    }
    const { where, service, note } = body
    server.page = {
      ...server.page,
      ...(where && { hostId: where.hostId ?? null, place: where.place ?? null }),
      ...(service && { service }),
      ...(note !== undefined && { notes: { ...server.page.notes, you: note } }),
    }
    return route.fulfill({ json: server.page })
  })
  await page.goto(`/matches/night?id=${first.match.key}`)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await settle(page, iphone)
  return server
}

async function openSeries(page: Page, first: SeriesPage, { iphone, fail = false }: { iphone?: boolean; fail?: boolean } = {}) {
  const server = { page: first, sent: [] as Sent[], fail }
  await start(page)
  await page.route("**/api/matches/series**", (route) => {
    const method = route.request().method()
    if (method === "GET") return route.fulfill({ json: server.page })
    const body = route.request().postDataJSON()
    server.sent.push({ method, body })
    if (server.fail) return route.fulfill({ status: 500, json: { error: "no" } })
    const next = method === "POST" ? at(body.episode + 1, body.season) : at(body.episode, body.season)
    const done = next.episode - 1
    server.page = { ...server.page, series: { ...server.page.series, next, season: next.season, done, count: seasons[next.season - 1].episodes, at: { you: at(done), theo: at(done) } } }
    return route.fulfill({ json: { stamp: "2026-01-07T15:00:00.000Z", series: server.page.series } })
  })
  await page.goto(`/matches/series?id=${first.match.key}`)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await settle(page, iphone)
  return server
}

/** Everything readable and pressable is inside the screen, and nothing scrolls sideways. */
async function fits(page: Page) {
  const found = await page.evaluate(() => ({
    wide: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("button, a")].filter((el) => { const box = el.getBoundingClientRect(); return box.width > 0 && (box.height < 43.5 || box.width < 43.5) }).map((el) => el.textContent || el.getAttribute("aria-label")),
    outside: [...document.querySelectorAll("button, a, h1, p")].filter((el) => { const box = el.getBoundingClientRect(); return box.width > 1 && !el.closest(".sr-only") && (box.left < -1 || box.right > innerWidth + 1) }).map((el) => el.textContent),
  }))
  // The heading link for a series title is text, not a control on its own row.
  expect({ ...found, small: found.small.filter((text) => !text?.startsWith("Saltwater")) }).toEqual({ wide: 0, small: [], outside: [] })
}

test("C8 matches the design", async ({ page }) => {
  await openNight(page, nightFor())
  await expect(page.getByText("Done by 10:20")).toBeVisible()
  await expect(page.getByText("Your place")).toBeVisible()
  await expect(page.getByText("Lumen, on your plan")).toBeVisible()
  await expect(page.getByText("Bringing dumplings")).toBeVisible()
  const open = page.getByRole("link", { name: "Open Lumen" })
  await expect(open).toHaveAttribute("href", "https://lumen.example")
  expect((await open.boundingBox())!.height).toBe(66)
  expect(await page.getByRole("heading", { level: 1 }).boundingBox()).toMatchObject({ x: 24, y: 116 })
  const calendar = new URL((await page.getByRole("link", { name: "Add to calendar" }).getAttribute("href"))!, "http://x")
  expect(Object.fromEntries(calendar.searchParams)).toEqual({ id: "movie-22", at: TONIGHT })
  await fits(page)
  await shot(page, "C8")
})

test("changing where, what and what I bring", async ({ page }) => {
  const server = await openNight(page, nightFor())
  await page.getByRole("button", { name: /^Where/ }).click()
  await shot(page, "C8-where")
  await page.getByRole("button", { name: "Priya’s place" }).click()
  await expect(page.getByText("Priya’s place")).toBeVisible()
  await page.getByRole("button", { name: /^Watch on/ }).click()
  await expect(page.getByRole("button", { name: "Orbit, to rent or buy" })).toBeVisible()
  await shot(page, "C8-service")
  await page.getByRole("button", { name: "Parlor, on Priya’s plan" }).click()
  // No known site, so the calendar becomes the main button.
  await expect(page.getByRole("link", { name: /^Open/ })).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Add to calendar" })).toBeVisible()
  await page.getByRole("button", { name: /^You/ }).click()
  await page.getByRole("textbox").fill("Popcorn")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByText("Popcorn")).toBeVisible()
  expect(server.sent.map(({ body }) => body)).toEqual([
    { partyId: "party-22", where: { hostId: "priya" } }, { partyId: "party-22", service: "Parlor" }, { partyId: "party-22", note: "Popcorn" }])
})

test("a new time, and calling it off", async ({ page }) => {
  const server = await openNight(page, nightFor())
  await page.getByRole("button", { name: "Change this night" }).click()
  await page.getByRole("button", { name: "Change the time" }).click()
  await expect(page.getByLabel("Time", { exact: true })).toHaveValue("20:30")
  await page.getByLabel("Time", { exact: true }).fill("21:15")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByText("9:15", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Change this night" }).click()
  await page.getByRole("button", { name: "Call it off" }).click()
  await expect(page.getByText("No night planned yet. When works for you?")).toBeVisible()
  await expect(page.getByRole("button", { name: "Pick a time" })).toBeVisible()
  await shot(page, "C8-none")
  expect(server.sent.map(({ body }) => body.startsAt)).toEqual([new Date(2026, 0, 7, 21, 15).toISOString(), null])
})

test("a failed change keeps the plan and says so", async ({ page }) => {
  await openNight(page, nightFor(), { fail: true })
  await page.getByRole("button", { name: /^You/ }).click()
  await page.getByRole("textbox").fill("Popcorn")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByText("That wasn’t saved. Try again.")).toBeVisible()
  await expect(page.getByText("Your place")).toBeVisible()
  await shot(page, "C8-failed")
})

test("a night with nothing decided, over a poster", async ({ page }) => {
  await openNight(page, nightFor({ art: ART.poster, hostId: null, notes: {}, services: [], service: null, minutes: null }))
  await expect(page.getByText("Not decided yet")).toBeVisible()
  await expect(page.getByText("Not streaming right now")).toBeVisible()
  await expect(page.getByText(/Done by/)).toHaveCount(0)
  await shot(page, "C8-poster")
})

test("offline: the plan stays, changes wait", async ({ page, context }) => {
  await openNight(page, nightFor())
  await context.setOffline(true)
  await expect(page.getByRole("button", { name: /^Where/ })).toBeDisabled()
  await expect(page.getByText("Bringing dumplings")).toBeVisible()
  await shot(page, "C8-offline")
})

for (const [kind, url] of [["night", "/matches/night?id=movie-22"], ["series", "/matches/series?id=tv-23"]] as const) {
  test(`${kind}: not my group, then a server problem`, async ({ page }) => {
    let status = 404
    await start(page)
    await page.route(`**/api/matches/${kind}**`, (route) => route.fulfill({ status, json: { error: "no" } }))
    await page.goto(url)
    await expect(page.getByText("Not open yet")).toBeVisible()
    await settle(page)
    await shot(page, `${kind}-missing`)
    status = 500
    await page.reload()
    await expect(page.getByText("Something went wrong on our side. Your plans are safe.")).toBeVisible()
  })
}

test("C9 matches the design, without a chat button", async ({ page }) => {
  await openSeries(page, pageFor())
  await expect(page.getByRole("heading", { name: "Season 2, episode 4" })).toBeVisible()
  await expect(page.getByText("Next for you and Theo")).toBeVisible()
  await expect(page.getByText("You both finished episode 3")).toBeVisible()
  await expect(page.getByText("3 of 8 watched together")).toBeVisible()
  await expect(page.getByText("52 min, on Parlor")).toBeVisible()
  await expect(page.getByRole("button", { name: "Plan episode 4" })).toBeVisible()
  await expect(page.getByRole("button", { name: /message|chat/i })).toHaveCount(0)
  expect((await page.getByRole("button", { name: "We watched it" }).boundingBox())!.height).toBe(66)
  await fits(page)
  await shot(page, "C9")
})

test("we watched it, then undo", async ({ page }) => {
  const server = await openSeries(page, pageFor())
  await page.getByRole("button", { name: "We watched it" }).click()
  await expect(page.getByRole("heading", { name: "Season 2, episode 5" })).toBeVisible()
  await expect(page.getByText("4 of 8 watched together")).toBeVisible()
  await shot(page, "C9-undo")
  await page.getByRole("button", { name: "Undo" }).click()
  await expect(page.getByRole("heading", { name: "Season 2, episode 4" })).toBeVisible()
  expect(server.sent).toEqual([
    { method: "POST", body: { partyId: "party-23", season: 2, episode: 4 } },
    { method: "DELETE", body: { partyId: "party-23", season: 2, episode: 4, stamp: "2026-01-07T15:00:00.000Z" } }])
})

test("a failed episode stays where it was", async ({ page }) => {
  await openSeries(page, pageFor(), { fail: true })
  await page.getByRole("button", { name: "We watched it" }).click()
  await expect(page.getByText("That wasn’t saved. Try again.")).toBeVisible()
  await expect(page.getByRole("heading", { name: "Season 2, episode 4" })).toBeVisible()
})

test("moving to another episode", async ({ page }) => {
  const server = await openSeries(page, pageFor())
  await page.getByRole("button", { name: /Choose another episode/ }).click()
  await page.getByRole("combobox", { name: "Season" }).selectOption("1")
  await expect(page.getByRole("button", { name: "Episode 7" })).toHaveCount(0)
  await shot(page, "C9-episodes")
  await page.getByRole("button", { name: "Episode 6" }).click()
  await expect(page.getByRole("heading", { name: "Season 1, episode 6" })).toBeVisible()
  expect(server.sent[0]).toEqual({ method: "PUT", body: { partyId: "party-23", season: 1, episode: 6 } })
})

test("planning the next episode opens the night", async ({ page }) => {
  const planned = nightFor({ people: { ...pageFor().match }, title: "Saltwater Motel", episode: at(4), art: ART.motel })
  await openSeries(page, pageFor())
  const sent: unknown[] = []
  await page.route("**/api/matches/night**", (route) => {
    if (route.request().method() === "POST") sent.push(route.request().postDataJSON())
    return route.fulfill({ json: route.request().method() === "POST" ? { ok: true } : planned })
  })
  await page.getByRole("button", { name: "Plan episode 4" }).click()
  await page.getByRole("button", { name: "Plan it" }).click()
  await expect(page).toHaveURL(/\/matches\/night\?id=tv-23/)
  await expect(page.getByText("Season 2, episode 4")).toBeVisible()
  const calendar = await page.getByRole("link", { name: "Add to calendar" }).getAttribute("href")
  expect(calendar).toContain("season=2&episode=4")
  expect(sent).toEqual([{ partyId: "party-23", startsAt: new Date(2026, 0, 8, 19, 30).toISOString() }])
  await settle(page)
  await shot(page, "C8-series")
})

test("not out yet, and the end of a series", async ({ page }) => {
  const server = await openSeries(page, pageFor({ airDate: "2026-02-05" }))
  await expect(page.getByText("Out Feb 5, on Parlor")).toBeVisible()
  await expect(page.getByRole("button", { name: "We watched it" })).toHaveCount(0)
  await shot(page, "C9-soon")
  server.page = pageFor({ next: null, done: 8, over: true, minutes: null, at: { you: at(8), theo: at(8) } })
  await page.reload()
  await expect(page.getByRole("heading", { name: "That was the last one" })).toBeVisible()
  await expect(page.getByText("You both finished it")).toBeVisible()
  await settle(page)
  await shot(page, "C9-end")
})

test("tonight's plan shows on Now, and a planned match opens it", async ({ page }) => {
  await openNight(page, nightFor())
  const data = queue()
  data.matches[1] = nightFor().match
  await page.route("**/api/now", (route) => route.fulfill({ json: data }))
  await page.route("**/api/titles?*", (route) => route.fulfill({ json: { details: {} } }))
  await page.goto("/now")
  const plan = page.getByRole("link", { name: "8:30 with Priya, Night Shift at the Aquarium" })
  await expect(plan).toHaveAttribute("href", "/matches/night?id=movie-22")
  await settle(page)
  expect(await plan.boundingBox()).toMatchObject({ x: 24, height: 44 })
  await shot(page, "C1-plan")
  await page.goto("/everything")
  await expect(page.getByRole("link", { name: /Night Shift/ })).toHaveAttribute("href", "/matches/night?id=movie-22")
})

const SIZES = [[375, 667, false], [393, 852, true], [768, 1024, false], [1440, 900, false]] as const
for (const [width, height, iphone] of SIZES) {
  for (const art of ["bright", "poster"] as const) {
    test(`long names over ${art} fit ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      const people = match(22, LONG, "yes", friends(5))
      await openNight(page, nightFor({ art: ART[art], people, title: LONG, notes: { maya: "A".repeat(60), dev: "Chips, salsa and the good blanket from last time" } }), { iphone })
      await fits(page)
      await shot(page, `C8-${width}-${art}`)
      await openSeries(page, pageFor({ next: at(112, 14), season: 14, count: 120, done: 111, seasons: [{ season: 14, episodes: 120 }], at: { you: at(111, 14), theo: at(111, 14) } }, { title: LONG, art: ART[art] }), { iphone })
      await fits(page)
      await shot(page, `C9-${width}-${art}`)
    })
  }
}

test("short phone, the usual case", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await openNight(page, nightFor(), { iphone: false })
  await expect(page.getByRole("link", { name: "Add to calendar" })).toBeInViewport({ ratio: 1 })
  await shot(page, "C8-375")
  await openSeries(page, pageFor(), { iphone: false })
  await expect(page.getByRole("button", { name: "Plan episode 4" })).toBeInViewport({ ratio: 1 })
  await shot(page, "C9-375")
})
