import type { BeforeMatch, Match, NightService, WatchTime } from "./types"
import { favorite } from "./rules"

const NUMBERS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"]
export const numberWord = (n: number) => NUMBERS[n] ?? String(n)

/** "Maya", "Maya and Dev", "Maya, Dev and Jo", "Maya, Dev and 3 others". */
export function names(people: { name: string }[]): string {
  const list = people.map((person) => person.name)
  if (list.length <= 1) return list[0] ?? ""
  if (list.length <= 3) return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`
  return `${list[0]}, ${list[1]} and ${list.length - 2} others`
}

/** "You and Maya", "You, Maya and Dev". */
export const withYou = (friends: { name: string }[], you = "You") => names([{ name: you }, ...friends])

const waitingFor = (match: Match) => match.friends.filter((friend) => friend.answer === "waiting")

/** The line under the title. `lastIn` is whoever just said yes. */
export function matchLine(match: Match, inTheaters: boolean, lastIn: string | null = null): string {
  const { stage, friends } = match
  if (stage === "out") return "You’re sitting this one out."
  if (stage === "ended") {
    const last = match.gone[match.gone.length - 1]
    return last ? `${last} is sitting this one out, so this match is over.` : "Too few people are left, so this match is over."
  }
  if (stage === "ask") {
    const yes = friends.filter((friend) => friend.answer === "yes")
    const opening = yes.length ? `${names(yes)} said yes.` : `${names(friends)} saved it too.`
    return `${opening} ${inTheaters ? "It’s in theaters now. " : ""}Want to watch it together?`
  }
  const waiting = waitingFor(match)
  const who = lastIn ? `${lastIn} is in.` : "You’re in."
  if (waiting.length === 0) return `${who} That’s everyone.`
  return lastIn && waiting.length === 1 ? `${who} Just ${waiting[0].name} left.` : `${who} Waiting on ${names(waiting)}.`
}

/** "Saturday evening" and "7:40", in the reader's own time zone and clock style. */
export function whenWords(startsAt: string, now = new Date(), locale?: string): { day: string; clock: string } {
  const date = new Date(startsAt)
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((midnight(date) - midnight(now)) / 86_400_000)
  const parts = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).formatToParts(date)
  const twelveHour = parts.some((part) => part.type === "dayPeriod")
  const clock = parts.filter((part) => part.type !== "dayPeriod").map((part) => part.value).join("").trim()

  const hour = date.getHours()
  // A 12-hour clock without am or pm needs the part of day to be clear.
  const part = !twelveHour ? "" : hour < 12 ? " morning" : hour < 17 ? " afternoon" : " evening"
  const day =
    days === 0
      ? part === " evening" ? "Tonight" : part ? `This${part}` : "Today"
      : days === 1
        ? `Tomorrow${part}`
        : days > 1 && days < 7
          ? `${date.toLocaleDateString(locale, { weekday: "long" })}${part}`
          : `${date.toLocaleDateString(locale, { weekday: "short", month: "short", day: "numeric" })}${part && `,${part}`}`
  return { day, clock }
}

export const voteLine = (time: WatchTime, people: number) => `${time.votes.length} of ${people} picked this time`

/** The short status in the list of everything waiting. */
export function matchStatus(match: Match): string {
  if (match.stage === "ask") return "Needs your vote"
  if (match.stage === "waiting") return `Waiting on ${names(waitingFor(match))}`
  const startsAt = match.night ?? favorite(match.times)?.startsAt
  if (!startsAt) return "Everyone’s in"
  const { day, clock } = whenWords(startsAt)
  return `${day} ${clock}`
}

/** For the website's side column, where there is room to say who with. */
export function sideStatus(match: Match): string {
  if (match.stage !== "in") return matchStatus(match)
  if (match.night) return `${matchStatus(match)} with ${names(match.friends)}`
  return match.mediaType === "tv" ? `With ${names(match.friends)}` : matchStatus(match)
}

/** C7's title and text. Says only what we know: "just joined" is for a new account. */
export function beforeWords({ friends, justJoined, saved }: Pick<BeforeMatch, "friends" | "justJoined" | "saved">): { title: string; text: string } {
  const [newest, ...rest] = friends
  const title = !newest ? "Nobody else is here yet" : justJoined ? `${newest.name} just joined` : rest.length ? `You and ${friends.length} friends` : `You and ${newest.name}`
  if (saved === 0) return { title, text: "Save something you want to watch. When a friend saves it too, you get the match." }
  const who = !newest ? "a friend" : rest.length && !justJoined ? "one of them" : newest.name
  const what = saved === 1 ? "the title you saved" : `one of your ${numberWord(saved).toLowerCase()}`
  const more = friends.length === 0 ? " Two or three friends make it happen faster." : friends.length < 3 ? " Two or three more friends makes it happen faster." : ""
  return { title, text: `You’ll match when ${who} saves ${what}.${more}` }
}

const FIVE_MINUTES = 5 * 60_000

/** "10:20": the end, rounded up to five minutes. */
export const doneBy = (startsAt: string, minutes: number, locale?: string) =>
  whenWords(new Date(Math.ceil((Date.parse(startsAt) + minutes * 60_000) / FIVE_MINUTES) * FIVE_MINUTES).toISOString(), new Date(), locale).clock

const whose = (name: string) => `${name}’s`

/** "Your place", "Priya’s place", or their own words. Null when nobody chose. */
export function placeName(match: Pick<Match, "me" | "friends">, hostId: string | null, place: string | null): string | null {
  if (hostId === match.me.id) return "Your place"
  const host = match.friends.find((friend) => friend.id === hostId)
  return host ? `${whose(host.name)} place` : place
}

/** "Netflix, on your plan" */
export function planLine(match: Pick<Match, "me" | "friends">, { name, rent, plans }: NightService): string {
  if (rent) return `${name}, to rent or buy`
  if (plans.includes(match.me.id)) return `${name}, on your plan`
  const friend = match.friends.find((each) => plans.includes(each.id))
  return friend ? `${name}, on ${whose(friend.name)} plan` : name
}

/** TMDB gives a day without a time, so it is read as a day here. */
const localDay = (day: string) => new Date(`${day}T00:00`)
export const isLater = (day: string, now = new Date()) => localDay(day).getTime() > now.getTime()
export const dayWords = (day: string, locale?: string) => localDay(day).toLocaleDateString(locale, { month: "short", day: "numeric" })

/** Where a match opens: its episodes, its planned night, or the match itself. */
export function matchHref({ key, stage, mediaType, night }: Match): string {
  if (stage === "in" && mediaType === "tv") return `/matches/series?id=${key}`
  return stage === "in" && night ? `/matches/night?id=${key}` : `/matches?id=${key}`
}

/** The night to mention on Now: the first one today. */
export function tonight(matches: Match[], now = new Date()): Match | undefined {
  return matches
    .filter((match) => match.stage === "in" && match.night && new Date(match.night).toDateString() === now.toDateString())
    .sort((a, b) => a.night!.localeCompare(b.night!))[0]
}
