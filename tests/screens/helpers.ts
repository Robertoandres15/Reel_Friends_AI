import path from "node:path"
import type { Page } from "@playwright/test"
import type { Answer, Match } from "../../lib/matches/types"
import type { NowItem, NowResponse } from "../../lib/now/types"

const art = path.join(__dirname, "../../design/sample-art")
const WHITE = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#fff"/></svg>'

export const LONG = "The Extraordinarily Long and Winding Autobiography of a Lighthouse Keeper Who Never Once Saw the Sea"
const POSTERS: Record<number, string> = {
  1: "moon", 2: "fern", 3: "pizza", 4: "knife", 5: "kite", 6: "cactus", 11: "domino", 12: "sub", 13: "motel", 14: "aquarium", 21: "lighthouse", 22: "aquarium", 23: "motel",
}
const sample = (name: string) => `/__sample/${name}.jpg`
export const person = (name: string, photo: string | null = sample(`av_${name.toLowerCase()}`)) => ({ id: name.toLowerCase(), name, photo })
const base = (tmdbId: number, title: string) => ({ key: `movie-${tmdbId}`, tmdbId, mediaType: "movie" as const, title, posterPath: `/p${tmdbId}.jpg`, releaseDate: null })

/** Made-up answers shaped like /api/now, using the design's sample titles. */
export function queue(change: { long?: boolean; bright?: boolean; start?: "poster"; initials?: boolean; wide?: boolean } = {}): NowResponse {
  const friends = ["Maya", "Dev", "Carmen", "Jo", "Theo", "Tomas"].map((name) => person(name, change.initials ? null : undefined))
  const names = ["Everyone We Know Is on the Moon", "Fern", "Cold Pizza, Warm Hands", "The Understudy’s Knife", "Bad Kite", "Cactus Season"]
  const recommended: NowItem[] = names.map((title, i) => ({
    ...base(i + 1, change.long && i === 0 ? LONG : title), kind: "friends", friends: [friends[i]], quote: i === 0 ? "Cried twice. Go in blind." : null,
  }))
  const picks: NowItem[] = ["Double Nine", "Sub", "Motel", "Aquarium"].map((title, i) => ({
    ...base(i + 11, change.long && i === 0 ? LONG : title), kind: "you", because: "Grandma Runs the Numbers",
  }))
  const items = change.start === "poster" ? [...picks, ...recommended] : [...recommended, ...picks]
  return {
    me: person("You", change.initials ? null : undefined),
    matches: ["The Last Lighthouse Keeper of Santa Rosalía", "Night Shift at the Aquarium", "Saltwater Motel"].map((title, i) => match(i + 21, title, "yes", friends.slice(0, 4 - i).map((friend) => [friend, "yes"] as const))),
    items,
    details: {
      "movie-1": { facts: "Sci-fi, 1h 52m", inTheaters: false, art: { kind: "tall", src: change.bright ? sample("white") : sample("moon_tall"), shade: change.bright ? 0.65 : 0, ink: false, wide: change.wide === false ? undefined : { src: change.bright ? sample("white") : sample("moon_wide"), shade: change.bright ? 0.65 : 0 } } },
      "movie-2": { facts: "Horror, 1h 38m", inTheaters: false, art: { kind: "tall", src: sample("fern_tall"), shade: 0, ink: false } },
      "movie-3": { facts: "Romance, 1h 41m", inTheaters: false, art: { kind: "poster", src: sample("pizza"), background: "#3a2a1c" } },
      "movie-11": { facts: null, inTheaters: false, art: { kind: "poster", src: sample("domino"), background: "#0B4636" } },
    },
    friendCount: 6,
    picksFailed: false,
  }
}

/** One match. My answer and everyone else's decide the stage, as on the server. */
export function match(id: number, title: string, mine: Answer, people: (readonly [ReturnType<typeof person>, Answer])[], times: Match["times"] = []): Match {
  const friends = people.filter(([, answer]) => answer !== "no").map(([friend, answer]) => ({ ...friend, answer }))
  const all = mine === "yes" && friends.every((friend) => friend.answer === "yes")
  return {
    ...base(id, title), partyId: `party-${id}`, friends, gone: people.filter(([, answer]) => answer === "no").map(([friend]) => friend.name),
    me: { ...person("You"), answer: mine }, times, night: null,
    stage: mine === "no" ? "out" : friends.length === 0 ? "ended" : all ? "in" : mine === "yes" ? "waiting" : "ask",
  }
}

/** Nothing outside this computer, so runs are quick and repeatable. */
export async function offlineAssets(page: Page) {
  await page.route((url) => !["localhost", "127.0.0.1"].includes(url.hostname), (route) => route.abort())
  await page.route("https://image.tmdb.org/**", (route) => {
    const id = Number(/p(\d+)\.jpg$/.exec(route.request().url())?.[1])
    return route.fulfill({ path: path.join(art, `${POSTERS[id] ?? "fern"}.jpg`) })
  })
  await page.route("**/__sample/**", (route) => {
    const name = path.basename(new URL(route.request().url()).pathname)
    if (name === "white.jpg") return route.fulfill({ contentType: "image/svg+xml", body: WHITE })
    if (name === "missing.jpg") return route.fulfill({ status: 404 })
    return route.fulfill({ path: path.join(art, name) })
  })
}

export async function signIn(page: Page) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url")
  const expires_at = Math.floor(Date.now() / 1000) + 86400
  const access_token = `test.${part({ sub: "00000000-0000-4000-8000-000000000001", exp: expires_at, role: "authenticated" })}.sig`
  const session = { access_token, refresh_token: "test", token_type: "bearer", expires_in: 86400, expires_at, user: { id: "00000000-0000-4000-8000-000000000001" } }
  await page.context().addCookies([{ name: "sb-127-auth-token", value: `base64-${part(session)}`, domain: "localhost", path: "/" }])
}

export async function settle(page: Page, iphone = true) {
  // The insets an iPhone with a Dynamic Island reports.
  if (iphone) await page.addStyleTag({ content: "body{--safe-top:59px!important;--safe-bottom:34px!important}" })
  await page.addStyleTag({ content: "nextjs-portal{display:none}" })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => [...document.images].every((img) => img.complete))
}

/** Waits for fades to finish, so pictures show the settled screen. Endless loading animations don't count. */
export async function shot(page: Page, name: string) {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity),
  )
  await page.screenshot({ path: `test-results/shots/${name}.png` })
}
