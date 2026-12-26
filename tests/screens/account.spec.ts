import { expect, type Page, type Route, test } from "@playwright/test"
import { LONG, offlineAssets, person, settle, shot, signIn } from "./helpers"

const ME = "00000000-0000-4000-8000-000000000001"
const MAYA = "00000000-0000-4000-8000-000000000002"
const CORS = { "access-control-allow-origin": "http://localhost:3100", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-allow-credentials": "true" }

const row = (id: string, name: string, change = {}) => ({ id, username: name.toLowerCase().replace(/\W/g, ""), display_name: name, bio: null, avatar_url: null, ...change })
const you = row(ME, "Rae Castillo", {
  bio: "Slow movies, loud popcorn.", city: "Miami", state: "FL", zip_code: "33101", phone_number: "(305) 555-0100", streaming_services: ["Netflix", "Max"],
  likes_theaters: "yes", theater_companion: "friends-family", likes_series: "", preferred_movie_genres: ["Horror"], preferred_series_genres: [], subscription_status: "free", subscription_expires_at: null,
})
const maya = row(MAYA, "Maya Okafor", { bio: "Will cry at anything with a lighthouse." })
const item = (id: number, title: string, change = {}) => ({ id: `i${id}`, tmdb_id: id, media_type: "movie", title, poster_path: `/p${id}.jpg`, overview: "A quiet town, a loud secret and one very long night.", release_date: "2026-01-10", rating: 7.8, note: null, added_at: "2026-01-10", ...change })
const titles = [item(1, "Everyone We Know Is on the Moon", { note: "Cried twice. Go in blind." }), item(2, "Fern"), item(3, "Cold Pizza, Warm Hands"), item(4, "The Understudy’s Knife")]
const list = (id: string, name: string, type: string, items: unknown[]) => ({ id, name, type, description: null, list_items: items })
const lists = [list("a", "Scary, but make it funny", "wishlist", [...titles, ...[5, 6, 11, 12, 13, 14, 21, 22, 23].map((id) => item(id, `Title ${id}`))]), list("b", "My Recommendations", "recommendations", titles)]

const notice = (id: string, type: string, title: string, message: string, change = {}) => ({
  id, type, title, message, read: false, created_at: new Date(Date.now() - 3_600_000 * 3).toISOString(), from_user_id: MAYA, related_id: "a", data: null, from_user: { display_name: "Maya Okafor", avatar_url: null }, ...change,
})
const notices = [
  notice("n1", "everyone_in", "Everyone’s in", "The Last Lighthouse Keeper of Santa Rosalía is on.", { data: { key: "movie-21" } }),
  notice("n2", "friend_request_received", "New friend request", "Maya Okafor wants to be friends."),
  notice("n3", "list_comment", "New comment", "Maya Okafor commented on Scary, but make it funny.", { read: true }),
  notice("n4", "mutual_match", "It’s a match", "You both saved Fern.", { read: true, from_user: null, from_user_id: null }),
]

type Sent = { method: string; path: string; body: unknown }
type Setup = { long?: boolean; empty?: boolean; iphone?: boolean; signedIn?: boolean; me?: object | null; friends?: boolean }

async function start(page: Page, path: string, { long, empty, iphone = true, signedIn = true, me = you, friends = true }: Setup = {}) {
  const server = { broken: false, sent: [] as Sent[], deny: false }
  const friend = long ? { ...maya, display_name: LONG, username: "a".repeat(60) } : maya
  const mine = me && long ? { ...me, display_name: LONG, bio: `${LONG} ${LONG}` } : me
  const note = (route: Route) => {
    const request = route.request()
    let body: unknown = null
    try { body = request.postDataJSON() } catch { body = "file" }
    server.sent.push({ method: request.method(), path: new URL(request.url()).pathname, body })
  }
  await offlineAssets(page)
  if (signedIn) await signIn(page)

  await page.route("http://127.0.0.1:54329/rest/v1/**", (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS })
    if (server.broken) return route.fulfill({ status: 500, headers: CORS, json: { message: "down" } })
    if (request.method() !== "GET") { note(route); return route.fulfill({ status: 204, headers: CORS }) }
    const table = url.pathname.split("/").pop()
    const about = url.searchParams.get("id") ?? ""
    const rows = table === "users" ? [about.includes(ME) ? mine : friend].filter(Boolean)
      : table === "friends" ? (friends ? [{ id: "f1", user_id: ME, friend_id: MAYA }] : [])
      : empty ? [] : long ? lists.map((each) => ({ ...each, name: LONG, list_items: each.list_items.map((one) => ({ ...(one as object), title: LONG })) })) : lists
    return route.fulfill({ headers: CORS, json: rows })
  })
  const people = ["Dev Patel", "Carmen Ruiz", "Jo Lindqvist", "Theo Marsh", "Tomas Vega"].map((name, i) => row(`00000000-0000-4000-8000-00000000001${i}`, name))
  await page.route((url) => url.hostname === "localhost" && url.pathname.startsWith("/api/"), (route) => {
    const url = new URL(route.request().url())
    if (route.request().method() !== "GET") note(route)
    if (url.pathname === "/api/me") return route.fulfill({ json: { me: { ...person("Rae Castillo", null), id: ME }, matches: 3, unread: 2, requests: 1 } })
    if (server.broken) return route.fulfill({ status: 500, json: {} })
    if (url.pathname === "/api/friends/list")
      return url.searchParams.get("type") === "friends"
        ? route.fulfill({ json: { friends: empty ? [] : [friend, ...people].map((each, i) => ({ id: `f${i}`, friend: each })) } })
        : route.fulfill({ json: { requests: empty ? [] : [{ id: "r1", user: row("00000000-0000-4000-8000-000000000020", long ? LONG : "Priya Nair") }] } })
    if (url.pathname === "/api/friends/search")
      return route.fulfill({ json: { users: url.searchParams.get("q") === "zz" ? [] : [
        { ...row("s1", "Nadia Bloom"), friendship_status: "none" }, { ...row("s2", "Nate Ford"), friendship_status: "pending_sent" }, { ...maya, friendship_status: "friends" },
        { ...row("00000000-0000-4000-8000-000000000020", "Priya Nair"), friendship_status: "pending_received" },
      ] } })
    if (url.pathname === "/api/notifications")
      return route.fulfill({ json: { notifications: empty ? [] : url.searchParams.get("page") === "2" ? [notice("n5", "list_like", "Older one", "Maya Okafor liked your list.", { read: true })] : notices.map((each) => (long ? { ...each, title: LONG, message: LONG } : each)), hasMore: !empty && url.searchParams.get("page") === "1" } })
    if (url.pathname === "/api/upload/avatar") return route.fulfill({ json: { url: "/__sample/av_maya.jpg" } })
    if (url.pathname === "/api/safety/block" && route.request().method() === "GET") return route.fulfill({ json: { people: empty ? [] : [{ id: people[0].id, name: long ? LONG : "Dev Patel", photo: null }] } })
    return route.fulfill({ json: { ok: true, code: "abc" } })
  })
  // The sign-in service. The stand-in server only answers "who am I".
  await page.route("http://127.0.0.1:54329/auth/v1/**", (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS })
    const user = { id: ME, aud: "authenticated", role: "authenticated", email: "you@castd.test" }
    if (request.method() === "GET") return route.fulfill({ headers: CORS, json: user })
    note(route)
    if (server.deny) return route.fulfill({ status: 400, headers: CORS, json: { code: url.pathname.endsWith("signup") ? "user_already_exists" : "invalid_credentials", message: url.pathname.endsWith("signup") ? "User already registered" : "Invalid login credentials" } })
    const token = `test.${Buffer.from(JSON.stringify({ sub: ME, exp: 4102444800, role: "authenticated" })).toString("base64url")}.y`
    const session = { access_token: token, refresh_token: "test", token_type: "bearer", expires_in: 86400, expires_at: 4102444800, user }
    return route.fulfill({ headers: CORS, json: /token|signup/.test(url.pathname) ? session : user })
  })
  await page.goto(path)
  await settle(page, iphone)
  return server
}
const sentTo = (server: { sent: Sent[] }, path: string) => server.sent.filter((each) => each.path === path)

test.describe("profile", () => {
  test("shows me, my counts and what friends see", async ({ page }) => {
    await start(page, "/profile")
    await expect(page.getByRole("heading", { level: 1, name: "Rae Castillo" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Friends 1 request" })).toHaveAttribute("href", "/friends")
    await expect(page.getByRole("link", { name: "Notifications 2 new" })).toHaveAttribute("href", "/notifications")
    await expect(page.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings")
    await expect(page.getByRole("link", { name: /Scary, but make it funny 13 titles/ })).toHaveAttribute("href", "/lists/detail?id=a")
    await settle(page)
    await shot(page, "my-profile")
  })
  test("no lists, then a failure that can be retried", async ({ page }) => {
    const server = await start(page, "/profile", { empty: true })
    await expect(page.getByText("No public lists yet.")).toBeVisible()
    await shot(page, "my-profile-empty")
    server.broken = true
    await page.reload()
    await expect(page.getByRole("heading", { name: "That didn’t load" })).toBeVisible()
    server.broken = false
    await page.getByRole("button", { name: "Try again" }).click()
    await expect(page.getByRole("heading", { name: "Rae Castillo" })).toBeVisible()
  })
  test("someone without a username finishes onboarding first", async ({ page }) => {
    await start(page, "/profile", { me: null })
    await page.waitForURL("**/onboarding")
  })
})

test.describe("friend profile", () => {
  test("shows what they recommend and want to watch", async ({ page }) => {
    await start(page, `/friends/profile?id=${MAYA}`)
    await expect(page.getByRole("heading", { level: 1, name: "Maya Okafor" })).toBeVisible()
    await expect(page.getByText("“Cried twice. Go in blind.”")).toBeVisible()
    await expect(page.getByRole("link", { name: /Open Scary, but make it funny 1 more/ })).toBeVisible()
    await settle(page)
    await shot(page, "friend")
  })
  test("can be blocked from their profile", async ({ page }) => {
    const server = await start(page, `/friends/profile?id=${MAYA}`)
    await page.getByRole("button", { name: "Report or block" }).scrollIntoViewIfNeeded()
    await shot(page, "friend-safety")
    await page.getByRole("button", { name: "Report or block" }).click()
    await expect(page.getByRole("button", { name: "Report this person" })).toBeVisible()
    await shot(page, "safety-menu")
    await page.getByRole("button", { name: "Block Maya Okafor" }).click()
    await page.getByRole("button", { name: "Block", exact: true }).click()
    await page.waitForURL("**/friends")
    expect(sentTo(server, "/api/safety/block")).toEqual([{ method: "POST", path: "/api/safety/block", body: { person: MAYA } }])
  })
  test("someone who isn't a friend stays closed", async ({ page }) => {
    await start(page, `/friends/profile?id=${MAYA}`, { friends: false })
    await expect(page.getByRole("heading", { name: "Not on your friends list" })).toBeVisible()
    await expect(page.getByText("Maya Okafor")).toHaveCount(0)
    await shot(page, "friend-missing")
  })
})

test.describe("friends", () => {
  test("accepts and declines requests", async ({ page }) => {
    const server = await start(page, "/friends")
    await expect(page.getByRole("button", { name: "Text an invite" })).toBeInViewport({ ratio: 1 })
    await shot(page, "friends")
    await page.getByRole("button", { name: "Accept Priya Nair" }).click()
    await expect(page.getByRole("heading", { name: "Your friends 7" })).toBeVisible()
    expect(sentTo(server, "/api/friends/respond")[0].body).toEqual({ friendshipId: "r1", action: "accept" })
    await page.reload()
    await page.getByRole("button", { name: "Decline Priya Nair" }).click()
    await expect(page.getByRole("button", { name: "Decline Priya Nair" })).toHaveCount(0)
    expect(sentTo(server, "/api/friends/respond")[1].body).toEqual({ friendshipId: "r1", action: "decline" })
    await expect(page.getByText("Declined Priya Nair.")).toBeVisible()
    await shot(page, "friends-declined")
    await page.getByRole("button", { name: "Report or block" }).click()
    await page.getByRole("button", { name: "Block Priya Nair" }).click()
    await page.getByRole("button", { name: "Block", exact: true }).click()
    await expect(page.getByText("Declined Priya Nair.")).toHaveCount(0)
    expect(sentTo(server, "/api/safety/block")[0].body).toEqual({ person: "00000000-0000-4000-8000-000000000020" })
  })
  test("finds people and asks them", async ({ page }) => {
    const server = await start(page, "/friends")
    const field = page.getByRole("searchbox")
    await field.fill("na")
    await page.getByRole("button", { name: "Add Nadia Bloom" }).click()
    await expect(page.getByText("Asked", { exact: true })).toHaveCount(2)
    expect(sentTo(server, "/api/friends/request")[0].body).toEqual({ friendId: "s1" })
    await expect(page.getByRole("button", { name: "Accept Priya Nair" })).toBeVisible()
    await shot(page, "friends-search")
    await field.fill("zz")
    await expect(page.getByText("Nobody called “zz” yet.")).toBeVisible()
  })
  test("a failed answer changes nothing", async ({ page }) => {
    const server = await start(page, "/friends")
    server.broken = true
    await page.getByRole("button", { name: "Accept Priya Nair" }).click()
    await expect(page.getByRole("alert").filter({ hasText: "Priya Nair" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Accept Priya Nair" })).toBeEnabled()
  })
  test("nobody yet, and offline", async ({ page, context }) => {
    await start(page, "/friends", { empty: true })
    await expect(page.getByRole("heading", { name: "No friends here yet" })).toBeVisible()
    await context.setOffline(true)
    await expect(page.getByText("You’re offline.")).toBeVisible()
    await expect(page.getByRole("button", { name: "Text an invite" })).toBeDisabled()
    await shot(page, "friends-empty")
  })
})

test.describe("notifications", () => {
  test("opens the right place, marks read and shows older ones", async ({ page }) => {
    const server = await start(page, "/notifications")
    await expect(page.getByRole("link", { name: /Everyone’s in/ })).toHaveAttribute("href", "/matches?id=movie-21")
    await expect(page.getByRole("link", { name: /New comment/ })).toHaveAttribute("href", "/lists/detail?id=a")
    await shot(page, "notifications")
    await page.getByRole("button", { name: "Mark as read: New friend request" }).click()
    await expect(page.getByRole("button", { name: "Mark as read: New friend request" })).toHaveCount(0)
    expect(server.sent[0]).toMatchObject({ method: "PATCH", path: "/api/notifications/n2/read" })
    await page.getByRole("button", { name: "Mark all as read" }).click()
    await expect(page.getByRole("button", { name: /Mark/ })).toHaveCount(0)
    await page.getByRole("button", { name: "Show older" }).click()
    await expect(page.getByText("Older one")).toBeVisible()
  })
  test("nothing yet, and a failure", async ({ page }) => {
    const server = await start(page, "/notifications", { empty: true })
    await expect(page.getByRole("heading", { name: "Nothing yet" })).toBeVisible()
    await shot(page, "notifications-empty")
    server.broken = true
    await page.reload()
    await expect(page.getByRole("heading", { name: "That didn’t load" })).toBeVisible()
    await shot(page, "account-failed")
  })
})

test.describe("settings", () => {
  test("opens sections, and hides what never worked", async ({ page }) => {
    await start(page, "/settings")
    await expect(page.getByText("Signed in as you@castd.test")).toBeVisible()
    for (const gone of ["Muted", "Dark", "Deactivate", "Export"]) await expect(page.getByText(gone)).toHaveCount(0)
    await shot(page, "settings")
    await page.getByRole("link", { name: "What you watch" }).click()
    await expect(page.getByRole("heading", { name: "What you watch" })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
  })
  test("saves the profile with every answer, as before", async ({ page }) => {
    const server = await start(page, "/settings?section=profile")
    await page.getByLabel("State").fill("nyc")
    await page.getByLabel("Phone number").fill("2125550199")
    await page.getByLabel("Name", { exact: true }).fill("Rae")
    await shot(page, "settings-profile")
    await page.getByRole("button", { name: "Save" }).click()
    await expect(page.getByText("Saved")).toBeVisible()
    const saved = sentTo(server, "/rest/v1/users")[0]
    expect(saved.method).toBe("PATCH")
    expect(saved.body).toMatchObject({ display_name: "Rae", state: "NY", phone_number: "(212) 555-0199", city: "Miami", zip_code: "33101", streaming_services: ["Netflix", "Max"], preferred_movie_genres: ["Horror"] })
  })
  test("uploads a photo, and refuses other files", async ({ page }) => {
    const server = await start(page, "/settings?section=profile")
    await page.getByLabel("Photo file").setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("x") })
    await expect(page.getByText("Choose an image file.")).toBeVisible()
    await page.getByLabel("Photo file").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") })
    await expect(page.getByText("Photo updated")).toBeVisible()
    expect(sentTo(server, "/api/upload/avatar")).toHaveLength(1)
    await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible()
  })
  test("changes tastes by keyboard, and says when saving fails", async ({ page }) => {
    const server = await start(page, "/settings?section=watch")
    await expect(page.getByRole("button", { name: "Save" })).toBeInViewport({ ratio: 1 })
    await shot(page, "settings-watch")
    await page.getByRole("checkbox", { name: "Hulu" }).focus()
    await page.keyboard.press("Space")
    await page.getByText("Not really").click()
    await expect(page.getByRole("radio", { name: "Alone" })).toHaveCount(0)
    server.broken = true
    await page.getByRole("button", { name: "Save" }).click()
    await expect(page.getByText("That didn’t save. Try again.")).toBeVisible()
    server.broken = false
    await page.getByRole("button", { name: "Save" }).click()
    await expect(page.getByText("Saved")).toBeVisible()
    expect(sentTo(server, "/rest/v1/users")[0].body).toMatchObject({ streaming_services: ["Netflix", "Max", "Hulu"], likes_theaters: "no" })
  })
  test("changes the password only when both match", async ({ page }) => {
    const server = await start(page, "/settings?section=security")
    await page.getByLabel("New password", { exact: true }).fill("made-up-one")
    await page.getByLabel("New password again").fill("made-up-two")
    await page.getByRole("button", { name: "Change password" }).click()
    await expect(page.getByText("Those passwords don’t match.")).toBeVisible()
    expect(server.sent).toHaveLength(0)
    await page.getByLabel("New password again").fill("made-up-one")
    await page.getByRole("button", { name: "Change password" }).click()
    await expect(page.getByText("Password changed")).toBeVisible()
    expect(sentTo(server, "/auth/v1/user")[0]).toMatchObject({ method: "PUT", body: { password: "made-up-one" } })
    await shot(page, "settings-security")
  })
  test("deletes the account, only with the right password", async ({ page }) => {
    const server = await start(page, "/settings?section=security")
    let answer = 403
    await page.route("**/api/me/delete", async (route) => {
      server.sent.push({ method: "POST", path: "/api/me/delete", body: route.request().postDataJSON() })
      return route.fulfill({ status: answer, json: {} })
    })
    const signedInCookies = async () => (await page.context().cookies()).filter(({ name, value }) => name.startsWith("sb-") && value)
    await page.getByRole("button", { name: "Delete account" }).click()
    const remove = page.getByRole("button", { name: "Delete my account" })
    await expect(remove).toBeDisabled()
    await shot(page, "delete-ask")
    await page.getByLabel("Your password").fill("made-up-one")
    await remove.click()
    await expect(page.getByText("That password isn’t right.")).toBeVisible()
    await shot(page, "delete-wrong")
    answer = 500
    await remove.click()
    await expect(page.getByText("We couldn’t confirm that. Try again.")).toBeVisible()
    expect(await signedInCookies()).not.toHaveLength(0)
    answer = 200
    await page.evaluate(() => localStorage.setItem("castd-invite", "x"))
    await remove.click()
    await expect(page.getByRole("heading", { name: "Your account is deleted" })).toBeVisible()
    await shot(page, "delete-done")
    expect(sentTo(server, "/api/me/delete").at(-1)?.body).toEqual({ password: "made-up-one" })
    expect(await signedInCookies()).toHaveLength(0)
    expect(await page.evaluate(() => localStorage.getItem("castd-invite"))).toBeNull()
    await page.getByRole("button", { name: "Done" }).click()
    await page.waitForURL("http://localhost:3100/")
  })
  test("keeps the account when they change their mind", async ({ page }) => {
    const server = await start(page, "/settings?section=security")
    await page.getByRole("button", { name: "Delete account" }).click()
    await page.getByRole("button", { name: "Keep my account" }).click()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    expect(server.sent).toHaveLength(0)
  })
  test("the delete panel fits a small phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await start(page, "/settings?section=security", { iphone: false })
    await page.getByRole("button", { name: "Delete account" }).click()
    await page.getByRole("link", { name: "Forgot your password?" }).scrollIntoViewIfNeeded()
    await expect(page.getByRole("link", { name: "Forgot your password?" })).toBeInViewport()
    await shot(page, "delete-small")
  })
  test("offers no subscription, even at its old address, and credits TMDB", async ({ page }) => {
    await start(page, "/settings?section=ad-free")
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible()
    await expect(page.getByText(/ad-free|subscribe/i)).toHaveCount(0)
    await expect(page.getByText(/not endorsed or certified by TMDB/)).toBeVisible()
    const logo = page.getByRole("img", { name: "TMDB" })
    await logo.scrollIntoViewIfNeeded()
    expect(await logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
    await shot(page, "tmdb-settings")
    await page.goto("/support")
    await logo.scrollIntoViewIfNeeded()
    await expect(logo).toBeVisible()
    await shot(page, "tmdb-help")
  })
  test("shows who I blocked, and unblocks them", async ({ page }) => {
    const server = await start(page, "/settings?section=blocked")
    await expect(page.getByText("Dev Patel")).toBeVisible()
    await shot(page, "settings-blocked")
    server.broken = true
    await page.getByRole("button", { name: "Unblock Dev Patel" }).click()
    await expect(page.getByText("That didn’t go through for Dev Patel. Try again.")).toBeVisible()
    server.broken = false
    await page.getByRole("button", { name: "Unblock Dev Patel" }).click()
    await expect(page.getByText(/Dev Patel is unblocked/)).toBeVisible()
    await expect(page.getByText(/You haven’t blocked anyone/)).toBeVisible()
    expect(sentTo(server, "/api/safety/block").at(-1)).toMatchObject({ method: "DELETE", body: { person: "00000000-0000-4000-8000-000000000010" } })
  })
  test("signs out", async ({ page }) => {
    const server = await start(page, "/settings")
    await page.getByRole("button", { name: "Sign out" }).click()
    await page.waitForURL("http://localhost:3100/")
    expect((await page.context().cookies()).filter(({ name, value }) => name.startsWith("sb-") && value)).toHaveLength(0)
    void server
  })
})

test.describe("sign-in", () => {
  const out = { signedIn: false }
  test("sign in sends a tidy email, and shows a refusal", async ({ page }) => {
    const server = await start(page, "/auth/login", out)
    await shot(page, "login")
    await page.getByLabel("Email").fill("You@Castd.test")
    await page.getByLabel("Password").fill("made-up-one")
    server.deny = true
    await page.getByRole("button", { name: "Sign in" }).click()
    await expect(page.getByText("Invalid login credentials")).toBeVisible()
    await shot(page, "login-refused")
    server.deny = false
    await page.getByRole("button", { name: "Sign in" }).click()
    await page.waitForURL("**/now")
    expect(sentTo(server, "/auth/v1/token").at(-1)?.body).toMatchObject({ email: "you@castd.test", password: "made-up-one" })
  })
  test("sign up checks the form, then goes to onboarding", async ({ page }) => {
    const server = await start(page, "/auth/signup", out)
    await shot(page, "signup")
    const submit = page.getByRole("button", { name: "Make account" })
    await page.getByLabel("Email").fill("you@castd.test")
    await page.getByLabel("Password", { exact: false }).first().fill("made-up")
    await page.getByLabel("Password again").fill("made-up-2")
    await submit.click()
    await expect(page.getByText("Passwords do not match")).toBeVisible()
    await page.getByLabel("Password again").fill("made-up")
    await submit.click()
    await expect(page.getByText("You must agree to the Terms")).toBeVisible()
    expect(server.sent).toHaveLength(0)
    await page.getByRole("button", { name: "Terms & Conditions" }).click()
    await expect(page.getByRole("heading", { name: "8. Changes to Terms" })).toBeAttached()
    await shot(page, "signup-terms")
    await page.getByRole("button", { name: "Close" }).click()
    await page.getByRole("checkbox").check()
    server.deny = true
    await submit.click()
    await expect(page.getByText("This email already has an account.")).toBeVisible()
    server.deny = false
    await submit.click()
    await page.waitForURL("**/onboarding")
  })
  test("asks for a reset link", async ({ page }) => {
    const server = await start(page, "/auth/forgot-password", out)
    await shot(page, "forgot")
    await page.getByLabel("Email").fill(" you@castd.test ")
    await page.getByRole("button", { name: "Send the link" }).click()
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible()
    expect(sentTo(server, "/auth/v1/recover")[0].body).toMatchObject({ email: "you@castd.test" })
    await shot(page, "forgot-sent")
  })
  test("sets a new password, and explains a dead link", async ({ page }) => {
    const server = await start(page, "/auth/reset-password")
    await page.getByLabel("New password", { exact: true }).fill("made-up-one")
    await page.getByLabel("New password again").fill("made-up-one")
    await shot(page, "reset")
    await page.getByRole("button", { name: "Save password" }).click()
    await page.waitForURL("**/now")
    expect(sentTo(server, "/auth/v1/user")[0]).toMatchObject({ method: "PUT", body: { password: "made-up-one" } })
    await page.goto("/auth/reset-password#error=access_denied")
    await expect(page.getByText("This reset link is invalid")).toBeVisible()
    await expect(page.getByRole("link", { name: "Get a new link" })).toBeVisible()
  })
  for (const path of ["/auth/check-email", "/auth/auth-code-error", "/support", "/legal/privacy", "/legal/terms"])
    test(`${path} opens signed out`, async ({ page }) => {
      await start(page, path, out)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await shot(page, path.split("/").pop()!)
    })
})

const sizes = [[375, 667], [393, 852], [768, 1024], [1440, 900]]
const places: [string, string, Setup][] = [
  ["my-profile", "/profile", { long: true }], ["friend", `/friends/profile?id=${MAYA}`, { long: true }], ["friends", "/friends", { long: true }], ["notifications", "/notifications", { long: true }],
  ["settings", "/settings", {}], ["settings-profile", "/settings?section=profile", { long: true }], ["settings-watch", "/settings?section=watch", {}], ["settings-security", "/settings?section=security", {}],
  ["login", "/auth/login", { signedIn: false }], ["signup", "/auth/signup", { signedIn: false }], ["terms", "/legal/terms", { signedIn: false }],
]
for (const [width, height] of sizes)
  for (const part of [places.slice(0, 4), places.slice(4, 8), places.slice(8)])
  test(`${part.map(([name]) => name).join(", ")} fit ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const [name, path, setup] of part) {
      await page.unrouteAll()
      await page.context().clearCookies()
      await start(page, path, { ...setup, iphone: width === 393 })
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await settle(page, width === 393)
      const over = await page.evaluate(() => {
        const wide = document.documentElement.scrollWidth - innerWidth
        const small = [...document.querySelectorAll<HTMLElement>("button, a, input:not([type=checkbox],[type=radio],[type=file],[hidden]), textarea")].filter((each) => {
          const box = each.getBoundingClientRect()
          const inline = getComputedStyle(each).display === "inline"
          return box.width > 0 && !inline && !each.closest("p") && (box.height < 43.5 || box.width < 43.5)
        })
        return { wide, small: small.map((each) => each.outerHTML.slice(0, 120)) }
      })
      expect(over, name).toEqual({ wide: 0, small: [] })
      await shot(page, `${name}-${width}`)
    }
  })
