import type { SupabaseClient } from "@supabase/supabase-js"
import { must, toFriend, type UserRow } from "@/lib/now/load"
import { findMatches, type SavedRow } from "@/lib/now/queue"
import { type Friend, type MediaType, type Title, titleKey } from "@/lib/now/types"
import { blockedWith } from "@/lib/safety/server"
import { connectedTo, isAhead, type Party, pickParty, stageFor, upcoming } from "./rules"
import type { Answer, Match, MatchPerson, WatchTime } from "./types"

type PartyRow = Omit<Party, "participants"> & {
  tmdb_id: number
  media_type: MediaType
  title: string
  poster_path: string | null
  scheduled_date: string | null
}
type FullParty = PartyRow & { participants: { user_id: string; status: string }[]; times: WatchTime[] }

const PARTY = "id, status, created_at, tmdb_id, media_type, title, poster_path, scheduled_date"
const ANSWERS: Record<string, Answer> = { accepted: "yes", declined: "no" }
const keyOf = (row: { media_type: string; tmdb_id: number }) => titleKey(row.media_type, row.tmdb_id)

/** `admin` skips the database rules, which hide other people's votes. Only ever ask about groups `me` belongs in. */
async function readParties(admin: SupabaseClient, me: string, rows: PartyRow[]) {
  if (rows.length === 0) return { parties: [], people: new Map<string, Friend>(), friendships: [], saved: new Set<string>(), blocked: new Set<string>() }
  const ids = rows.map((row) => row.id)
  const [participants, times] = await Promise.all([
    admin.from("watch_party_participants").select("watch_party_id, user_id, status, created_at").in("watch_party_id", ids).order("created_at").order("id")
      .then(must<{ watch_party_id: string; user_id: string; status: string }[]>),
    admin.from("watch_times").select("id, watch_party_id, starts_at, suggested_by").in("watch_party_id", ids)
      .then(must<{ id: string; watch_party_id: string; starts_at: string; suggested_by: string }[]>),
  ])
  const members = [...new Set(participants.map((row) => row.user_id))]
  const [blocked, votes, people, friendships, lists] = await Promise.all([
    blockedWith(admin, me),
    times.length
      ? admin.from("watch_time_votes").select("watch_time_id, user_id").in("watch_time_id", times.map((time) => time.id))
          .then(must<{ watch_time_id: string; user_id: string }[]>)
      : [],
    admin.from("users").select("id, username, display_name, avatar_url").in("id", members).then(must<UserRow[]>),
    admin.from("friends").select("user_id, friend_id").eq("status", "accepted").in("user_id", members).in("friend_id", members)
      .then(must<{ user_id: string; friend_id: string }[]>),
    admin.from("lists").select("id, user_id, is_public").eq("type", "wishlist").in("user_id", members)
      .then(must<{ id: string; user_id: string; is_public: boolean | null }[]>),
  ])
  const owner = new Map(lists.filter((list) => list.is_public !== false).map((list) => [list.id, list.user_id]))
  const items = owner.size
    ? await admin.from("list_items").select("list_id, tmdb_id, media_type").in("list_id", [...owner.keys()]).in("tmdb_id", [...new Set(rows.map((row) => row.tmdb_id))])
        .then(must<{ list_id: string; tmdb_id: number; media_type: string }[]>)
    : []

  const parties: FullParty[] = rows.map((row) => ({
    ...row,
    participants: participants.filter((person) => person.watch_party_id === row.id),
    times: times
      .filter((time) => time.watch_party_id === row.id)
      .map((time) => ({
        id: time.id,
        startsAt: new Date(time.starts_at).toISOString(),
        suggestedBy: time.suggested_by,
        votes: votes.filter((vote) => vote.watch_time_id === time.id).map((vote) => vote.user_id),
      })),
  }))
  return {
    parties,
    people: new Map(people.map((person) => [person.id, toFriend(person)])),
    friendships,
    /** A mutual friend can put both of us in one group. Neither sees the other there. */
    blocked,
    /** "user/movie-550" for every public wishlist save. */
    saved: new Set(items.map((item) => `${owner.get(item.list_id)}/${keyOf(item)}`)),
  }
}

type Read = Awaited<ReturnType<typeof readParties>>

function viewOf(party: FullParty, { people, friendships, saved, blocked }: Omit<Read, "parties">, me: Friend, title: Title, myFriends: string[] = []): Match {
  const links = [...friendships, ...myFriends.map((id) => ({ user_id: me.id, friend_id: id }))]
  const circle = connectedTo(me.id, party.participants.map((person) => person.user_id).filter((id) => !blocked.has(id)), links)
  const mine = party.participants.find((person) => person.user_id === me.id)
  const everyone: MatchPerson[] = party.participants.flatMap((row) => {
    const person = people.get(row.user_id)
    if (!person || row.user_id === me.id || !circle.has(row.user_id)) return []
    const answer = ANSWERS[row.status] ?? "waiting"
    // Someone who hasn't answered and no longer has it saved would block the rest forever.
    if (answer === "waiting" && !saved.has(`${row.user_id}/${title.key}`)) return []
    return [{ ...person, answer }]
  })
  const myself: MatchPerson = { ...me, answer: ANSWERS[mine?.status ?? ""] ?? "waiting" }
  const friends = everyone.filter((person) => person.answer !== "no")
  const inGroup = new Set([me.id, ...friends.map((friend) => friend.id)])
  return {
    ...title,
    partyId: party.id,
    friends,
    gone: everyone.filter((person) => person.answer === "no").map((person) => person.name),
    me: myself,
    stage: stageFor(myself, everyone),
    night: party.scheduled_date && isAhead(party.scheduled_date) ? new Date(party.scheduled_date).toISOString() : null,
    times: upcoming(party.times).map((time) => ({ ...time, votes: time.votes.filter((id) => inGroup.has(id)) })),
  }
}

const titleOf = (row: PartyRow): Title => ({
  key: keyOf(row), tmdbId: row.tmdb_id, mediaType: row.media_type, title: row.title, posterPath: row.poster_path, releaseDate: null,
})

type Input = { me: Friend; friends: Friend[]; rows: SavedRow[]; hidden: Set<string> }

const ORDER = { ask: 0, in: 1, waiting: 2, out: 3, ended: 4 }

/** Every match, including ones I left or that ended. Use `shownMatches` for screens and counts. */
export async function loadMatches(admin: SupabaseClient, { me, friends, rows, hidden }: Input): Promise<Match[]> {
  const pairs = findMatches({ me: me.id, friends, rows, hidden })
  const mine = must<{ watch_party_id: string }[]>(await admin.from("watch_party_participants").select("watch_party_id").eq("user_id", me.id))
  const found = await Promise.all([
    mine.length ? admin.from("watch_parties").select(PARTY).in("id", mine.map((row) => row.watch_party_id)).then(must<PartyRow[]>) : [],
    pairs.length ? admin.from("watch_parties").select(PARTY).in("tmdb_id", pairs.map((pair) => pair.tmdbId)).then(must<PartyRow[]>) : [],
  ])
  const unique = [...new Map(found.flat().filter((row) => row.status !== "completed").map((row) => [row.id, row])).values()]
  const read = await readParties(admin, me.id, unique)
  const byKey = new Map<string, FullParty[]>()
  for (const party of read.parties) byKey.set(keyOf(party), [...(byKey.get(keyOf(party)) ?? []), party])

  const matches = pairs.map((pair): Match => {
    const others = pair.friends.map((friend) => friend.id)
    const party = pickParty(byKey.get(pair.key) ?? [], me.id, others)
    byKey.delete(pair.key)
    if (party) return viewOf(party, read, me, pair, friends.map((friend) => friend.id))
    return {
      ...pair,
      partyId: null,
      friends: pair.friends.map((friend) => ({ ...friend, answer: "waiting" })),
      gone: [],
      me: { ...me, answer: "waiting" },
      stage: "ask",
      times: [],
      night: null,
    }
  })
  // I said yes, so it stays even if I've since taken the title off my list.
  for (const parties of byKey.values()) {
    const yes = parties.filter((party) => party.participants.some((person) => person.user_id === me.id && person.status === "accepted"))
    const party = pickParty(yes, me.id, [])
    if (party) matches.push(viewOf(party, read, me, titleOf(party)))
  }
  return matches.sort((a, b) => ORDER[a.stage] - ORDER[b.stage])
}

export const shownMatches = (matches: Match[]) => matches.filter((match) => match.stage !== "out" && match.stage !== "ended")

/** One group, for live updates. Null unless `me` is in it. */
export async function loadMatch(admin: SupabaseClient, me: string, partyId: string): Promise<Match | null> {
  const rows = must<PartyRow[]>(await admin.from("watch_parties").select(PARTY).eq("id", partyId))
  const read = await readParties(admin, me, rows)
  const party = read.parties[0]
  const myself = read.people.get(me)
  if (!party || !myself || !party.participants.some((person) => person.user_id === me)) return null
  return viewOf(party, read, myself, titleOf(party))
}
