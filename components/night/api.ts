"use client"

import { call } from "@/components/now/api"
import { API_BASE_URL, isNative } from "@/lib/capacitor"
import type { Episode } from "@/lib/matches/episodes"
import type { NightChange } from "@/lib/matches/night"
import type { NightPage, Series, SeriesPage } from "@/lib/matches/types"

const NIGHT = "/api/matches/night"
const SERIES = "/api/matches/series"

export const getNight = (key: string) => call<NightPage>(`${NIGHT}?id=${encodeURIComponent(key)}`)
export const sendNight = (partyId: string, startsAt: string | null) => call<{ ok: true }>(NIGHT, "POST", { partyId, startsAt })
export const sendDetails = (partyId: string, change: NightChange) => call<NightPage>(NIGHT, "PATCH", { partyId, ...change })

export const getSeries = (key: string) => call<SeriesPage>(`${SERIES}?id=${encodeURIComponent(key)}`)
export const sendWatched = (partyId: string, episode: Episode) => call<{ stamp: string | null; series: Series }>(SERIES, "POST", { partyId, ...episode })
export const undoWatched = (partyId: string, episode: Episode, stamp: string) => call<{ series: Series }>(SERIES, "DELETE", { partyId, ...episode, stamp })
export const sendJump = (partyId: string, episode: Episode) => call<{ series: Series }>(SERIES, "PUT", { partyId, ...episode })

/** The iPhone app has no server of its own, and Safari offers to add the file it opens. */
export function calendarUrl(key: string, startsAt: string, episode: Episode | null) {
  const query = new URLSearchParams({ id: key, at: startsAt, ...(episode && { season: String(episode.season), episode: String(episode.episode) }) })
  return `${isNative() ? API_BASE_URL : ""}/api/calendar?${query}`
}
