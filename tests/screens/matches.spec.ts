import { expect, type Page, type Route, test } from "@playwright/test"
import type { Answer, Match, WatchTime } from "../../lib/matches/types"
import type { Art } from "../../lib/now/types"
import { LONG, match, offlineAssets, person, queue, settle, shot, signIn } from "./helpers"

const TITLE = "The Last Lighthouse Keeper of Santa Rosalía"
const ART: Record<string, Art> = {
  lighthouse: { kind: "tall", src: "/__sample/lighthouse_tall.jpg", shade: 0.5, ink: true },
  dark: { kind: "tall", src: "/__sample/fern_tall.jpg", shade: 0, ink: false },
  bright: { kind: "tall", src: "/__sample/white.jpg", shade: 0.65, ink: true },
  poster: { kind: "poster", src: "/__sample/domino.jpg", background: "#0B4636" },
}
const friends = [person("Maya"), person("Dev"), { ...person("Tomas"), name: "Tomás" }, person("Jo")]
const NOW = new Date(2026, 0, 7, 10)
const at = (day: number, hour: number, minute = 40) => new Date(2026, 0, day, hour, minute).toISOString()
const time = (id: string, startsAt: string, votes: string[]): WatchTime => ({ id, startsAt, suggestedBy: "maya", votes })
const TIMES = [time("t1", at(9, 19), ["maya"]), time("t2", at(10, 19), ["maya", "dev", "jo", "you"]), time("t3", at(10, 21, 15), []), time("t4", at(11, 16), ["dev"])]

const group = (mine: Answer, answers: Answer[], change: { title?: string; times?: WatchTime[]; id?: number } = {}) =>
  match(change.id ?? 30, change.title ?? TITLE, mine, answers.map((answer, i) => [friends[i], answer] as const), change.times)

type Options = { art?: Art; inTheaters?: boolean; path?: string; iphone?: boolean; answer?: (route: Route) => unknown; more?: Match[] }

/** A stand-in server that holds one group. Change `server.match` to play the friends. */
async function open(page: Page, first: Match, { art = ART.lighthouse, inTheaters = true, path = "/matches", iphone, answer, more = [] }: Options = {}) {
  const server = { match: first, sent: [] as { method: string; body: Record<string, unknown> }[] }
  await page.clock.setFixedTime(NOW)
  await offlineAssets(page)
  await signIn(page)
  const all = () => [server.match, ...more]
  const details = Object.fromEntries(all().map((each) => [each.key, { facts: "Drama, 2h", inTheaters, art }]))
  await page.route("**/api/now", (route) => {
    const data = queue()
    return route.fulfill({ json: { ...data, matches: all(), details: { ...data.details, ...details } } })
  })
  await page.route("**/api/titles?*", (route) => route.fulfill({ json: { details: {} } }))
  await page.route("**/api/matches", (route) => route.fulfill({ json: { me: person("You"), matches: all(), details, friendCount: 6, before: null } }))
  await page.route("**/api/matches/live?*", (route) => route.fulfill({ json: { match: server.match } }))
  await page.route("**/api/matches/answer", (route) => {
    const body = route.request().postDataJSON()
    server.sent.push({ method: "POST", body })
    if (answer) return answer(route)
    const people = server.match.friends.map((friend) => [friend, friend.answer] as const)
    server.match = match(30, server.match.title, body.answer, people, server.match.times)
    return route.fulfill({ json: { match: server.match } })
  })
  await page.route("**/api/matches/times", (route) => {
    const method = route.request().method()
    const body = route.request().postDataJSON()
    server.sent.push({ method, body })
    const times = method === "POST"
      ? [...server.match.times, time("new", body.startsAt, ["you"])]
      : server.match.times.map((each) => (each.id !== body.timeId ? each : { ...each, votes: body.picked ? [...each.votes, "you"] : each.votes.filter((id) => id !== "you") }))
    server.match = { ...server.match, times }
    return route.fulfill({ json: { match: server.match } })
  })
  await page.goto(path)
  await settle(page, iphone)
  return server
}

const phase = (page: Page, name: string) => expect(page.locator(`[data-phase="${name}"]`)).toBeVisible({ timeout: 8000 })
const yes = (page: Page) => page.getByRole("button", { name: "Yes, I’m in" })
const no = (page: Page) => page.getByRole("button", { name: "No", exact: true })
const line = (page: Page, text: string | RegExp) => expect(page.getByText(text)).toBeVisible({ timeout: 8000 })

async function drag(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps: 8 })
  await page.mouse.up()
}

test("C2 matches the design", async ({ page }) => {
  await open(page, group("waiting", ["yes", "yes", "waiting", "waiting"]))
  await phase(page, "ask")
  await line(page, "Maya and Dev said yes. It’s in theaters now. Want to watch it together?")
  const heading = page.getByRole("heading", { name: "Five of you want this" })
  expect(await heading.boundingBox()).toMatchObject({ x: 24, y: 112 })
  expect((await yes(page).boundingBox())!.height).toBe(72)
  // A ring only for the keyboard, never at rest.
  const nav = page.getByRole("link", { name: "Lists", exact: true })
  expect(await nav.evaluate((link) => getComputedStyle(link).outlineColor)).toBe("rgba(0, 0, 0, 0)")
  await shot(page, "C2")
})

test("C2b matches the design, without invented theaters or prices", async ({ page }) => {
  await open(page, group("yes", ["yes", "yes", "yes", "yes"], { times: TIMES }))
  await phase(page, "in")
  await line(page, "4 of 5 picked this time")
  await expect(page.getByText("Saturday evening", { exact: true })).toBeVisible()
  await expect(page.getByRole("link", { name: "Find showtimes" })).toHaveAttribute("href", `https://www.fandango.com/search?q=${encodeURIComponent(TITLE)}`)
  await expect(page.locator("body")).not.toContainText("$")
  expect((await page.getByText("7:40", { exact: true }).boundingBox())!.height).toBeCloseTo(128, 0)
  await shot(page, "C2b")
})

test("the whole moment: lamp, faces, my yes, the others, the light", async ({ page }) => {
  const server = await open(page, group("waiting", ["yes", "yes", "waiting", "waiting"], { times: TIMES }))
  await phase(page, "ask")
  await yes(page).click()
  await line(page, "You’re in. Waiting on Tomás and Jo.")
  await line(page, "3 of 5 are in")
  await shot(page, "motion-3")
  server.match = group("yes", ["yes", "yes", "yes", "waiting"], { times: TIMES })
  await line(page, "Tomás is in. Just Jo left.")
  await shot(page, "motion-4")
  server.match = group("yes", ["yes", "yes", "yes", "yes"], { times: TIMES })
  await phase(page, "in")
  await expect(page.getByRole("heading", { name: "Everyone’s in" })).toBeFocused()
  await expect(page.locator("[data-phase] ul[aria-label='In this match'] li")).toHaveCount(5)
  expect(server.sent).toEqual([{ method: "POST", body: { key: "movie-30", answer: "yes" } }])
})

test("frames of the animation", async ({ page }) => {
  // Slows every step down so each can be photographed partway.
  await page.addInitScript(() => {
    const real = window.setTimeout
    window.setTimeout = ((run: TimerHandler, ms = 0, ...rest: unknown[]) => real(run, ms > 100 && ms < 1300 ? ms * 2.5 : ms, ...rest)) as typeof window.setTimeout
  })
  await open(page, group("waiting", ["yes", "yes", "yes", "yes"], { times: TIMES }), { art: ART.dark })
  const frame = async (name: string, step: string, wait: number) => {
    await phase(page, step)
    await page.waitForTimeout(wait)
    await page.screenshot({ path: `test-results/shots/${name}.png` })
  }
  await frame("frame-1-lamp", "beam", 250)
  await frame("frame-2-land", "land", 350)
  await phase(page, "ask")
  await yes(page).click()
  await frame("frame-3-yes", "wait", 150)
  await frame("frame-4-light", "flood", 250)
  await phase(page, "in")
  await shot(page, "frame-5-in")
})

test("only position, scale and opacity move", async ({ page }) => {
  await page.addInitScript(() => {
    const seen = new Set<string>()
    Object.assign(window, { seen })
    document.addEventListener("transitionrun", (event) => seen.add(event.propertyName), true)
  })
  const server = await open(page, group("waiting", ["yes"], { times: TIMES }))
  await phase(page, "ask")
  await yes(page).click()
  expect(server.match.stage).toBe("in")
  await phase(page, "in")
  const seen = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])
  expect(seen.filter((name) => !["transform", "opacity", "visibility"].includes(name))).toEqual([])
})

test("swipes answer, and the edge belongs to iOS", async ({ page }) => {
  const server = await open(page, group("waiting", ["yes", "waiting"]))
  await phase(page, "ask")
  await drag(page, [10, 600], [10, 300])
  await drag(page, [100, 600], [300, 600]) // Sideways does nothing here.
  expect(server.sent).toEqual([])
  await drag(page, [200, 400], [200, 620])
  await line(page, "You’re sitting this one out.")
  await shot(page, "out")
  await page.getByRole("button", { name: "Change my mind" }).click()
  await expect(yes(page)).toBeEnabled()
  await drag(page, [200, 620], [200, 400])
  await line(page, /Waiting on Dev/)
  expect(server.sent.map((each) => each.body.answer)).toEqual(["no", "waiting", "yes"])
})

test("a match ends when too few people are left", async ({ page }) => {
  const server = await open(page, group("yes", ["waiting"]))
  await line(page, "You’re in. Waiting on Maya.")
  server.match = { ...group("yes", ["no"]), stage: "ended" }
  await line(page, "Maya is sitting this one out, so this match is over.")
  await expect(page.getByRole("button", { name: "Keep going" })).toBeVisible()
})

test("a failed answer brings the question back", async ({ page }) => {
  let broken = true
  await open(page, group("waiting", ["yes", "waiting"]), {
    answer: (route) => (broken ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: { match: group("yes", ["yes", "waiting"]) } })),
  })
  await phase(page, "ask")
  await yes(page).click()
  await line(page, "That didn’t go through. Try again.")
  broken = false
  await yes(page).click()
  await line(page, /Waiting on Dev/)
})

test("offline sends nothing", async ({ page, context }) => {
  const server = await open(page, group("waiting", ["yes", "waiting"]))
  await phase(page, "ask")
  await context.setOffline(true)
  await line(page, /You’re offline/)
  await expect(yes(page)).toBeDisabled()
  await expect(no(page)).toBeDisabled()
  await drag(page, [200, 620], [200, 300])
  expect(server.sent).toEqual([])
})

test("friends suggest and pick times", async ({ page }) => {
  const server = await open(page, group("yes", ["yes", "yes", "yes", "yes"], { times: [TIMES[0]] }), { inTheaters: false })
  await expect(page.getByRole("link", { name: "Find showtimes" })).toHaveCount(0)
  await page.getByRole("button", { name: "Pick this time" }).click()
  await line(page, "2 of 5 picked this time")
  await page.getByRole("button", { name: "You picked this" }).click()
  await line(page, "1 of 5 picked this time")

  await page.getByRole("button", { name: "Suggest another time" }).click()
  await page.getByLabel("Day").fill("2026-01-07")
  await page.getByLabel("Time", { exact: true }).fill("08:00")
  await page.getByRole("button", { name: "Suggest it" }).click()
  await line(page, "That time has passed. Choose a later one.")
  await shot(page, "suggest")
  await page.getByLabel("Day").fill("2026-01-10")
  await page.getByLabel("Time", { exact: true }).fill("19:30")
  await page.getByRole("button", { name: "Suggest it" }).click()
  await expect(page.getByText("7:30", { exact: true })).toBeVisible()
  expect(server.sent.at(-1)).toEqual({ method: "POST", body: { partyId: "party-30", startsAt: at(10, 19, 30) } })
  await page.getByRole("button", { name: "Earlier time" }).click()
  await expect(page.getByText("7:40", { exact: true })).toBeVisible()
})

test("no times yet", async ({ page }) => {
  await open(page, group("yes", ["yes", "yes", "yes", "yes"]))
  await line(page, /Suggest the first time/)
  await shot(page, "no-times")
})

test("Now starts with matches that need an answer, then moves on", async ({ page }) => {
  await open(page, group("waiting", ["yes", "waiting"]), { path: "/now" })
  await phase(page, "ask")
  await expect(page.getByRole("link", { name: "Now", exact: true })).toHaveAttribute("aria-current", "page")
  await no(page).click()
  await page.getByRole("button", { name: "Next" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Everyone We Know Is on the Moon")
})

test("a link opens its own match, and the keyboard works", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await open(page, group("waiting", ["yes"]), { path: "/matches?id=movie-31", more: [group("waiting", ["yes", "waiting"], { id: 31, title: "Saltwater Motel" })] })
  await expect(page.getByRole("link", { name: "Saltwater Motel" })).toBeVisible()
  await no(page).focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("button", { name: "Next" })).toBeFocused()
})

test("Reduce Motion skips the light and changes in place", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await open(page, group("waiting", ["yes"], { times: TIMES }))
  await expect(page.locator('[data-phase="ask"]')).toBeVisible({ timeout: 300 })
  await yes(page).click()
  await phase(page, "in")
})

test("no matches yet", async ({ page }) => {
  await offlineAssets(page)
  await signIn(page)
  await page.route("**/api/matches", (route) => route.fulfill({ json: { me: person("You"), matches: [], details: {}, friendCount: 0, before: { friends: [], justJoined: false, saved: 0, listId: null, latest: null } } }))
  await page.goto("/matches")
  await expect(page.getByRole("heading", { name: "Your light is on" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Invite a friend" }).last()).toBeVisible()
})

for (const [width, height] of [[375, 667], [393, 852], [768, 1024], [1440, 900]]) {
  for (const [name, art] of Object.entries(ART)) {
    test(`match over ${name} fits ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ reducedMotion: "reduce" })
      const long = name !== "lighthouse"
      const server = await open(page, group("waiting", ["yes", "yes", "waiting", "waiting"], { title: long ? LONG : TITLE, times: TIMES }), { art, iphone: false })
      await expect(yes(page)).toBeVisible()
      await shot(page, `match-${width}-${name}`)
      expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([width, height])
      const box = async (locator: ReturnType<Page["locator"]>) => (await locator.boundingBox())!
      const nav = await box(page.getByRole("navigation"))
      const heading = await box(page.getByRole("heading", { level: 1 }))
      const faces = await Promise.all((await page.locator("ul[aria-label='In this match'] li").all()).slice(0, 4).map((face) => box(face)))
      const title = await box(page.getByRole("link", { name: long ? LONG : TITLE }))
      expect(heading.y).toBeGreaterThanOrEqual(nav.y + nav.height)
      expect(faces[0].y).toBeGreaterThanOrEqual(heading.y + heading.height - 4)
      // 54px down to the name, 18px for the name itself.
      expect(title.y).toBeGreaterThanOrEqual(Math.max(...faces.map((face) => face.y)) + 72)

      server.match = group("yes", ["yes", "yes", "yes", "yes"], { times: TIMES })
      await page.goto("/matches")
      await phase(page, "in")
      await settle(page, false)
      await shot(page, `in-${width}-${name}`)
      expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([width, height])
      const pick = await box(page.getByRole("button", { name: /this/ }).first())
      const find = await box(page.getByText("Seats and prices are on Fandango"))
      expect(find.y).toBeGreaterThanOrEqual(pick.y + pick.height)
      for (const target of await page.locator("[data-stage] button:visible, [data-stage] a:visible").all()) {
        const size = await box(target)
        expect(Math.min(size.width, size.height), await target.innerText()).toBeGreaterThanOrEqual(44)
      }
    })
  }
}
