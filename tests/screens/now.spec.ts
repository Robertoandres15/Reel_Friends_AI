import { expect, type Page, type Route, test } from "@playwright/test"
import type { NowResponse } from "../../lib/now/types"
import { offlineAssets, queue, settle, shot, signIn } from "./helpers"

const saved = { itemId: "i1", created: true, list: { id: "a", name: "My Wishlist" }, otherLists: [{ id: "b", name: "Horror nights" }], noticeIds: ["n1"] }

type Options = { iphone?: boolean; path?: string; decide?: (route: Route) => unknown; now?: (route: Route) => unknown }

async function open(page: Page, data: NowResponse, { iphone, path = "/now", decide, now }: Options = {}) {
  const sent: { method: string; body: Record<string, unknown> }[] = []
  await offlineAssets(page)
  await signIn(page)
  await page.route("**/api/now", (route) => (now ? now(route) : route.fulfill({ json: data })))
  await page.route("**/api/titles?*", (route) => {
    const keys = new URL(route.request().url()).searchParams.get("keys")!.split(",")
    return route.fulfill({ json: { details: Object.fromEntries(keys.map((key) => [key, { facts: "Drama, 2h", inTheaters: false, art: { kind: "poster", src: "/__sample/knife.jpg", background: "#22201c" } }])) } })
  })
  await page.route("**/api/now/decision", (route) => {
    const request = route.request()
    const body = request.postDataJSON()
    sent.push({ method: request.method(), body })
    return decide ? decide(route) : route.fulfill({ json: request.method() === "POST" && body.action === "save" ? saved : { ok: true } })
  })
  await page.goto(path)
  if (data.items.length && !now) await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 20_000 })
  await settle(page, iphone)
  return sent
}

const title = (page: Page) => page.getByRole("heading", { level: 1 })
const button = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) })

async function drag(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps: 8 })
  await page.mouse.up()
}

test("C1 matches the design", async ({ page }) => {
  await open(page, queue())
  await expect(title(page)).toHaveCSS("font-family", /Jost/)
  expect(await title(page).boundingBox()).toMatchObject({ x: 24, y: 168, width: 200 })
  await shot(page, "C1")
})

test("C11 matches the design", async ({ page }) => {
  await open(page, queue({ start: "poster" }))
  expect(await page.getByAltText("Poster: Double Nine").boundingBox()).toMatchObject({ y: expect.closeTo(194, 0), width: 264, height: 396 })
  await shot(page, "C11")
})

for (const [width, height] of [[375, 667], [393, 852], [768, 1024], [1440, 900]]) {
  for (const [name, change] of Object.entries({ bright: { bright: true }, "bright-long": { bright: true, long: true }, poster: { start: "poster" }, "poster-long": { start: "poster", long: true } } as const)) {
    test(`${name} fits ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await open(page, queue(change), { iphone: false })
      await shot(page, `${width}-${name}`)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      const heading = (await title(page).boundingBox())!
      const save = (await button(page, "Save").boundingBox())!
      expect(heading.x + heading.width).toBeLessThanOrEqual(width)
      expect(heading.y + heading.height).toBeLessThan(save.y)
      if ("start" in change) {
        const poster = (await page.getByAltText(/^Poster/).boundingBox())!
        expect(poster.height).toBeGreaterThanOrEqual(180)
        if (width < 1024) expect(poster.y).toBeGreaterThanOrEqual(heading.y + heading.height)
        else expect(poster.x).toBeGreaterThanOrEqual(heading.x + heading.width)
        expect(poster.y + poster.height).toBeLessThan(save.y)
      }
      for (const target of await page.locator("[data-stage] button:visible, [data-stage] a:visible, nav a:visible, aside a:visible, aside button:visible").all()) {
        const box = (await target.boundingBox())!
        expect(Math.min(box.width, box.height), await target.innerText()).toBeGreaterThanOrEqual(44)
      }
    })
  }
}

test("swipes, buttons and keyboard decide", async ({ page }) => {
  const sent = await open(page, queue())
  await drag(page, [10, 450], [300, 450]) // Starts in the back-gesture edge.
  await page.waitForTimeout(400)
  await expect(title(page)).toHaveText("Everyone We Know Is on the Moon")
  expect(sent).toEqual([])

  await drag(page, [100, 450], [300, 450])
  await expect(title(page)).toHaveText("Fern")
  await drag(page, [260, 720], [60, 720]) // Starts on the Save button, but is a swipe left.
  await expect(title(page)).toHaveText("Cold Pizza, Warm Hands")
  await button(page, "Save").focus()
  await page.keyboard.press("Enter")
  await expect(title(page)).toHaveText("The Understudy’s Knife")

  await expect.poll(() => sent.map(({ method, body }) => [method, body.action, (body.title as { tmdb_id: number }).tmdb_id])).toEqual([["POST", "save", 1], ["POST", "skip", 2], ["POST", "save", 3]])
})

test("undo brings the title back and reverses it", async ({ page }) => {
  const sent = await open(page, queue())
  await button(page, "Save").click()
  await expect(page.getByText("Saved to My Wishlist", { exact: true })).toBeVisible()
  await shot(page, "saved")
  await page.getByRole("button", { name: "Undo" }).click()
  await expect(title(page)).toHaveText("Everyone We Know Is on the Moon")
  await expect.poll(() => sent.at(-1)).toEqual({ method: "DELETE", body: { action: "save", itemId: "i1", noticeIds: ["n1"] } })
  await button(page, "Skip").click()
  await page.getByRole("button", { name: "Undo" }).click()
  await expect.poll(() => sent.at(-1)).toEqual({ method: "DELETE", body: { action: "skip", title: { tmdb_id: 1, media_type: "movie" } } })
})

test("a saved title can move to another list", async ({ page }) => {
  const sent = await open(page, queue())
  await button(page, "Save").click()
  await page.getByRole("button", { name: "Change list" }).click()
  await expect(page.getByRole("dialog")).toBeVisible()
  await page.waitForTimeout(300)
  await shot(page, "lists")
  await page.getByRole("button", { name: "Horror nights" }).click()
  await expect(page.getByText("Moved to Horror nights", { exact: true })).toBeVisible()
  expect(sent.at(-1)).toEqual({ method: "PATCH", body: { itemId: "i1", listId: "b" } })
})

test("a failed save says so and can be retried", async ({ page }) => {
  let fail = true
  await open(page, queue(), { decide: (route) => (fail ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: saved })) })
  await button(page, "Save").click()
  await expect(page.getByText("Not saved: Everyone We Know Is on the Moon", { exact: true })).toBeVisible()
  await page.waitForTimeout(300)
  await shot(page, "failed")
  fail = false
  await page.getByRole("button", { name: "Try again" }).click()
  await expect(page.getByText("Saved to My Wishlist", { exact: true })).toBeVisible()
})

test("offline keeps the title and sends nothing", async ({ page, context }) => {
  const sent = await open(page, queue({ initials: true }))
  await context.setOffline(true)
  await expect(page.getByText("You’re offline")).toBeVisible()
  await expect(button(page, "Save")).toBeDisabled()
  await drag(page, [100, 450], [300, 450])
  await page.waitForTimeout(400)
  await expect(title(page)).toHaveText("Everyone We Know Is on the Moon")
  expect(sent).toEqual([])
  await shot(page, "offline")
})

test("the end of the queue", async ({ page }) => {
  const data = queue()
  await open(page, { ...data, items: data.items.slice(0, 1) })
  await button(page, "Skip").click()
  await expect(title(page)).toHaveText("You’re all caught up")
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible()
  await shot(page, "caught-up")
})

test("an account with nothing yet", async ({ page }) => {
  await open(page, { ...queue(), items: [], matches: [], friendCount: 0 })
  await expect(title(page)).toHaveText("Nothing here yet")
  await expect(page.getByRole("link", { name: "Add a friend" })).toBeVisible()
  await shot(page, "nothing")
})

test("a failed load can be retried", async ({ page }) => {
  let fail = true
  await open(page, queue(), { now: (route) => (fail ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: queue() })) })
  await expect(title(page)).toHaveText("That didn’t load")
  fail = false
  await page.getByRole("button", { name: "Try again" }).click()
  await expect(title(page)).toHaveText("Everyone We Know Is on the Moon")
})

test("Reduce Motion changes titles at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await open(page, queue())
  await button(page, "Save").click()
  expect(await title(page).innerText()).toBe("Fern")
})

test("the progress bar opens Everything", async ({ page }) => {
  await open(page, queue())
  await page.getByRole("link", { name: /See everything waiting/ }).click()
  await expect(page.getByRole("heading", { name: "6 from friends" })).toBeVisible({ timeout: 20_000 })
  await settle(page)
  await shot(page, "C10")
  await expect(page.getByRole("link", { name: "Fern, from Dev" })).toHaveAttribute("href", "/explore/movie?id=2")
})

test("signed-out visitors go to sign-in", async ({ page }) => {
  await offlineAssets(page)
  await page.goto("/now")
  await expect(page).toHaveURL(/\/auth\/login/)
})

test.describe("the website, signed in", () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  const withMatches = (): NowResponse => {
    const data = queue()
    const tonight = new Date()
    tonight.setHours(20, 30, 0, 0)
    const [first, second, third] = data.matches
    return { ...data, matches: [{ ...first, stage: "waiting", friends: first.friends.map((friend, i) => (i ? friend : { ...friend, answer: "waiting" as const })) }, { ...second, night: tonight.toISOString(), friends: second.friends.slice(0, 1) }, { ...third, mediaType: "tv", friends: third.friends.slice(1, 2) }] }
  }
  const side = (page: Page) => page.getByRole("complementary")

  test("CW2 matches the design", async ({ page }) => {
    await open(page, withMatches(), { iphone: false })
    expect(await title(page).boundingBox()).toMatchObject({ x: expect.closeTo(56, 0), y: expect.closeTo(128, 0) })
    expect(await side(page).boundingBox()).toMatchObject({ x: 1089, width: 351, height: 900 })
    await expect(side(page).getByRole("link", { name: /Night Shift at the Aquarium.*8:30 with Maya/ })).toHaveAttribute("href", "/matches/night?id=movie-22")
    await expect(side(page).getByRole("link", { name: /Saltwater Motel.*With Dev/ })).toHaveAttribute("href", /\/matches\/series/)
    await expect(page.getByRole("link", { name: "You" })).toHaveCount(1)
    await shot(page, "CW2")
  })

  test("arrow keys decide, and leave typing and sheets alone", async ({ page }) => {
    const sent = await open(page, queue(), { iphone: false })
    await page.keyboard.press("ArrowRight")
    await expect(title(page)).toHaveText("Fern")
    await page.keyboard.press("Meta+ArrowLeft")
    await page.getByRole("button", { name: "Change list" }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await page.keyboard.press("ArrowLeft")
    await page.keyboard.press("Escape")
    await expect(title(page)).toHaveText("Fern")
    await page.keyboard.press("ArrowLeft")
    await expect(title(page)).toHaveText("Cold Pizza, Warm Hands")
    expect(sent.map(({ body }) => body.action)).toEqual(["save", "skip"])
    await page.keyboard.press("ArrowUp")
    await expect(page).toHaveURL(/\/explore\/movie\?id=3/)
  })

  test("choosing from Up next skips nothing", async ({ page }) => {
    const sent = await open(page, queue(), { iphone: false })
    await side(page).getByRole("button", { name: /Cold Pizza/ }).click()
    await expect(title(page)).toHaveText("Cold Pizza, Warm Hands")
    await expect(side(page).getByRole("button", { name: /showing now/ })).toHaveText(/Cold Pizza/)
    await button(page, "Skip").click()
    await expect(title(page)).toHaveText("Everyone We Know Is on the Moon")
    expect(sent).toHaveLength(1)
  })

  test("a match that needs me sits beside the list", async ({ page }) => {
    const data = queue()
    const ask = { ...data.matches[0], stage: "ask" as const, me: { ...data.matches[0].me, answer: "waiting" as const }, friends: data.matches[0].friends.map((friend) => ({ ...friend, answer: "waiting" as const })) }
    await open(page, { ...data, matches: [ask, ...data.matches.slice(1)], details: { ...data.details, [ask.key]: { facts: null, inTheaters: true, art: { kind: "tall", src: "/__sample/lighthouse_tall.jpg", shade: 0, ink: true, wide: { src: "/__sample/lighthouse_wide.jpg", shade: 0.45 } } } } }, { iphone: false })
    await expect(side(page).getByRole("link", { name: /Needs your vote, showing now/ })).toBeVisible()
    await expect(page.getByRole("button", { name: /^Yes|I’m in/ }).first()).toBeVisible()
    await page.waitForTimeout(3500) // The match animation.
    await shot(page, "CW2-match")
  })

  test("other states", async ({ page }) => {
    await open(page, queue({ wide: false }), { iphone: false })
    await shot(page, "CW2-tall-only")
    await page.unrouteAll()
    const posters = queue({ start: "poster" })
    posters.details["movie-11"].art = { ...posters.details["movie-11"].art, wide: { src: "/__sample/lighthouse_wide.jpg", shade: 0.45 } } as never
    await open(page, posters, { iphone: false })
    await expect(page.getByAltText("Poster: Double Nine")).toBeHidden()
    await shot(page, "CW2-wide-only")
    await page.unrouteAll()
    await open(page, { ...queue(), items: [], matches: [], friendCount: 0 }, { iphone: false })
    await expect(side(page).getByText("When a friend saves the same title")).toBeVisible()
    await shot(page, "CW2-nothing")
  })

  test("fits a narrow laptop with long titles", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 700 })
    await open(page, queue({ long: true }), { iphone: false })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1024)
    await shot(page, "CW2-1024")
  })
})
