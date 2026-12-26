"use client"

import { call } from "@/components/now/api"
import type { Answer, Match, MatchesResponse } from "@/lib/matches/types"

const one = (answer: Promise<{ match: Match }>) => answer.then(({ match }) => match)

export const getMatches = () => call<MatchesResponse>("/api/matches")
export const getLive = (partyId: string) => one(call(`/api/matches/live?party=${partyId}`))
export const sendAnswer = (key: string, answer: Answer) => one(call("/api/matches/answer", "POST", { key, answer }))
export const sendTime = (partyId: string, startsAt: string) => one(call("/api/matches/times", "POST", { partyId, startsAt }))
export const sendPick = (partyId: string, timeId: string, picked: boolean) =>
  one(call("/api/matches/times", "PATCH", { partyId, timeId, picked }))

export const showtimesUrl = (title: string) => `https://www.fandango.com/search?q=${encodeURIComponent(title)}`
