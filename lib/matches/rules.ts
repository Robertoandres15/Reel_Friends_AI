import { MATCH_THRESHOLD } from "@/lib/config"
import type { Answer, MatchPerson, MatchStage, WatchTime } from "./types"

/** Whether a group is still deciding, all in, or over. People who said no don't count. */
export function groupState(answers: Answer[]): "open" | "in" | "ended" {
  const left = answers.filter((answer) => answer !== "no")
  if (left.length < MATCH_THRESHOLD) return "ended"
  return left.every((answer) => answer === "yes") ? "in" : "open"
}

export function stageFor(me: MatchPerson, others: MatchPerson[]): MatchStage {
  if (me.answer === "no") return "out"
  const state = groupState([me.answer, ...others.map((person) => person.answer)])
  if (state !== "open") return state
  return me.answer === "yes" ? "waiting" : "ask"
}

/** Everyone linked to `me` through accepted friendships inside the group. Leaves out strangers the old app added. */
export function connectedTo(me: string, people: string[], friendships: { user_id: string; friend_id: string }[]): Set<string> {
  const inside = new Set([me, ...people])
  const found = new Set([me])
  const queue = [me]
  while (queue.length > 0) {
    const person = queue.pop()!
    for (const { user_id, friend_id } of friendships) {
      const other = user_id === person ? friend_id : friend_id === person ? user_id : null
      if (other && inside.has(other) && !found.has(other)) {
        found.add(other)
        queue.push(other)
      }
    }
  }
  return found
}

export type Party = {
  id: string
  status: string
  created_at: string
  participants: { user_id: string; status: string }[]
}

/** The group to show for one title. public.answer_match chooses the same way when an answer is saved. */
export function pickParty<P extends Party>(parties: P[], me: string, others: string[]): P | null {
  const mine = (party: Party) => party.participants.some((person) => person.user_id === me)
  const usable = parties.filter((party) => {
    if (party.status === "completed") return false
    if (party.status === "cancelled")
      return mine(party) && others.every((id) => party.participants.some((person) => person.user_id === id))
    return mine(party) || party.participants.some((person) => others.includes(person.user_id) && person.status !== "declined")
  })
  const rank = (party: Party) => (party.status === "cancelled" ? 2 : 0) + (mine(party) ? 0 : 1)
  return usable.sort((a, b) => rank(a) - rank(b) || b.created_at.localeCompare(a.created_at))[0] ?? null
}

const PASSED_AFTER = 3 * 60 * 60 * 1000

export const isAhead = (startsAt: string, now = Date.now()) => Date.parse(startsAt) > now - PASSED_AFTER

export const upcoming = (times: WatchTime[], now = Date.now()) =>
  times
    .filter((time) => isAhead(time.startsAt, now))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))

/** The time to show first: most votes, then soonest. */
export const favorite = (times: WatchTime[]): WatchTime | undefined =>
  [...times].sort((a, b) => b.votes.length - a.votes.length || Date.parse(a.startsAt) - Date.parse(b.startsAt))[0]
