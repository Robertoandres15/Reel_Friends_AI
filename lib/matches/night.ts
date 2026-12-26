import type { SupabaseClient } from "@supabase/supabase-js"
import { must } from "@/lib/now/load"
import { type MediaType, parseKey } from "@/lib/now/types"
import { serviceName, serviceUrl } from "@/lib/services"
import type { Providers } from "@/lib/title/types"
import { homeDetails, seasonDetails } from "@/lib/titles"
import { notify } from "./change"
import { loadMatch } from "./load"
import type { Match, NightPage, NightService } from "./types"
import { loadSeries } from "./series"

/** My group for a title, once everyone is in. Null for anyone else, so places and notes stay inside the group. */
export async function loadGroup(admin: SupabaseClient, me: string, key: string): Promise<Match | null> {
  const title = parseKey(key)
  if (!title) return null
  const mine = must<{ watch_party_id: string }[]>(
    await admin.from("watch_party_participants").select("watch_party_id").eq("user_id", me).eq("status", "accepted"),
  )
  if (mine.length === 0) return null
  const parties = must<{ id: string }[]>(
    await admin.from("watch_parties").select("id").in("id", mine.map((row) => row.watch_party_id))
      .eq("tmdb_id", title.tmdbId).eq("media_type", title.mediaType).order("created_at", { ascending: false }),
  )
  for (const party of parties) {
    const match = await groupById(admin, me, party.id)
    if (match) return match
  }
  return null
}

export async function groupById(admin: SupabaseClient, me: string, partyId: string): Promise<Match | null> {
  const match = await loadMatch(admin, me, partyId)
  return match?.stage === "in" ? match : null
}

const everyone = (match: Match) => [match.me, ...match.friends]

/** Where the title streams, and who in the group already pays for it. */
export function servicesFor(providers: Providers, plans: Map<string, string[]>): NightService[] {
  const has = (service: string) => [...plans].filter(([, names]) => names.some((name) => serviceName(name) === service)).map(([id]) => id)
  const unique = (names: string[]) => [...new Set(names.map(serviceName))]
  const stream = unique(providers.stream)
  const rent = unique([...providers.rent, ...providers.buy]).filter((name) => !stream.includes(name))
  return [
    ...stream.map((name) => ({ name, url: serviceUrl(name), rent: false, plans: has(name) })),
    ...rent.map((name) => ({ name, url: serviceUrl(name), rent: true, plans: [] })),
  ]
}

/** What the group chose. Until then, a service the host has, then one anyone has, then the best known. The same for everyone. */
export function chooseService(services: NightService[], chosen: string | null, host: string | null): NightService | null {
  const stream = services.filter((service) => !service.rent)
  return (
    services.find((service) => service.name === chosen) ??
    stream.find((service) => host && service.plans.includes(host)) ??
    stream.find((service) => service.plans.length > 0) ??
    stream[0] ??
    null
  )
}

type PartyRow = { host_id: string | null; place: string | null; provider_name: string | null }

export async function loadPlans(admin: SupabaseClient, match: Match) {
  const ids = everyone(match).map((person) => person.id)
  const [party, notes, people] = await Promise.all([
    admin.from("watch_parties").select("host_id, place, provider_name").eq("id", match.partyId).single().then(must<PartyRow>),
    admin.from("watch_party_participants").select("user_id, note").eq("watch_party_id", match.partyId).in("user_id", ids)
      .then(must<{ user_id: string; note: string | null }[]>),
    admin.from("users").select("id, streaming_services").in("id", ids).then(must<{ id: string; streaming_services: string[] | null }[]>),
  ])
  return {
    hostId: party.host_id && ids.includes(party.host_id) ? party.host_id : null,
    place: party.place,
    chosen: party.provider_name,
    notes: Object.fromEntries(notes.flatMap((row) => (row.note ? [[row.user_id, row.note]] : []))),
    plans: new Map(people.map((person) => [person.id, person.streaming_services ?? []])),
  }
}

export async function loadNight(admin: SupabaseClient, match: Match): Promise<NightPage> {
  const [home, { hostId, place, chosen, notes, plans }, series] = await Promise.all([
    homeDetails(match.mediaType, match.tmdbId, match.posterPath),
    loadPlans(admin, match),
    match.mediaType === "tv" ? loadSeries(admin, match) : null,
  ])
  const services = servicesFor(home.providers, plans)
  return {
    match,
    art: home.art,
    minutes: series ? series.minutes : home.minutes,
    episode: series?.next ?? null,
    hostId,
    place,
    notes,
    services,
    service: chooseService(services, chosen, hostId)?.name ?? null,
  }
}

/** Sets, moves or calls off the night. The others are told. */
export async function planNight(admin: SupabaseClient, match: Match, startsAt: string | null): Promise<void> {
  if (startsAt === match.night) return
  const { error } = await admin.from("watch_parties").update({ scheduled_date: startsAt }).eq("id", match.partyId!)
  if (error) throw error
  const { name } = match.me
  const message = !startsAt
    ? `${name} called off the night for "${match.title}"`
    : match.night ? `${name} changed the time for "${match.title}"` : `${name} planned a night for "${match.title}"`
  await notify(admin, match, match.friends.map((friend) => friend.id), {
    type: "night_planned", title: !startsAt ? "Night called off" : match.night ? "New time" : "Night planned", message,
  })
}

export type NightChange = { where?: { hostId: string } | { place: string }; service?: string; note?: string }

/** False when the host isn't in the group. */
export async function changeNight(admin: SupabaseClient, match: Match, { where, service, note }: NightChange): Promise<boolean> {
  if (where && "hostId" in where && !everyone(match).some((person) => person.id === where.hostId)) return false
  const party = {
    ...(where && ("hostId" in where ? { host_id: where.hostId, place: null } : { host_id: null, place: where.place })),
    ...(service && { provider_name: service }),
  }
  if (Object.keys(party).length > 0) {
    const { error } = await admin.from("watch_parties").update(party).eq("id", match.partyId!)
    if (error) throw error
  }
  if (note !== undefined) {
    // Only ever my own.
    const { error } = await admin.from("watch_party_participants").update({ note: note || null }).eq("watch_party_id", match.partyId!).eq("user_id", match.me.id)
    if (error) throw error
  }
  return true
}

/** Title and length for a calendar entry. */
export async function calendarEntry(mediaType: MediaType, tmdbId: number, season?: number, episode?: number) {
  const home = await homeDetails(mediaType, tmdbId)
  if (!home.title) return null
  if (mediaType === "movie" || !season || !episode) return { title: home.title, minutes: home.minutes }
  const found = (await seasonDetails(tmdbId, season)).find((each) => each.episode === episode)
  return { title: `${home.title}, season ${season} episode ${episode}`, minutes: found?.minutes ?? null }
}
